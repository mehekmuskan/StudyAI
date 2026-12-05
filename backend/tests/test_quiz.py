"""
Tests for StudyAI Flask Quiz Blueprint, Groq integration, and Firestore/JSON storage.
"""
import json
import os
import sys
from unittest.mock import MagicMock, patch

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app import create_app
from services import firestore_client

SAMPLE_MATERIAL = (
    "Photosynthesis converts light energy into chemical energy inside plant chloroplasts. "
    "Light-dependent reactions take place in the thylakoid membranes and produce ATP, NADPH, and oxygen. "
    "The Calvin cycle occurs in the stroma and uses ATP and NADPH to fix carbon dioxide into glucose."
)


def _mock_groq_http(payload_obj: dict, status_code: int = 200):
    resp = MagicMock()
    resp.ok = 200 <= status_code < 300
    resp.status_code = status_code
    resp.text = json.dumps(payload_obj)
    resp.json.return_value = {
        "choices": [{"message": {"content": json.dumps(payload_obj)}}]
    }
    return resp


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("STUDYAI_DATA_DIR", str(tmp_path))
    monkeypatch.setenv("GROQ_API_KEY", "test-groq-key")
    monkeypatch.delenv("GROQ_MODEL", raising=False)
    monkeypatch.delenv("FIREBASE_PROJECT_ID", raising=False)
    monkeypatch.delenv("GOOGLE_APPLICATION_CREDENTIALS", raising=False)
    firestore_client.reset_firestore_cache()

    flask_app = create_app()
    flask_app.config["TESTING"] = True
    with flask_app.test_client() as c:
        yield c


def test_generate_requires_json_and_fields(client):
    r_type = client.post("/api/quiz/generate", data="plain text", content_type="text/plain")
    assert r_type.status_code == 415
    assert r_type.get_json()["error"]["code"] == "INVALID_CONTENT_TYPE"

    r_missing = client.post("/api/quiz/generate", json={"material_text": SAMPLE_MATERIAL})
    assert r_missing.status_code == 422
    assert r_missing.get_json()["error"]["code"] == "MISSING_FIELDS"


def test_generate_domain_validation(client):
    r_short = client.post(
        "/api/quiz/generate",
        json={"material_text": "Too short", "question_type": "mcq", "num_questions": 2},
    )
    assert r_short.status_code == 422
    assert r_short.get_json()["error"]["code"] == "VALIDATION_ERROR"

    r_enum = client.post(
        "/api/quiz/generate",
        json={"material_text": SAMPLE_MATERIAL, "question_type": "essay", "num_questions": 2},
    )
    assert r_enum.status_code == 422
    assert r_enum.get_json()["error"]["code"] == "VALIDATION_ERROR"

    r_count = client.post(
        "/api/quiz/generate",
        json={"material_text": SAMPLE_MATERIAL, "question_type": "mcq", "num_questions": 99},
    )
    assert r_count.status_code == 422
    assert r_count.get_json()["error"]["code"] == "VALIDATION_ERROR"


