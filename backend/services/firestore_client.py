"""
Persistence service for StudyAI.
Uses Firebase Firestore when FIREBASE_PROJECT_ID and GOOGLE_APPLICATION_CREDENTIALS
are configured, with automatic local JSON file fallback.
"""
import json
import os
from pathlib import Path

try:
    import firebase_admin
    from firebase_admin import credentials, firestore
except ImportError:  # pragma: no cover - optional runtime fallback
    firebase_admin = None
    credentials = None
    firestore = None

_firestore_client = None
_firestore_init_attempted = False


def reset_firestore_cache():
    """Reset cached Firestore client state (intended for tests)."""
    global _firestore_client, _firestore_init_attempted
    _firestore_client = None
    _firestore_init_attempted = False


def _get_data_dir() -> Path:
    override = (os.getenv("STUDYAI_DATA_DIR") or "").strip()
    if override:
        return Path(override)
    return Path(__file__).resolve().parent.parent / "data"


def _get_firestore_client():
    global _firestore_client, _firestore_init_attempted
    if _firestore_init_attempted:
        return _firestore_client

    _firestore_init_attempted = True
    project_id = (os.getenv("FIREBASE_PROJECT_ID") or "").strip()
    creds_path = (os.getenv("GOOGLE_APPLICATION_CREDENTIALS") or "").strip()

    if not project_id or not creds_path or firebase_admin is None:
        return None
    if not Path(creds_path).is_file():
        return None

    try:
        if not firebase_admin._apps:
            cred = credentials.Certificate(creds_path)
            firebase_admin.initialize_app(cred, {"projectId": project_id})
        _firestore_client = firestore.client()
    except Exception:
        _firestore_client = None

    return _firestore_client


def get_storage_mode() -> str:
    """Return 'firestore' when Firebase is active, otherwise 'local_json'."""
    return "firestore" if _get_firestore_client() is not None else "local_json"


def _read_json_collection(collection: str) -> dict:
    file_path = _get_data_dir() / f"{collection}.json"
    if not file_path.is_file():
        return {}
    try:
        with file_path.open("r", encoding="utf-8") as fh:
            data = json.load(fh)
            return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}


def _write_json_collection(collection: str, payload: dict) -> None:
    data_dir = _get_data_dir()
    data_dir.mkdir(parents=True, exist_ok=True)
    file_path = data_dir / f"{collection}.json"
    with file_path.open("w", encoding="utf-8") as fh:
        json.dump(payload, fh, indent=2)


def save_document(collection: str, doc_id: str, data: dict) -> str:
    """
    Persist a document to Firestore, falling back to local JSON if unconfigured or failing.
    Returns the storage backend used ('firestore' or 'local_json').
    """
    client = _get_firestore_client()
    if client is not None:
        try:
            client.collection(collection).document(doc_id).set(data)
            return "firestore"
        except Exception:
            pass

    records = _read_json_collection(collection)
    records[doc_id] = data
    _write_json_collection(collection, records)
    return "local_json"


def get_document(collection: str, doc_id: str) -> dict | None:
    """Retrieve a document by ID from Firestore or local JSON fallback."""
    client = _get_firestore_client()
    if client is not None:
        try:
            snap = client.collection(collection).document(doc_id).get()
            return snap.to_dict() if snap.exists else None
        except Exception:
            pass

    records = _read_json_collection(collection)
    doc = records.get(doc_id)
    return doc if isinstance(doc, dict) else None


def list_documents(collection: str) -> list[dict]:
    """List all documents in a collection from Firestore or local JSON fallback."""
    client = _get_firestore_client()
    if client is not None:
        try:
            docs = client.collection(collection).stream()
            return [d.to_dict() for d in docs if d.exists]
        except Exception:
            pass

    records = _read_json_collection(collection)
    return [v for v in records.values() if isinstance(v, dict)]


def delete_document(collection: str, doc_id: str) -> bool:
    """Delete a document by ID from Firestore or local JSON fallback. Returns True if deleted."""
    deleted = False
    client = _get_firestore_client()
    if client is not None:
        try:
            doc_ref = client.collection(collection).document(doc_id)
            snap = doc_ref.get()
            if snap.exists:
                doc_ref.delete()
                return True
            return False
        except Exception:
            pass

    records = _read_json_collection(collection)
    if doc_id in records:
        del records[doc_id]
        _write_json_collection(collection, records)
        deleted = True
    return deleted


def list_user_documents(collection: str, user_id: str) -> list[dict]:
    """List documents belonging to a specific user_id from Firestore or local JSON fallback."""
    client = _get_firestore_client()
    if client is not None:
        try:
            docs = client.collection(collection).where("user_id", "==", user_id).stream()
            return [d.to_dict() for d in docs if d.exists]
        except Exception:
            pass

    return [doc for doc in list_documents(collection) if doc.get("user_id") == user_id]

