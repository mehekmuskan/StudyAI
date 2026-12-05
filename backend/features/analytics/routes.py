"""
Flask Blueprint for Learning Analytics and Study Activity (/api/analytics).
"""
from flask import Blueprint, request

from features.analytics.service import compute_learning_analytics, log_study_activity
from utils.auth import resolve_request_user
from utils.response import error, success
from utils.validation import require_fields, validate_string_length

analytics_bp = Blueprint("analytics", __name__)


@analytics_bp.route("", methods=["GET"])
@analytics_bp.route("/", methods=["GET"])
@analytics_bp.route("/summary", methods=["GET"])
def get_analytics_route():
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err
    return success(compute_learning_analytics(user_id), status=200)


@analytics_bp.route("/activity", methods=["POST"])
def log_activity_route():
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err

    body, err = require_fields(request, ["activity_type"])
    if err:
        return err

    activity_type, err = validate_string_length(
        body["activity_type"], "activity_type", min_len=2, max_len=100
    )
    if err:
        return err

    duration = body.get("duration_minutes", 0)
    if isinstance(duration, bool) or not isinstance(duration, (int, float)) or duration < 0 or duration > 1440:
        return error(
            "VALIDATION_ERROR",
            "duration_minutes must be a number between 0 and 1440.",
            status=422,
        )

    record = log_study_activity(
        user_id=user_id,
        activity_type=activity_type,
        topic=body.get("topic") if isinstance(body.get("topic"), str) else None,
        duration_minutes=duration,
        notes=body.get("notes") if isinstance(body.get("notes"), str) else None,
    )
    return success(record, status=201)
