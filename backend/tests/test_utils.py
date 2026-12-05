"""
Unit tests for utils/response.py and utils/validation.py.
"""
import os
import sys
from unittest.mock import MagicMock

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from app import app as flask_app
from utils.response import error, success
from utils.validation import (
    require_fields,
    validate_enum,
    validate_int_range,
    validate_string_length,
)


@pytest.fixture
def ctx():
    with flask_app.app_context():
        yield


def test_success_default_status(ctx):
    resp, status = success({"k": "v"})
    assert status == 200
    assert resp.get_json() == {"success": True, "data": {"k": "v"}}


def test_success_custom_status(ctx):
    resp, status = success({"id": 1}, status=201)
    assert status == 201


def test_success_none_data(ctx):
    resp, _ = success()
    assert resp.get_json() == {"success": True, "data": None}


def test_success_list_data(ctx):
    resp, _ = success([1, 2, 3])
    assert resp.get_json()["data"] == [1, 2, 3]


def test_error_shape(ctx):
    resp, status = error("MY_CODE", "Something broke.", status=422)
    assert status == 422
    body = resp.get_json()
    assert body["success"] is False
    assert body["error"]["code"] == "MY_CODE"
    assert body["error"]["message"] == "Something broke."


def test_error_default_status(ctx):
    _, status = error("X", "y")
    assert status == 400


def test_500_handler():
    from flask import Flask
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


def test_require_fields_missing():
    req = MagicMock()
    req.is_json = True
    req.get_json.return_value = {"title": ""}

    with flask_app.test_request_context():
        data, err_resp = require_fields(req, ["title", "content"])
    assert data is None
    assert err_resp[1] == 422
    assert err_resp[0].get_json()["error"]["code"] == "MISSING_FIELDS"


def test_require_fields_null_json():
    req = MagicMock()
    req.is_json = True
    req.get_json.return_value = None

    with flask_app.test_request_context():
        data, err_resp = require_fields(req, ["x"])
    assert data is None
    assert err_resp[1] == 400
    assert err_resp[0].get_json()["error"]["code"] == "INVALID_JSON"


def test_require_fields_not_json():
    req = MagicMock()
    req.is_json = False

    with flask_app.test_request_context():
        data, err_resp = require_fields(req, ["title"])
    assert data is None
    assert err_resp[1] == 415
    assert err_resp[0].get_json()["error"]["code"] == "INVALID_CONTENT_TYPE"


def test_require_fields_ok():
    req = MagicMock()
    req.is_json = True
    req.get_json.return_value = {"title": "Hello", "content": "World"}

    with flask_app.test_request_context():
        data, err_resp = require_fields(req, ["title", "content"])
    assert err_resp is None
    assert data["title"] == "Hello"


def test_validate_helpers(ctx):
    text, err = validate_string_length("  hello world  ", "notes", min_len=5, max_len=50)
    assert err is None
    assert text == "hello world"

    _, err = validate_string_length("hi", "notes", min_len=5, max_len=50)
    assert err[1] == 422

    num, err = validate_int_range(5, "num_questions", 1, 20)
    assert err is None
    assert num == 5

    _, err = validate_int_range(True, "num_questions", 1, 20)
    assert err[1] == 422

    val, err = validate_enum("mcq", "question_type", {"mcq", "true_false"})
    assert err is None
    assert val == "mcq"

    _, err = validate_enum("essay", "question_type", {"mcq", "true_false"})
    assert err[1] == 422
