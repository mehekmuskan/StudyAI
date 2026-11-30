"""
Unit tests for utils/response.py and utils/validation.py
"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import pytest
from app import app as flask_app


@pytest.fixture
def ctx():
    with flask_app.app_context():
        yield


# ── response.success() ───────────────────────────────────────────────────────

def test_success_default_status(ctx):
    resp, status = __import__("utils.response", fromlist=["success"]).success({"k": "v"})
    assert status == 200
    assert resp.get_json() == {"success": True, "data": {"k": "v"}}

def test_success_custom_status(ctx):
    resp, status = __import__("utils.response", fromlist=["success"]).success({"id": 1}, status=201)
    assert status == 201

def test_success_none_data(ctx):
    resp, status = __import__("utils.response", fromlist=["success"]).success()
    assert resp.get_json() == {"success": True, "data": None}

def test_success_list_data(ctx):
    resp, _ = __import__("utils.response", fromlist=["success"]).success([1, 2, 3])
    assert resp.get_json()["data"] == [1, 2, 3]


# ── response.error() ─────────────────────────────────────────────────────────

def test_error_shape(ctx):
    from utils.response import error
    resp, status = error("MY_CODE", "Something broke.", status=422)
    assert status == 422
    body = resp.get_json()
    assert body["success"] is False
    assert body["error"]["code"] == "MY_CODE"
    assert body["error"]["message"] == "Something broke."

def test_error_default_status(ctx):
    from utils.response import error
    _, status = error("X", "y")
    assert status == 400


# ── 500 handler ───────────────────────────────────────────────────────────────

def test_500_handler():
    """Trigger the 500 handler using a fresh Flask app so route registration is safe."""
    from flask import Flask
    from flask_cors import CORS
    from utils.response import error as api_error

    test_app = Flask(__name__)
    test_app.config["TESTING"] = False
    test_app.config["PROPAGATE_EXCEPTIONS"] = False

    @test_app.errorhandler(500)
    def _500(_):
        return api_error("INTERNAL_ERROR", "An unexpected error occurred.", status=500)

    @test_app.route("/api/_crash")
    def _crash():
        raise RuntimeError("boom")

    with test_app.test_client() as c:
        r = c.get("/api/_crash")
    assert r.status_code == 500
    body = r.get_json()
    assert body["success"] is False
    assert body["error"]["code"] == "INTERNAL_ERROR"


# ── require_fields: malformed JSON body ──────────────────────────────────────

def test_require_fields_null_json():
    from utils.validation import require_fields
    from unittest.mock import MagicMock
    req = MagicMock()
    req.is_json = True
    req.get_json.return_value = None   # body parses as null

    with flask_app.test_request_context():
        data, err = require_fields(req, ["x"])
    assert data is None
    assert err[0].get_json()["error"]["code"] == "INVALID_JSON"
