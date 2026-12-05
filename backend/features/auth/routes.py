"""
Flask Blueprint for StudyAI User Authentication (/api/auth).
"""
from flask import Blueprint, g, request

from features.auth.service import authenticate_user, get_user_profile, register_user
from utils.auth import require_auth, verify_access_token, extract_bearer_token
from utils.response import error, success
from utils.validation import require_fields, validate_string_length

auth_bp = Blueprint("auth", __name__)


@auth_bp.route("/register", methods=["POST"])
def register_route():
    body, err = require_fields(request, ["name", "email", "password"])
    if err:
        return err

    name, err = validate_string_length(body["name"], "name", min_len=2, max_len=120)
    if err:
        return err

    email, err = validate_string_length(body["email"], "email", min_len=5, max_len=254)
    if err:
        return err

    password = body["password"]
    if not isinstance(password, str):
        return error("VALIDATION_ERROR", "password must be a string.", status=422)

    result, svc_err = register_user(name, email, password)
    if svc_err:
        code, message, status = svc_err
        return error(code, message, status=status)

    return success(result, status=201)


@auth_bp.route("/login", methods=["POST"])
def login_route():
    body, err = require_fields(request, ["email", "password"])
    if err:
        return err

    email = body["email"]
    password = body["password"]
    if not isinstance(email, str) or not isinstance(password, str):
        return error("VALIDATION_ERROR", "email and password must be strings.", status=422)

    result = authenticate_user(email, password)
    if result is None:
        return error("UNAUTHORIZED", "Invalid email or password.", status=401)

    return success(result, status=200)


@auth_bp.route("/me", methods=["GET"])
@require_auth
def me_route():
    profile = get_user_profile(g.current_user["id"])
    if profile is None:
        return error("UNAUTHORIZED", "User account no longer exists.", status=401)
    return success({"user": profile}, status=200)


@auth_bp.route("/verify", methods=["POST"])
def verify_route():
    token, has_header = extract_bearer_token(request)
    if not has_header and request.is_json:
        body = request.get_json(silent=True) or {}
        if isinstance(body, dict) and isinstance(body.get("token"), str):
            token = body["token"].strip()

    if not token:
        return error("UNAUTHORIZED", "Authentication token is missing.", status=401)

    claims = verify_access_token(token)
    if not claims:
        return error("UNAUTHORIZED", "Invalid or expired authentication token.", status=401)

    profile = get_user_profile(claims["sub"])
    if not profile:
        return error("UNAUTHORIZED", "User account no longer exists.", status=401)

    return success({"valid": True, "user": profile}, status=200)
