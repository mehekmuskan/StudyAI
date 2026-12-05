"""
Flask Blueprint for Study Material Management (/api/materials).
Supports PDF, DOCX, and TXT/MD multipart uploads as well as JSON text submissions.
"""
import os
from flask import Blueprint, request

from features.materials.parser import MaterialParseError, extract_text_from_file
from features.materials.service import (
    create_material,
    delete_material,
    get_material,
    list_materials,
)
from utils.auth import resolve_request_user
from utils.response import error, success
from utils.validation import require_fields, validate_string_length

materials_bp = Blueprint("materials", __name__)

MIN_CONTENT_CHARS = 20
MAX_CONTENT_CHARS = 100_000


@materials_bp.route("", methods=["POST"])
@materials_bp.route("/", methods=["POST"])
def upload_material_route():
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err

    # Multipart upload path (PDF, DOCX, TXT, MD)
    if request.content_type and "multipart/form-data" in request.content_type.lower():
        uploaded = request.files.get("file")
        if uploaded is None or not uploaded.filename:
            return error("MISSING_FIELDS", "Required file field 'file' is missing.", status=422)

        safe_filename = os.path.basename(uploaded.filename.replace("\\", "/")) or "upload"

        raw_title = (request.form.get("title") or "").strip()
        if not raw_title:
            raw_title = os.path.splitext(safe_filename)[0] or "Untitled Material"

        raw_subject = (request.form.get("subject") or "General").strip() or "General"

        title, err = validate_string_length(raw_title, "title", min_len=2, max_len=200)
        if err:
            return err
        subject, err = validate_string_length(raw_subject, "subject", min_len=2, max_len=120)
        if err:
            return err

        try:
            file_bytes = uploaded.read()
            extracted_text, source_type = extract_text_from_file(safe_filename, file_bytes)
        except MaterialParseError as exc:
            return error(exc.code, exc.message, status=exc.status)

        record = create_material(
            user_id=user_id,
            title=title,
            subject=subject,
            content=extracted_text,
            source_type=source_type,
            filename=safe_filename,
        )
        return success(record, status=201)

    # JSON submission path
    body, err = require_fields(request, ["title", "content"])
    if err:
        return err

    title, err = validate_string_length(body["title"], "title", min_len=2, max_len=200)
    if err:
        return err
    raw_subject = body.get("subject", "General")
    subject, err = validate_string_length(raw_subject, "subject", min_len=2, max_len=120)
    if err:
        return err
    content, err = validate_string_length(
        body["content"], "content", min_len=MIN_CONTENT_CHARS, max_len=MAX_CONTENT_CHARS
    )
    if err:
        return err

    record = create_material(
        user_id=user_id,
        title=title,
        subject=subject,
        content=content,
        source_type="text",
    )
    return success(record, status=201)


@materials_bp.route("", methods=["GET"])
@materials_bp.route("/", methods=["GET"])
def list_materials_route():
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err
    return success({"materials": list_materials(user_id)}, status=200)


@materials_bp.route("/<material_id>", methods=["GET"])
def get_material_route(material_id: str):
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err
    doc = get_material(material_id, user_id)
    if doc is None:
        return error("NOT_FOUND", f'Material "{material_id}" was not found.', status=404)
    return success(doc, status=200)


@materials_bp.route("/<material_id>", methods=["DELETE"])
def delete_material_route(material_id: str):
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err
    deleted = delete_material(material_id, user_id)
    if not deleted:
        return error("NOT_FOUND", f'Material "{material_id}" was not found.', status=404)
    return success({"deleted": True, "material_id": material_id}, status=200)
