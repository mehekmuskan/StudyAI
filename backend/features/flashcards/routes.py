"""
Flask Blueprint for Flashcard Generation and Mastery Tracking (/api/flashcards).
"""
from flask import Blueprint, request

from features.flashcards.service import (
    VALID_MASTERY_STATUSES,
    generate_flashcard_deck,
    get_flashcard_deck,
    list_flashcard_decks,
    update_card_mastery,
)
from services.groq_client import GroqServiceError
from utils.auth import resolve_request_user
from utils.response import error, success
from utils.validation import (
    require_fields,
    validate_enum,
    validate_int_range,
    validate_string_length,
)

flashcards_bp = Blueprint("flashcards", __name__)


@flashcards_bp.route("", methods=["POST"])
@flashcards_bp.route("/", methods=["POST"])
@flashcards_bp.route("/generate", methods=["POST"])
def generate_flashcards_route():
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

    num_cards, err = validate_int_range(body.get("num_cards", 5), "num_cards", 1, 20)
    if err:
        return err

    title = None
    if body.get("title"):
        title, err = validate_string_length(body["title"], "title", min_len=2, max_len=200)
        if err:
            return err

    try:
        deck = generate_flashcard_deck(
            user_id=user_id,
            material_text=cleaned_text,
            material_id=cleaned_id,
            num_cards=num_cards,
            title=title,
        )
        if deck is None:
            return error("NOT_FOUND", f'Material "{cleaned_id}" was not found.', status=404)
        return success(deck, status=201)
    except GroqServiceError as exc:
        return error(exc.code, exc.message, status=exc.status)
    except Exception:
        return error("INTERNAL_ERROR", "Failed to generate flashcards.", status=500)


@flashcards_bp.route("", methods=["GET"])
@flashcards_bp.route("/", methods=["GET"])
def list_flashcards_route():
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err
    return success({"decks": list_flashcard_decks(user_id)}, status=200)


@flashcards_bp.route("/<deck_id>", methods=["GET"])
def get_flashcard_deck_route(deck_id: str):
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err
    deck = get_flashcard_deck(deck_id, user_id)
    if deck is None:
        return error("NOT_FOUND", f'Flashcard deck "{deck_id}" was not found.', status=404)
    return success(deck, status=200)


@flashcards_bp.route("/<deck_id>/cards/<card_id>", methods=["PATCH"])
def update_card_mastery_route(deck_id: str, card_id: str):
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err

    body, err = require_fields(request, ["mastery_status"])
    if err:
        return err

    mastery_status, err = validate_enum(
        body["mastery_status"], "mastery_status", VALID_MASTERY_STATUSES
    )
    if err:
        return err

    result, err_reason = update_card_mastery(deck_id, card_id, mastery_status, user_id)
    if err_reason == "DECK_NOT_FOUND":
        return error("NOT_FOUND", f'Flashcard deck "{deck_id}" was not found.', status=404)
    if err_reason == "CARD_NOT_FOUND":
        return error("NOT_FOUND", f'Card "{card_id}" was not found in deck.', status=404)
    return success(result, status=200)
