"""
Backend health and global error-handler tests.
Run with: pytest backend/tests/
"""
import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app import app as flask_app


@pytest.fixture
def client():
    flask_app.config["TESTING"] = True
    with flask_app.test_client() as c:
        yield c


def test_health_returns_200(client):
    assert client.get("/api/health").status_code == 200


def test_health_success_envelope(client):
    data = client.get("/api/health").get_json()
    assert data["success"] is True
    assert data["data"]["status"] == "ok"
    assert data["data"]["service"] == "StudyAI API"
    assert data["data"]["storage"] in {"firestore", "local_json"}


def test_health_no_error_key(client):
    data = client.get("/api/health").get_json()
    assert "error" not in data


def test_cors_header_for_allowed_origin(client):
    r = client.get("/api/health", headers={"Origin": "http://localhost:5173"})
    assert r.status_code == 200
    assert r.headers.get("Access-Control-Allow-Origin") == "http://localhost:5173"


def test_404_returns_error_envelope(client):
    r = client.get("/api/nonexistent")
    assert r.status_code == 404
    data = r.get_json()
    assert data["success"] is False
    assert data["error"]["code"] == "NOT_FOUND"
    assert "message" in data["error"]


def test_405_returns_error_envelope(client):
    r = client.post("/api/health")
    assert r.status_code == 405
    data = r.get_json()
    assert data["success"] is False
    assert data["error"]["code"] == "METHOD_NOT_ALLOWED"
