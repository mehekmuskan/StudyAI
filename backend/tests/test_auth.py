"""
Tests for StudyAI Authentication (/api/auth) and user-specific data isolation.
"""
import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app import create_app
from services import firestore_client


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("STUDYAI_DATA_DIR", str(tmp_path))
    monkeypatch.setenv("AUTH_SECRET_KEY", "test-auth-secret-key-for-pytest")
    monkeypatch.delenv("FIREBASE_PROJECT_ID", raising=False)
    monkeypatch.delenv("GOOGLE_APPLICATION_CREDENTIALS", raising=False)
    firestore_client.reset_firestore_cache()

    flask_app = create_app()
    flask_app.config["TESTING"] = True
    with flask_app.test_client() as c:
        yield c


def test_register_login_me_and_verify_flow(client):
    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Alice Student",
            "email": "Alice@example.com",
            "password": "securepassword123",
        },
    )
    assert reg.status_code == 201
    reg_data = reg.get_json()["data"]
    assert reg_data["user"]["email"] == "alice@example.com"
    assert "password_hash" not in reg_data["user"]
    assert "password" not in reg_data["user"]
    token = reg_data["token"]
    assert token

    # Duplicate email returns 409
    dup = client.post(
        "/api/auth/register",
        json={"name": "Alice 2", "email": "alice@example.com", "password": "securepassword123"},
    )
    assert dup.status_code == 409
    assert dup.get_json()["error"]["code"] == "CONFLICT"

    # Bad login returns 401
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401
    assert bad_login.get_json()["error"]["code"] == "UNAUTHORIZED"

    # Good login returns 200 and fresh token
    login = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "securepassword123"},
    )
    assert login.status_code == 200
    login_token = login.get_json()["data"]["token"]

    # /me requires Bearer token
    me_unauth = client.get("/api/auth/me")
    assert me_unauth.status_code == 401

    me_bad = client.get("/api/auth/me", headers={"Authorization": "Bearer invalid.token.here"})
    assert me_bad.status_code == 401

    me_ok = client.get("/api/auth/me", headers={"Authorization": f"Bearer {login_token}"})
    assert me_ok.status_code == 200
    assert me_ok.get_json()["data"]["user"]["email"] == "alice@example.com"

    verify = client.post("/api/auth/verify", json={"token": login_token})
    assert verify.status_code == 200
    assert verify.get_json()["data"]["valid"] is True


def test_register_validation_errors(client):
    bad_email = client.post(
        "/api/auth/register",
        json={"name": "Bob", "email": "not-an-email", "password": "securepassword123"},
    )
    assert bad_email.status_code == 422
    assert bad_email.get_json()["error"]["code"] == "VALIDATION_ERROR"

    short_pw = client.post(
        "/api/auth/register",
        json={"name": "Bob", "email": "bob@example.com", "password": "123"},
    )
    assert short_pw.status_code == 422
    assert short_pw.get_json()["error"]["code"] == "VALIDATION_ERROR"

    long_pw = client.post(
        "/api/auth/register",
        json={"name": "Bob", "email": "bob@example.com", "password": "x" * 129},
    )
    assert long_pw.status_code == 422
    assert long_pw.get_json()["error"]["code"] == "VALIDATION_ERROR"


def test_user_specific_storage_isolation(client):
    r1 = client.post(
        "/api/auth/register",
        json={"name": "User One", "email": "u1@example.com", "password": "password123"},
    )
    r2 = client.post(
        "/api/auth/register",
        json={"name": "User Two", "email": "u2@example.com", "password": "password123"},
    )
    t1 = r1.get_json()["data"]["token"]
    t2 = r2.get_json()["data"]["token"]

    # User 1 creates a material
    mat_resp = client.post(
        "/api/materials",
        headers={"Authorization": f"Bearer {t1}"},
        json={
            "title": "User 1 Biology Notes",
            "subject": "Biology",
            "content": "Cellular respiration converts glucose into ATP inside mitochondria.",
        },
    )
    assert mat_resp.status_code == 201
    mat_id = mat_resp.get_json()["data"]["material_id"]

    # User 2 cannot list, read, or delete User 1's material
    list_u2 = client.get("/api/materials", headers={"Authorization": f"Bearer {t2}"})
    assert list_u2.status_code == 200
    assert list_u2.get_json()["data"]["materials"] == []

    get_u2 = client.get(f"/api/materials/{mat_id}", headers={"Authorization": f"Bearer {t2}"})
    assert get_u2.status_code == 404

    del_u2 = client.delete(f"/api/materials/{mat_id}", headers={"Authorization": f"Bearer {t2}"})
    assert del_u2.status_code == 404

    # User 1 can still access it
    get_u1 = client.get(f"/api/materials/{mat_id}", headers={"Authorization": f"Bearer {t1}"})
    assert get_u1.status_code == 200


def test_token_alg_rejection_and_cross_user_quiz_isolation(client, monkeypatch):
    import base64
    import hashlib
    import hmac
    import json
    import time

    # Crafted token with alg=none signed even with the secret must be rejected
    header = base64.urlsafe_b64encode(b'{"alg":"none","typ":"JWT"}').rstrip(b"=").decode("ascii")
    payload = (
        base64.urlsafe_b64encode(
            json.dumps({"sub": "u1", "exp": int(time.time()) + 3600}).encode("utf-8")
        )
        .rstrip(b"=")
        .decode("ascii")
    )
    sig = base64.urlsafe_b64encode(
        hmac.new(b"test-auth-secret-key-for-pytest", f"{header}.{payload}".encode(), hashlib.sha256).digest()
    ).rstrip(b"=").decode("ascii")
    forged = f"{header}.{payload}.{sig}"
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {forged}"}).status_code == 401

    # Strict quiz isolation between users and anonymous caller
    r1 = client.post(
        "/api/auth/register",
        json={"name": "Quiz Owner", "email": "qowner@example.com", "password": "password123"},
    )
    r2 = client.post(
        "/api/auth/register",
        json={"name": "Other User", "email": "qother@example.com", "password": "password123"},
    )
    t1 = r1.get_json()["data"]["token"]
    t2 = r2.get_json()["data"]["token"]

    firestore_client.save_document(
        "quizzes",
        "quiz-u1",
        {
            "quiz_id": "quiz-u1",
            "user_id": r1.get_json()["data"]["user"]["id"],
            "question_type": "true_false",
            "num_questions": 1,
            "questions": [
                {
                    "id": "q1",
                    "question": "Water boils at 100C at standard pressure.",
                    "type": "true_false",
                    "options": ["True", "False"],
                    "correct_answer": "True",
                    "explanation": "Standard boiling point of water is 100C.",
                    "topic": "Thermodynamics",
                }
            ],
        },
    )
    firestore_client.save_document(
        "quizzes",
        "quiz-anon",
        {
            "quiz_id": "quiz-anon",
            "user_id": "anonymous",
            "question_type": "true_false",
            "num_questions": 1,
            "questions": [],
        },
    )

    assert client.get("/api/quiz/quiz-u1", headers={"Authorization": f"Bearer {t1}"}).status_code == 200
    assert client.get("/api/quiz/quiz-u1", headers={"Authorization": f"Bearer {t2}"}).status_code == 404
    assert client.get("/api/quiz/quiz-u1").status_code == 404
    assert client.get("/api/quiz/quiz-anon", headers={"Authorization": f"Bearer {t1}"}).status_code == 404
