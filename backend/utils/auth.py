"""
Authentication and token utilities using HMAC-SHA256 signed tokens and Werkzeug password hashing.
"""
import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from functools import wraps

from flask import g, request

from utils.response import error

_EPHEMERAL_SECRET = secrets.token_hex(32)


def _get_auth_secret() -> bytes:
    configured = (os.getenv("AUTH_SECRET_KEY") or "").strip()
    secret = configured or _EPHEMERAL_SECRET
    return secret.encode("utf-8")


def _get_token_ttl() -> int:
    raw = (os.getenv("AUTH_TOKEN_TTL_SECONDS") or "").strip()
    try:
        ttl = int(raw) if raw else 86400
        return ttl if ttl > 0 else 86400
    except ValueError:
        return 86400


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def create_access_token(user: dict) -> str:
    """Create an HMAC-SHA256 signed JWT-style token for the given user."""
    now = int(time.time())
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode("utf-8"))
    payload = _b64url_encode(
        json.dumps(
            {
                "sub": user["id"],
                "email": user["email"],
                "name": user["name"],
                "iat": now,
                "exp": now + _get_token_ttl(),
            },
            separators=(",", ":"),
        ).encode("utf-8")
    )
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = hmac.new(_get_auth_secret(), signing_input, hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64url_encode(sig)}"


def verify_access_token(token: str) -> dict | None:
    """Verify signature and expiration of a signed token, returning claims or None."""
    if not isinstance(token, str) or token.count(".") != 2:
        return None
    try:
        header_b64, payload_b64, sig_b64 = token.split(".")
        header_obj = json.loads(_b64url_decode(header_b64).decode("utf-8"))
        if not isinstance(header_obj, dict) or header_obj.get("alg") != "HS256":
            return None

        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        expected_sig = hmac.new(_get_auth_secret(), signing_input, hashlib.sha256).digest()
        provided_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, provided_sig):
            return None

        claims = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        if not isinstance(claims, dict):
            return None
        exp = claims.get("exp")
        if isinstance(exp, bool) or not isinstance(exp, int) or exp < int(time.time()):
            return None
        if not isinstance(claims.get("sub"), str) or not claims["sub"]:
            return None
        return claims
    except Exception:
        return None


def extract_bearer_token(req) -> tuple[str | None, bool]:
    """
    Inspect Authorization header.
    Returns (token_str, header_present).
    """
    auth_header = req.headers.get("Authorization")
    if auth_header is None:
        return None, False
    parts = auth_header.strip().split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        return None, True
    return parts[1].strip(), True


def resolve_request_user(req) -> tuple[str | None, tuple | None]:
    """
    Resolve user_id from optional Authorization: Bearer <token>.
    - If no Authorization header is sent, returns ("anonymous", None).
    - If Authorization header is present and invalid/expired, returns (None, 401 error_response).
    - If valid, sets g.current_user and returns (user_id, None).
    """
    token, header_present = extract_bearer_token(req)
    if not header_present:
        g.current_user = None
        return "anonymous", None

    if not token:
        return None, error("UNAUTHORIZED", "Invalid Authorization header format. Expected Bearer <token>.", status=401)

    claims = verify_access_token(token)
    if not claims:
        return None, error("UNAUTHORIZED", "Invalid or expired authentication token.", status=401)

    g.current_user = {
        "id": claims["sub"],
        "email": claims.get("email", ""),
        "name": claims.get("name", ""),
    }
    return claims["sub"], None


def require_auth(fn):
    """Decorator enforcing a valid Bearer token on protected routes."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        token, header_present = extract_bearer_token(request)
        if not header_present or not token:
            return error("UNAUTHORIZED", "Authentication token is required.", status=401)
        claims = verify_access_token(token)
        if not claims:
            return error("UNAUTHORIZED", "Invalid or expired authentication token.", status=401)
        g.current_user = {
            "id": claims["sub"],
            "email": claims.get("email", ""),
            "name": claims.get("name", ""),
        }
        return fn(*args, **kwargs)

    return wrapper
