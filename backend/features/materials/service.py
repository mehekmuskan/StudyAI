"""
Study material persistence and user-scoped retrieval logic.
"""
from datetime import datetime, timezone
import uuid

from features.materials.parser import chunk_text, normalize_text
from services.firestore_client import (
    delete_document,
    get_document,
    list_user_documents,
    save_document,
)

MATERIALS_COLLECTION = "materials"


def create_material(
    user_id: str,
    title: str,
    subject: str,
    content: str,
    source_type: str = "text",
    filename: str | None = None,
) -> dict:
    normalized = normalize_text(content)
    chunks = chunk_text(normalized)
    material_id = str(uuid.uuid4())
    record = {
        "material_id": material_id,
        "user_id": user_id,
        "title": title.strip(),
        "subject": subject.strip(),
        "source_type": source_type,
        "filename": filename,
        "content": normalized,
        "chunks": chunks,
        "chunk_count": len(chunks),
        "char_count": len(normalized),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    save_document(MATERIALS_COLLECTION, material_id, record)
    return record


def list_materials(user_id: str) -> list[dict]:
    items = list_user_documents(MATERIALS_COLLECTION, user_id)
    items.sort(key=lambda d: d.get("created_at", ""), reverse=True)
    return items


def get_material(material_id: str, user_id: str) -> dict | None:
    doc = get_document(MATERIALS_COLLECTION, material_id)
    if not doc or doc.get("user_id") != user_id:
        return None
    return doc


def delete_material(material_id: str, user_id: str) -> bool:
    doc = get_material(material_id, user_id)
    if not doc:
        return False
    return delete_document(MATERIALS_COLLECTION, material_id)
