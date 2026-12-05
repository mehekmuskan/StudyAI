"""
Flask Blueprint for Adaptive Study Scheduling (/api/schedule).
"""
from datetime import date
from flask import Blueprint, request

from features.schedule.service import (
    VALID_TASK_STATUSES,
    adapt_schedule,
    create_schedule,
    get_schedule,
    list_schedules,
    update_task_status,
)
from utils.auth import resolve_request_user
from utils.response import error, success
from utils.validation import require_fields, validate_enum, validate_string_length

schedule_bp = Blueprint("schedule", __name__)


@schedule_bp.route("", methods=["POST"])
@schedule_bp.route("/", methods=["POST"])
@schedule_bp.route("/generate", methods=["POST"])
def create_schedule_route():
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err

    body, err = require_fields(request, ["goal", "exam_date", "daily_hours"])
    if err:
        return err

    goal, err = validate_string_length(body["goal"], "goal", min_len=2, max_len=200)
    if err:
        return err

    raw_date = body["exam_date"]
    if not isinstance(raw_date, str):
        return error("VALIDATION_ERROR", "exam_date must be an ISO date string (YYYY-MM-DD).", status=422)
    try:
        date.fromisoformat(raw_date.strip())
    except ValueError:
        return error("VALIDATION_ERROR", "exam_date must be a valid YYYY-MM-DD date.", status=422)

    raw_hours = body["daily_hours"]
    if isinstance(raw_hours, bool) or not isinstance(raw_hours, (int, float)):
        return error("VALIDATION_ERROR", "daily_hours must be a number between 0.5 and 16.", status=422)
    daily_hours = float(raw_hours)
    if daily_hours < 0.5 or daily_hours > 16:
        return error("VALIDATION_ERROR", "daily_hours must be between 0.5 and 16.", status=422)

    topics = body.get("topics", [])
    if topics is not None:
        if not isinstance(topics, list) or any(not isinstance(t, str) for t in topics):
            return error("VALIDATION_ERROR", "topics must be an array of strings.", status=422)

    schedule = create_schedule(
        user_id=user_id,
        goal=goal,
        exam_date_str=raw_date.strip(),
        daily_hours=daily_hours,
        topics=topics,
    )
    return success(schedule, status=201)


@schedule_bp.route("", methods=["GET"])
@schedule_bp.route("/", methods=["GET"])
def list_schedules_route():
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err
    return success({"schedules": list_schedules(user_id)}, status=200)


@schedule_bp.route("/<schedule_id>", methods=["GET"])
def get_schedule_route(schedule_id: str):
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err
    schedule = get_schedule(schedule_id, user_id)
    if schedule is None:
        return error("NOT_FOUND", f'Schedule "{schedule_id}" was not found.', status=404)
    return success(schedule, status=200)


@schedule_bp.route("/<schedule_id>/tasks/<task_id>", methods=["PATCH"])
def update_task_status_route(schedule_id: str, task_id: str):
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err

    body, err = require_fields(request, ["status"])
    if err:
        return err

    status_val, err = validate_enum(body["status"], "status", VALID_TASK_STATUSES)
    if err:
        return err

    schedule, err_reason = update_task_status(schedule_id, task_id, status_val, user_id)
    if err_reason == "SCHEDULE_NOT_FOUND":
        return error("NOT_FOUND", f'Schedule "{schedule_id}" was not found.', status=404)
    if err_reason == "TASK_NOT_FOUND":
        return error("NOT_FOUND", f'Task "{task_id}" was not found in schedule.', status=404)
    return success(schedule, status=200)


@schedule_bp.route("/<schedule_id>/adapt", methods=["POST"])
def adapt_schedule_route(schedule_id: str):
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err
    schedule = adapt_schedule(schedule_id, user_id)
    if schedule is None:
        return error("NOT_FOUND", f'Schedule "{schedule_id}" was not found.', status=404)
    return success(schedule, status=200)
