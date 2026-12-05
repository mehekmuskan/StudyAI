"""
AI Summarizer business logic using Groq Chat Completions and Firestore/JSON persistence.
"""
from datetime import datetime, timezone
import uuid

from features.materials.service import get_material
from services.firestore_client import get_document, list_user_documents, save_document
from services.groq_client import GroqServiceError, call_groq_json

SUMMARIES_COLLECTION = "summaries"
VALID_SUMMARY_STYLES = {"concise_overview", "bullet_points", "concept_breakdown"}


def _validate_summary_payload(payload: dict) -> dict:
    title = payload.get("title")
    overview = payload.get("overview")
    key_points = payload.get("key_points")
    concepts = payload.get("concepts", [])
    takeaways = payload.get("takeaways", [])

    if not isinstance(title, str) or not title.strip():
        raise GroqServiceError("AI_GENERATION_FAILED", "Summary missing title.", status=502)
    if not isinstance(overview, str) or not overview.strip():
        raise GroqServiceError("AI_GENERATION_FAILED", "Summary missing overview.", status=502)
    if not isinstance(key_points, list) or len(key_points) == 0:
        raise GroqServiceError("AI_GENERATION_FAILED", "Summary missing key_points.", status=502)

    cleaned_points = [str(p).strip() for p in key_points if str(p).strip()]
    if not cleaned_points:
        raise GroqServiceError("AI_GENERATION_FAILED", "Summary key_points cannot be empty.", status=502)

    cleaned_concepts: list[dict] = []
    if isinstance(concepts, list):
        for c in concepts:
            if isinstance(c, dict) and str(c.get("term", "")).strip():
                cleaned_concepts.append(
                    {
                        "term": str(c["term"]).strip(),
                        "definition": str(c.get("definition", "")).strip(),
                    }
                )

    cleaned_takeaways = (
        [str(t).strip() for t in takeaways if str(t).strip()]
        if isinstance(takeaways, list)
        else []
    )

    return {
        "title": title.strip(),
        "overview": overview.strip(),
        "key_points": cleaned_points,
        "concepts": cleaned_concepts,
        "takeaways": cleaned_takeaways,
    }


def generate_summary(
    user_id: str,
    material_text: str | None = None,
    material_id: str | None = None,
    style: str = "concise_overview",
) -> dict | None:
    resolved_text = (material_text or "").strip()
    if material_id:
        material = get_material(material_id, user_id)
        if material is None:
            return None
        if not resolved_text:
            resolved_text = material.get("content", "")

    style_guidance = {
        "concise_overview": "Focus on a crisp high-level synthesis with core bullet points.",
        "bullet_points": "Emphasize structured, scannable bulleted revision points.",
        "concept_breakdown": "Highlight key terms, definitions, and conceptual relationships.",
    }.get(style, "Provide a balanced academic summary.")

    system_prompt = (
        "You are StudyAI's academic summarizer.\n"
        "CRITICAL RULES:\n"
        "1. Summarize STRICTLY from the text inside <study_material>...</study_material>.\n"
        "2. Do NOT add external facts unsupported by the supplied material.\n"
        f"3. Style guidance: {style_guidance}\n"
        "4. Return ONLY valid JSON with this exact shape:\n"
        "{\n"
        '  "title": "Concise topic title",\n'
        '  "overview": "2-4 sentence summary",\n'
        '  "key_points": ["point 1", "point 2"],\n'
        '  "concepts": [{"term": "Term", "definition": "Definition"}],\n'
        '  "takeaways": ["takeaway 1"]\n'
        "}"
    )
    user_prompt = (
        f"Generate a {style} summary strictly from this study material:\n\n"
        f"<study_material>\n{resolved_text[:15000]}\n</study_material>"
    )

    structured: dict | None = None
    last_error: GroqServiceError | None = None
    for attempt in range(2):
        try:
            raw = call_groq_json(system_prompt, user_prompt, temperature=0.2)
            structured = _validate_summary_payload(raw)
            break
        except GroqServiceError as exc:
            last_error = exc
            if exc.status == 503 or attempt == 1:
                raise

    if structured is None:
        raise last_error or GroqServiceError(
            "AI_GENERATION_FAILED", "Unable to generate structured summary.", status=502
        )

    summary_id = str(uuid.uuid4())
    record = {
        "summary_id": summary_id,
        "user_id": user_id,
        "material_id": material_id,
        "style": style,
        **structured,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    save_document(SUMMARIES_COLLECTION, summary_id, record)
    return record


def list_summaries(user_id: str) -> list[dict]:
    items = list_user_documents(SUMMARIES_COLLECTION, user_id)
    items.sort(key=lambda d: d.get("created_at", ""), reverse=True)
    return items


def get_summary(target_id: str, user_id: str) -> dict | None:
    direct = get_document(SUMMARIES_COLLECTION, target_id)
    if direct and direct.get("user_id") == user_id:
        return direct

    for item in list_summaries(user_id):
        if item.get("material_id") == target_id:
            return item
    return None
