"""
Flask Blueprint for StudyAI AI Summarizer (/api/summarizer).
"""
from flask import Blueprint, request

from features.summarizer.service import (
    VALID_SUMMARY_STYLES,
    generate_summary,
    get_summary,
    list_summaries,
)
from services.groq_client import GroqServiceError
from utils.auth import resolve_request_user
from utils.response import error, success
from utils.validation import validate_enum, validate_string_length

summarizer_bp = Blueprint("summarizer", __name__)


@summarizer_bp.route("", methods=["POST"])
@summarizer_bp.route("/", methods=["POST"])
@summarizer_bp.route("/generate", methods=["POST"])
def generate_summary_route():
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err

    if not request.is_json:
        return error("INVALID_CONTENT_TYPE", "Request must be JSON.", status=415)
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return error("INVALID_JSON", "Request body is not valid JSON.", status=400)

    material_text = body.get("material_text")
    material_id = body.get("material_id")
    if not material_text and not material_id:
        return error(
            "MISSING_FIELDS",
            "Required field missing: provide either material_text or material_id.",
            status=422,
        )

    cleaned_text = None
    if material_text is not None and material_text != "":
        cleaned_text, err = validate_string_length(
            material_text, "material_text", min_len=30, max_len=30_000
        )
        if err:
            return err

    cleaned_id = None
    if material_id is not None and material_id != "":
        cleaned_id, err = validate_string_length(material_id, "material_id", min_len=1, max_len=200)
        if err:
            return err

    style_raw = body.get("style", "concise_overview")
    style, err = validate_enum(style_raw, "style", VALID_SUMMARY_STYLES)
    if err:
        return err

    try:
        summary = generate_summary(
            user_id=user_id,
            material_text=cleaned_text,
            material_id=cleaned_id,
            style=style,
        )
        if summary is None:
            return error("NOT_FOUND", f'Material "{cleaned_id}" was not found.', status=404)
        return success(summary, status=201)
    except GroqServiceError as exc:
        return error(exc.code, exc.message, status=exc.status)
    except Exception:
        return error("INTERNAL_ERROR", "Failed to generate summary.", status=500)


@summarizer_bp.route("", methods=["GET"])
@summarizer_bp.route("/", methods=["GET"])
def list_summaries_route():
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err
    return success({"summaries": list_summaries(user_id)}, status=200)


@summarizer_bp.route("/<target_id>", methods=["GET"])
def get_summary_route(target_id: str):
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err
    summary = get_summary(target_id, user_id)
    if summary is None:
        return error("NOT_FOUND", f'Summary "{target_id}" was not found.', status=404)
    return success(summary, status=200)
