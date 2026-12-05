"""
Tests for StudyAI Learning Analytics (/api/analytics).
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
    monkeypatch.setenv("AUTH_SECRET_KEY", "analytics-test-secret")
    monkeypatch.delenv("FIREBASE_PROJECT_ID", raising=False)
    monkeypatch.delenv("GOOGLE_APPLICATION_CREDENTIALS", raising=False)
    firestore_client.reset_firestore_cache()

    flask_app = create_app()
    flask_app.config["TESTING"] = True
    with flask_app.test_client() as c:
        yield c


def test_analytics_aggregates_user_progress_and_activities(client):
    reg = client.post(
        "/api/auth/register",
        json={"name": "Sam", "email": "sam@example.com", "password": "password123"},
    )
    token = reg.get_json()["data"]["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Add material
    client.post(
        "/api/materials",
        headers=headers,
        json={
            "title": "Database Indexing",
            "subject": "Databases",
            "content": "B-tree indexes speed up range queries while hash indexes accelerate exact equality lookups.",
        },
    )

    # 2. Generate & evaluate a quiz
    quiz_payload = {
        "questions": [
            {
                "question": "Which index excels at range queries?",
                "options": ["B-tree", "Hash", "Bitmap", "None"],
                "correct_answer": "B-tree",
                "explanation": "B-tree indexes support ordered range scans.",
                "topic": "B-Tree Indexes",
            },
            {
                "question": "Which index excels at exact equality lookups?",
                "options": ["B-tree", "Hash", "Fulltext", "Spatial"],
                "correct_answer": "Hash",
                "explanation": "Hash indexes optimize equality lookups.",
                "topic": "Hash Indexes",
            },
        ]
    }
    mock_resp = MagicMock()
    mock_resp.ok = True
    mock_resp.status_code = 200
    mock_resp.json.return_value = {"choices": [{"message": {"content": json.dumps(quiz_payload)}}]}

    with patch("services.groq_client.requests.post", return_value=mock_resp):
        gen_resp = client.post(
            "/api/quiz/generate",
            headers=headers,
            json={
                "material_text": "B-tree indexes speed up range queries while hash indexes accelerate equality lookups.",
                "question_type": "mcq",
                "num_questions": 2,
            },
        )
    quiz_id = gen_resp.get_json()["data"]["quiz_id"]
    client.post(
        "/api/quiz/evaluate",
        headers=headers,
        json={
            "quiz_id": quiz_id,
            "answers": [
                {"question_id": "q1", "answer": "B-tree"},
                {"question_id": "q2", "answer": "Spatial"},
            ],
        },
    )

    # 3. Create schedule & complete one task
    exam_date = (datetime.now(timezone.utc).date() + timedelta(days=2)).isoformat()
    sch = client.post(
        "/api/schedule",
        headers=headers,
        json={"goal": "DB Final", "exam_date": exam_date, "daily_hours": 2},
    ).get_json()["data"]
    client.patch(
        f"/api/schedule/{sch['schedule_id']}/tasks/t1",
        headers=headers,
        json={"status": "completed"},
    )

    # 4. Log study activity
    act_resp = client.post(
        "/api/analytics/activity",
        headers=headers,
        json={
            "activity_type": "material_studied",
            "topic": "Hash Indexes",
            "duration_minutes": 45,
        },
    )
    assert act_resp.status_code == 201

    # 5. Fetch analytics summary
    ana_resp = client.get("/api/analytics", headers=headers)
    assert ana_resp.status_code == 200
    data = ana_resp.get_json()["data"]

    assert data["overview"]["total_materials"] == 1
    assert data["overview"]["total_quizzes_taken"] == 1
    assert data["overview"]["average_quiz_percentage"] == 50.0
    assert data["overview"]["schedule_adherence_percentage"] == 50.0
    assert data["overview"]["total_study_minutes"] == 45.0
    assert data["weak_topics"] == ["Hash Indexes"]
    assert len(data["recent_activity"]) == 1
    assert len(data["recommendations"]) >= 1

    # Anonymous analytics does not see Sam's authenticated data
    anon_resp = client.get("/api/analytics")
    assert anon_resp.status_code == 200
    assert anon_resp.get_json()["data"]["overview"]["total_materials"] == 0
