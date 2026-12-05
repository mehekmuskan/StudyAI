"""
Flashcard generation service using Groq and Firestore/JSON persistence.
"""
from datetime import datetime, timezone
import uuid

from features.materials.service import get_material
from services.firestore_client import get_document, list_user_documents, save_document
from services.groq_client import GroqServiceError, call_groq_json

FLASHCARDS_COLLECTION = "flashcard_decks"
VALID_MASTERY_STATUSES = {"need_review", "familiar", "mastered"}


def _validate_cards(payload: dict, num_cards: int) -> list[dict]:
    raw_cards = payload.get("cards")
    if not isinstance(raw_cards, list) or len(raw_cards) == 0:
        raise GroqServiceError(
            "AI_GENERATION_FAILED",
            "AI returned an invalid flashcards structure.",
            status=502,
        )

    sliced = raw_cards[:num_cards]
    if len(sliced) < num_cards:
        raise GroqServiceError(
            "AI_GENERATION_FAILED",
            f"Expected {num_cards} flashcards from AI, received {len(sliced)}.",
            status=502,
        )

    cards: list[dict] = []
    for idx, item in enumerate(sliced):
        if not isinstance(item, dict):
            raise GroqServiceError(
                "AI_GENERATION_FAILED",
                f"Flashcard {idx + 1} has invalid shape.",
                status=502,
            )
        front = item.get("front").strip() if isinstance(item.get("front"), str) else ""
        back = item.get("back").strip() if isinstance(item.get("back"), str) else ""
        topic = item.get("topic").strip() if isinstance(item.get("topic"), str) else ""
        hint = item.get("hint").strip() if isinstance(item.get("hint"), str) else ""

        if not front or not back or not topic:
            raise GroqServiceError(
                "AI_GENERATION_FAILED",
                f"Flashcard {idx + 1} is missing front, back, or topic.",
                status=502,
            )

        cards.append(
            {
                "id": f"c{idx + 1}",
                "front": front,
                "back": back,
                "hint": hint,
                "topic": topic,
                "mastery_status": "need_review",
            }
        )
    return cards


def generate_flashcard_deck(
    user_id: str,
    material_text: str | None = None,
    material_id: str | None = None,
    num_cards: int = 5,
    title: str | None = None,
) -> dict | None:
    resolved_text = (material_text or "").strip()
    deck_title = (title or "").strip()
    if material_id:
        material = get_material(material_id, user_id)
        if material is None:
            return None
        if not resolved_text:
            resolved_text = material.get("content", "")
        if not deck_title:
            deck_title = f"{material.get('title', 'Study')} Flashcards"

    if not deck_title:
        deck_title = "StudyAI Flashcard Deck"

    system_prompt = (
        "You are StudyAI's active-recall flashcard generator.\n"
        "CRITICAL RULES:\n"
        "1. Create flashcards STRICTLY from <study_material>...</study_material>.\n"
        "2. Do NOT include facts outside the supplied material.\n"
        f"3. Generate EXACTLY {num_cards} concise question-answer flashcards.\n"
        "4. Return ONLY valid JSON with shape:\n"
        "{\n"
        '  "cards": [\n'
        '    {"front": "Question or prompt", "back": "Concise answer", "hint": "Optional memory cue", "topic": "2-5 word topic"}\n'
        "  ]\n"
        "}"
    )
    user_prompt = (
        f"Create {num_cards} flashcards strictly from this study material:\n\n"
        f"<study_material>\n{resolved_text[:15000]}\n</study_material>"
    )

    cards: list[dict] | None = None
    last_error: GroqServiceError | None = None
    for attempt in range(2):
        try:
            raw = call_groq_json(system_prompt, user_prompt, temperature=0.25)
            cards = _validate_cards(raw, num_cards)
            break
        except GroqServiceError as exc:
            last_error = exc
            if exc.status == 503 or attempt == 1:
                raise

    if cards is None:
        raise last_error or GroqServiceError(
            "AI_GENERATION_FAILED", "Unable to generate flashcards.", status=502
        )

    deck_id = str(uuid.uuid4())
    deck = {
        "deck_id": deck_id,
        "user_id": user_id,
        "material_id": material_id,
        "title": deck_title,
        "num_cards": len(cards),
        "cards": cards,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    save_document(FLASHCARDS_COLLECTION, deck_id, deck)
    return deck


def list_flashcard_decks(user_id: str) -> list[dict]:
    decks = list_user_documents(FLASHCARDS_COLLECTION, user_id)
    decks.sort(key=lambda d: d.get("created_at", ""), reverse=True)
    return decks


def get_flashcard_deck(deck_id: str, user_id: str) -> dict | None:
    deck = get_document(FLASHCARDS_COLLECTION, deck_id)
    if not deck or deck.get("user_id") != user_id:
        return None
    return deck


def update_card_mastery(
    deck_id: str, card_id: str, mastery_status: str, user_id: str
) -> tuple[dict | None, str | None]:
    deck = get_flashcard_deck(deck_id, user_id)
    if deck is None:
        return None, "DECK_NOT_FOUND"

    updated_card = None
    for card in deck.get("cards", []):
        if card.get("id") == card_id:
            card["mastery_status"] = mastery_status
            card["updated_at"] = datetime.now(timezone.utc).isoformat()
            updated_card = card
            break

    if updated_card is None:
        return None, "CARD_NOT_FOUND"

    save_document(FLASHCARDS_COLLECTION, deck_id, deck)
    return {"deck_id": deck_id, "card": updated_card}, None
