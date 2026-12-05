"""
Tests for StudyAI Adaptive Study Scheduling (/api/schedule).
"""
from datetime import datetime, timedelta, timezone
import json
import os
import sys
from unittest.mock import MagicMock, patch

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app import create_app
from services import firestore_client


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


def test_create_track_and_adapt_schedule_with_quiz_weak_topics(client):
    exam_date = (datetime.now(timezone.utc).date() + timedelta(days=5)).isoformat()

    # Create initial schedule
    create_resp = client.post(
        "/api/schedule",
        json={
            "goal": "Prepare for Biology Midterm",
            "exam_date": exam_date,
            "daily_hours": 2.5,
            "topics": ["Cell Biology", "Genetics"],
        },
    )
    assert create_resp.status_code == 201
    schedule = create_resp.get_json()["data"]
    schedule_id = schedule["schedule_id"]
    assert schedule["progress"]["total_tasks"] == 5
    assert schedule["progress"]["completed_tasks"] == 0
    assert schedule["progress"]["pending_tasks"] == 5

    # Mark first task completed
    patch_resp = client.patch(
        f"/api/schedule/{schedule_id}/tasks/t1",
        json={"status": "completed"},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.get_json()["data"]["progress"]["completed_tasks"] == 1
    assert patch_resp.get_json()["data"]["progress"]["adherence_percentage"] == 20.0

    # Complete a quiz with a weak topic ("Enzyme Kinetics")
    quiz_payload = {
        "questions": [
            {
                "question": "What lowers activation energy?",
                "options": ["Enzymes", "Lipids", "Salts", "Water"],
                "correct_answer": "Enzymes",
                "explanation": "Enzymes catalyze reactions by lowering activation energy.",
                "topic": "Enzyme Kinetics",
            }
        ]
    }
    mock_resp = MagicMock()
    mock_resp.ok = True
    mock_resp.status_code = 200
    mock_resp.json.return_value = {"choices": [{"message": {"content": json.dumps(quiz_payload)}}]}

    with patch("services.groq_client.requests.post", return_value=mock_resp):
        gen_resp = client.post(
            "/api/quiz/generate",
            json={
                "material_text": "Enzymes act as biological catalysts that lower activation energy.",
                "question_type": "mcq",
                "num_questions": 1,
            },
        )
    quiz_id = gen_resp.get_json()["data"]["quiz_id"]
    eval_resp = client.post(
        "/api/quiz/evaluate",
        json={"quiz_id": quiz_id, "answers": [{"question_id": "q1", "answer": "Lipids"}]},
    )
    assert eval_resp.status_code == 200

    # Adapt schedule using updated learning progress
    adapt_resp = client.post(f"/api/schedule/{schedule_id}/adapt")
    assert adapt_resp.status_code == 200
    adapted = adapt_resp.get_json()["data"]
    assert "Enzyme Kinetics" in adapted["prioritized_weak_topics"]
    completed = [t for t in adapted["tasks"] if t["status"] == "completed"]
    high_priority = [t for t in adapted["tasks"] if t["priority"] == "high"]
    assert len(completed) == 1
    assert any(t["topic"] == "Enzyme Kinetics" for t in high_priority)


def test_schedule_validation_and_404s(client):
    bad_date = client.post(
        "/api/schedule",
        json={"goal": "Exam Prep", "exam_date": "not-a-date", "daily_hours": 2},
    )
    assert bad_date.status_code == 422

    bad_hours = client.post(
        "/api/schedule",
        json={"goal": "Exam Prep", "exam_date": "2027-01-10", "daily_hours": 24},
    )
    assert bad_hours.status_code == 422

    assert client.get("/api/schedule/missing").status_code == 404
    assert client.post("/api/schedule/missing/adapt").status_code == 404
