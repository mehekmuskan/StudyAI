"""
Tests for StudyAI Flashcard Generation and Mastery Tracking (/api/flashcards).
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
    "HTTP is a stateless application-layer protocol. GET requests retrieve resources safely and idempotently, "
    "while POST requests submit data to create or trigger server-side operations."
)


def _mock_groq_cards():
    payload = {
        "cards": [
            {
                "front": "Why is HTTP described as stateless?",
                "back": "Each request is independent and the server retains no session state by default.",
                "hint": "Think about request independence.",
                "topic": "HTTP Basics",
            },
            {
                "front": "Which HTTP method is safe and idempotent for fetching resources?",
                "back": "GET",
                "hint": "Used to read resources.",
                "topic": "HTTP Methods",
            },
        ]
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


def test_generate_retrieve_and_update_flashcard_mastery(client):
    with patch("services.groq_client.requests.post", return_value=_mock_groq_cards()):
        gen_resp = client.post(
            "/api/flashcards/generate",
            json={"material_text": SAMPLE_TEXT, "num_cards": 2, "title": "HTTP Deck"},
        )

    assert gen_resp.status_code == 201
    deck = gen_resp.get_json()["data"]
    deck_id = deck["deck_id"]
    assert deck["title"] == "HTTP Deck"
    assert deck["num_cards"] == 2
    assert deck["cards"][0]["mastery_status"] == "need_review"

    list_resp = client.get("/api/flashcards")
    assert list_resp.status_code == 200
    assert len(list_resp.get_json()["data"]["decks"]) == 1

    get_resp = client.get(f"/api/flashcards/{deck_id}")
    assert get_resp.status_code == 200

    patch_resp = client.patch(
        f"/api/flashcards/{deck_id}/cards/c1",
        json={"mastery_status": "mastered"},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.get_json()["data"]["card"]["mastery_status"] == "mastered"

    bad_status = client.patch(
        f"/api/flashcards/{deck_id}/cards/c1",
        json={"mastery_status": "expert"},
    )
    assert bad_status.status_code == 422

    missing_card = client.patch(
        f"/api/flashcards/{deck_id}/cards/c999",
        json={"mastery_status": "familiar"},
    )
    assert missing_card.status_code == 404


def test_flashcards_from_material_id_and_validation(client):
    missing_mat = client.post(
        "/api/flashcards",
        json={"material_id": "nonexistent", "num_cards": 2},
    )
    assert missing_mat.status_code == 404

    bad_count = client.post(
        "/api/flashcards",
        json={"material_text": SAMPLE_TEXT, "num_cards": 50},
    )
    assert bad_count.status_code == 422
