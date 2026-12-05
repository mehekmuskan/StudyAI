"""
Tests for StudyAI AI Summarizer (/api/summarizer).
"""
import json
import os
import sys
from unittest.mock import MagicMock, patch

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app import create_app
from services import firestore_client

SAMPLE_TEXT = (
    "Operating systems manage computer hardware and software resources. "
    "Process scheduling allocates CPU time across runnable processes, while virtual memory isolates address spaces."
)


def _mock_groq_summary():
    payload = {
        "title": "Operating System Fundamentals",
        "overview": "Operating systems coordinate CPU scheduling and virtual memory management.",
        "key_points": [
            "OS manages hardware and software resources.",
            "Process scheduling allocates CPU time.",
            "Virtual memory isolates process address spaces.",
        ],
        "concepts": [
            {"term": "Virtual Memory", "definition": "Isolates process address spaces."}
        ],
        "takeaways": ["Scheduling and memory isolation are core OS responsibilities."],
    }
    resp = MagicMock()
    resp.ok = True
    resp.status_code = 200
    resp.json.return_value = {"choices": [{"message": {"content": json.dumps(payload)}}]}
    return resp


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("STUDYAI_DATA_DIR", str(tmp_path))
    monkeypatch.setenv("GROQ_API_KEY", "test-groq-key")
    monkeypatch.delenv("FIREBASE_PROJECT_ID", raising=False)
    monkeypatch.delenv("GOOGLE_APPLICATION_CREDENTIALS", raising=False)
    firestore_client.reset_firestore_cache()

    flask_app = create_app()
    flask_app.config["TESTING"] = True
    with flask_app.test_client() as c:
        yield c


def test_summarize_from_material_text_and_retrieve(client):
    with patch("services.groq_client.requests.post", return_value=_mock_groq_summary()):
        resp = client.post(
            "/api/summarizer",
            json={"material_text": SAMPLE_TEXT, "style": "bullet_points"},
        )

    assert resp.status_code == 201
    data = resp.get_json()["data"]
    assert data["title"] == "Operating System Fundamentals"
    assert data["style"] == "bullet_points"
    assert len(data["key_points"]) == 3

    summary_id = data["summary_id"]
    get_resp = client.get(f"/api/summarizer/{summary_id}")
    assert get_resp.status_code == 200
    assert get_resp.get_json()["data"]["summary_id"] == summary_id

    list_resp = client.get("/api/summarizer")
    assert list_resp.status_code == 200
    assert len(list_resp.get_json()["data"]["summaries"]) == 1


def test_summarize_from_stored_material_id(client):
    mat_resp = client.post(
        "/api/materials",
        json={"title": "OS Notes", "subject": "CS", "content": SAMPLE_TEXT},
    )
    mat_id = mat_resp.get_json()["data"]["material_id"]

    with patch("services.groq_client.requests.post", return_value=_mock_groq_summary()):
        sum_resp = client.post(
            "/api/summarizer/generate",
            json={"material_id": mat_id, "style": "concept_breakdown"},
        )

    assert sum_resp.status_code == 201
    assert sum_resp.get_json()["data"]["material_id"] == mat_id

    # Lookup by material_id also works
    by_mat = client.get(f"/api/summarizer/{mat_id}")
    assert by_mat.status_code == 200
    assert by_mat.get_json()["data"]["material_id"] == mat_id


def test_summarizer_validation_and_errors(client):
    missing = client.post("/api/summarizer", json={})
    assert missing.status_code == 422
    assert missing.get_json()["error"]["code"] == "MISSING_FIELDS"

    bad_style = client.post(
        "/api/summarizer",
        json={"material_text": SAMPLE_TEXT, "style": "haiku"},
    )
    assert bad_style.status_code == 422
    assert bad_style.get_json()["error"]["code"] == "VALIDATION_ERROR"

    not_found_mat = client.post(
        "/api/summarizer",
        json={"material_id": "missing-mat-id"},
    )
    assert not_found_mat.status_code == 404
