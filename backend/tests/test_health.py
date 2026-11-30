"""
Backend tests – run with:  pytest backend/tests/
"""
import pytest
import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app import app as flask_app


@pytest.fixture
def client():
    flask_app.config["TESTING"] = True
    with flask_app.test_client() as c:
        yield c


# ── Health endpoint ───────────────────────────────────────────────────────────

def test_health_returns_200(client):
    assert client.get("/api/health").status_code == 200

def test_health_success_envelope(client):
    data = client.get("/api/health").get_json()
    assert data["success"] is True
    assert data["data"]["status"] == "ok"
    assert data["data"]["service"] == "StudyAI API"

def test_health_no_error_key(client):
    data = client.get("/api/health").get_json()
    assert "error" not in data


# ── Global error handlers ─────────────────────────────────────────────────────

def test_404_returns_error_envelope(client):
    r = client.get("/api/nonexistent")
    assert r.status_code == 404
    data = r.get_json()
    assert data["success"] is False
    assert data["error"]["code"] == "NOT_FOUND"
    assert "message" in data["error"]

def test_405_returns_error_envelope(client):
    r = client.post("/api/health")          # POST is not registered
    assert r.status_code == 405
    data = r.get_json()
    assert data["success"] is False
    assert data["error"]["code"] == "METHOD_NOT_ALLOWED"


# ── Validation helper unit tests ──────────────────────────────────────────────

def test_require_fields_missing(client):
    """Simulate a future POST endpoint's validation path."""
    import json
    from utils.validation import require_fields
    from unittest.mock import MagicMock

    req = MagicMock()
    req.is_json = True
    req.get_json.return_value = {"title": ""}   # empty → counts as missing

    with flask_app.test_request_context():
        data, err_resp = require_fields(req, ["title", "content"])
    assert data is None
    # err_resp is a tuple (Response, status_code)
    body = err_resp[0].get_json()
    assert body["success"] is False
    assert body["error"]["code"] == "MISSING_FIELDS"

def test_require_fields_ok(client):
    from utils.validation import require_fields
    from unittest.mock import MagicMock

    req = MagicMock()
    req.is_json = True
    req.get_json.return_value = {"title": "Hello", "content": "World"}

    with flask_app.test_request_context():
        data, err_resp = require_fields(req, ["title", "content"])
    assert err_resp is None
    assert data["title"] == "Hello"

def test_require_fields_not_json(client):
    from utils.validation import require_fields
    from unittest.mock import MagicMock

    req = MagicMock()
    req.is_json = False

    with flask_app.test_request_context():
        data, err_resp = require_fields(req, ["title"])
    assert data is None
    body = err_resp[0].get_json()
    assert body["error"]["code"] == "INVALID_CONTENT_TYPE"