def test_generate_returns_503_when_groq_key_missing(client, monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    r = client.post(
        "/api/quiz/generate",
        json={"material_text": SAMPLE_MATERIAL, "question_type": "mcq", "num_questions": 2},
    )
    assert r.status_code == 503
    assert r.get_json()["error"]["code"] == "AI_SERVICE_UNAVAILABLE"


def test_generate_mcq_uses_default_model_and_hides_answer_keys(client):
    mock_payload = {
        "questions": [
            {
                "question": "Where do light-dependent reactions occur?",
                "options": ["Stroma", "Thylakoid membranes", "Nucleus", "Cytosol"],
                "correct_answer": "Thylakoid membranes",
                "explanation": "Light-dependent reactions take place in the thylakoid membranes.",
                "topic": "Light-Dependent Reactions",
            },
            {
                "question": "What sugar is synthesized in the Calvin cycle?",
                "options": ["Fructose", "Sucrose", "Glucose", "Maltose"],
                "correct_answer": "Glucose",
                "explanation": "The Calvin cycle fixes carbon dioxide into glucose.",
                "topic": "Calvin Cycle",
            },
        ]
    }

    with patch("services.groq_client.requests.post", return_value=_mock_groq_http(mock_payload)) as mock_post:
        r = client.post(
            "/api/quiz/generate",
            json={"material_text": SAMPLE_MATERIAL, "question_type": "mcq", "num_questions": 2},
        )

    assert r.status_code == 201
    body = r.get_json()
    assert body["success"] is True
    data = body["data"]
    assert data["question_type"] == "mcq"
    assert data["num_questions"] == 2
    assert len(data["questions"]) == 2

    for q in data["questions"]:
        assert len(q["options"]) == 4
        assert "topic" in q
        assert "correct_answer" not in q
        assert "explanation" not in q

    sent_json = mock_post.call_args.kwargs["json"]
    assert sent_json["model"] == "openai/gpt-oss-120b"

    # Also verify GET /api/quiz/<quiz_id> never leaks answers
    r_get = client.get(f"/api/quiz/{data['quiz_id']}")
    assert r_get.status_code == 200
    for q in r_get.get_json()["data"]["questions"]:
        assert "correct_answer" not in q
        assert "explanation" not in q


def test_generate_respects_groq_model_override_and_true_false(client, monkeypatch):
    monkeypatch.setenv("GROQ_MODEL", "qwen/qwen3.8-27b")
    mock_payload = {
        "questions": [
            {
                "question": "The Calvin cycle occurs in the chloroplast stroma.",
                "options": ["True", "False"],
                "correct_answer": "True",
                "explanation": "The material states the Calvin cycle occurs in the stroma.",
                "topic": "Calvin Cycle",
            }
        ]
    }

    with patch("services.groq_client.requests.post", return_value=_mock_groq_http(mock_payload)) as mock_post:
        r = client.post(
            "/api/quiz/generate",
            json={
                "material_text": SAMPLE_MATERIAL,
                "question_type": "true_false",
                "num_questions": 1,
            },
        )

    assert r.status_code == 201
    assert r.get_json()["data"]["questions"][0]["options"] == ["True", "False"]
    assert mock_post.call_args.kwargs["json"]["model"] == "qwen/qwen3.8-27b"


def test_evaluate_returns_404_for_missing_quiz(client):
    r = client.post(
        "/api/quiz/evaluate",
        json={"quiz_id": "missing-id", "answers": [{"question_id": "q1", "answer": "True"}]},
    )
    assert r.status_code == 404
    assert r.get_json()["error"]["code"] == "NOT_FOUND"


def test_evaluate_mcq_calculates_score_explanations_and_weak_topics(client):
    mock_payload = {
        "questions": [
            {
                "question": "Where do light-dependent reactions occur?",
                "options": ["Stroma", "Thylakoid membranes", "Vacuole", "Cell wall"],
                "correct_answer": "Thylakoid membranes",
                "explanation": "Light-dependent reactions occur in thylakoid membranes.",
                "topic": "Light-Dependent Reactions",
            },
            {
                "question": "Where does the Calvin cycle occur?",
                "options": ["Stroma", "Thylakoid membranes", "Nucleus", "Ribosome"],
                "correct_answer": "Stroma",
                "explanation": "The Calvin cycle occurs in the stroma.",
                "topic": "Calvin Cycle",
            },
            {
                "question": "Which gas is released by light-dependent reactions?",
                "options": ["Nitrogen", "Oxygen", "Hydrogen", "Methane"],
                "correct_answer": "Oxygen",
                "explanation": "Oxygen is released during light-dependent reactions.",
                "topic": "Light-Dependent Reactions",
            },
        ]
    }

    with patch("services.groq_client.requests.post", return_value=_mock_groq_http(mock_payload)):
        gen_resp = client.post(
            "/api/quiz/generate",
            json={"material_text": SAMPLE_MATERIAL, "question_type": "mcq", "num_questions": 3},
        )

    quiz_id = gen_resp.get_json()["data"]["quiz_id"]

    eval_resp = client.post(
        "/api/quiz/evaluate",
        json={
            "quiz_id": quiz_id,
            "answers": [
                {"question_id": "q1", "answer": "Thylakoid membranes"},
                {"question_id": "q2", "answer": "Nucleus"},
                {"question_id": "q3", "answer": "Oxygen"},
            ],
        },
    )

    assert eval_resp.status_code == 200
    data = eval_resp.get_json()["data"]
    assert data["total_score"] == 2
    assert data["total_questions"] == 3
    assert data["percentage"] == 66.7
    assert data["weak_topics"] == ["Calvin Cycle"]
    assert data["results"][1]["is_correct"] is False
    assert data["results"][1]["correct_answer"] == "Stroma"
    assert "stroma" in data["results"][1]["explanation"].lower()


def test_generate_and_evaluate_short_answer(client):
    gen_payload = {
        "questions": [
            {
                "question": "Explain the role of ATP and NADPH in the Calvin cycle.",
                "correct_answer": "ATP and NADPH power the conversion of CO2 into glucose.",
                "explanation": "The Calvin cycle uses ATP and NADPH from light reactions to fix CO2 into glucose.",
                "topic": "Calvin Cycle",
            }
        ]
    }
    grade_payload = {
        "is_correct": True,
        "score": 1,
        "feedback": "Correct: ATP and NADPH drive carbon fixation into glucose.",
    }

    with patch("services.groq_client.requests.post", return_value=_mock_groq_http(gen_payload)):
        gen_resp = client.post(
            "/api/quiz/generate",
            json={
                "material_text": SAMPLE_MATERIAL,
                "question_type": "short_answer",
                "num_questions": 1,
            },
        )

    quiz_id = gen_resp.get_json()["data"]["quiz_id"]

    with patch("services.groq_client.requests.post", return_value=_mock_groq_http(grade_payload)):
        eval_resp = client.post(
            "/api/quiz/evaluate",
            json={
                "quiz_id": quiz_id,
                "answers": {"q1": "They provide energy to turn carbon dioxide into glucose."},
            },
        )

    assert eval_resp.status_code == 200
    data = eval_resp.get_json()["data"]
    assert data["total_score"] == 1
    assert data["percentage"] == 100.0
    assert data["weak_topics"] == []
    assert "ATP and NADPH" in data["results"][0]["explanation"]


def test_firestore_client_falls_back_to_local_json_and_supports_firestore(tmp_path, monkeypatch):
    monkeypatch.delenv("FIREBASE_PROJECT_ID", raising=False)
    monkeypatch.delenv("GOOGLE_APPLICATION_CREDENTIALS", raising=False)
    monkeypatch.setenv("STUDYAI_DATA_DIR", str(tmp_path))
    firestore_client.reset_firestore_cache()

    assert firestore_client.get_storage_mode() == "local_json"
    mode = firestore_client.save_document("quizzes", "q-local", {"quiz_id": "q-local", "num_questions": 1})
    assert mode == "local_json"
    loaded = firestore_client.get_document("quizzes", "q-local")
    assert loaded == {"quiz_id": "q-local", "num_questions": 1}
    assert len(firestore_client.list_documents("quizzes")) == 1

    # Verify Firestore path is used when mocked Firestore client is active
    mock_doc_ref = MagicMock()
    mock_snap = MagicMock()
    mock_snap.exists = True
    mock_snap.to_dict.return_value = {"quiz_id": "q-cloud"}
    mock_doc_ref.get.return_value = mock_snap

    mock_collection = MagicMock()
    mock_collection.document.return_value = mock_doc_ref
    mock_db = MagicMock()
    mock_db.collection.return_value = mock_collection

    with patch("services.firestore_client._get_firestore_client", return_value=mock_db):
        assert firestore_client.get_storage_mode() == "firestore"
        assert firestore_client.save_document("quizzes", "q-cloud", {"quiz_id": "q-cloud"}) == "firestore"
        assert firestore_client.get_document("quizzes", "q-cloud") == {"quiz_id": "q-cloud"}

        # Confirmed miss in Firestore should not fall back to stale local JSON
        mock_snap.exists = False
        assert firestore_client.get_document("quizzes", "q-local") is None
