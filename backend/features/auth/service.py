"""
Authentication service handling user registration, password verification, and token issuance.
"""
from datetime import datetime, timezone
import re
import uuid

from werkzeug.security import check_password_hash, generate_password_hash

from services.firestore_client import get_document, list_documents, save_document
from utils.auth import create_access_token

USERS_COLLECTION = "users"
EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _public_user(user: dict) -> dict:
    return {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "created_at": user["created_at"],
    }


def find_user_by_email(email: str) -> dict | None:
    normalized = email.strip().lower()
    for user in list_documents(USERS_COLLECTION):
        if isinstance(user.get("email"), str) and user["email"].lower() == normalized:
            return user
    return None


def register_user(name: str, email: str, password: str) -> tuple[dict | None, tuple[str, str, int] | None]:
    normalized_email = email.strip().lower()
    if not EMAIL_REGEX.match(normalized_email):
        return None, ("VALIDATION_ERROR", "Please provide a valid email address.", 422)
    if len(password) < 8:
        return None, ("VALIDATION_ERROR", "Password must be at least 8 characters long.", 422)
    if len(password) > 128:
        return None, ("VALIDATION_ERROR", "Password must not exceed 128 characters.", 422)

    if find_user_by_email(normalized_email) is not None:
        return None, ("CONFLICT", "An account with this email already exists.", 409)

    user_id = str(uuid.uuid4())
    user_record = {
        "id": user_id,
        "name": name.strip(),
        "email": normalized_email,
        "password_hash": generate_password_hash(password),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    save_document(USERS_COLLECTION, user_id, user_record)

    public = _public_user(user_record)
    token = create_access_token(public)
    return {"user": public, "token": token}, None


def authenticate_user(email: str, password: str) -> dict | None:
    if len(password) > 256:
        return None
    user = find_user_by_email(email)
    if not user:
        return None
    if not check_password_hash(user.get("password_hash", ""), password):
        return None

    public = _public_user(user)
    token = create_access_token(public)
    return {"user": public, "token": token}


def get_user_profile(user_id: str) -> dict | None:
    user = get_document(USERS_COLLECTION, user_id)
    if not user:
        return None
    return _public_user(user)
