"""
Flask Blueprint for StudyAI Quiz Generation and Automated Assessment.
Registered at /api/quiz in backend/app.py.
"""
from flask import Blueprint, request

from features.quiz.service import (
    VALID_QUESTION_TYPES,
    evaluate_quiz,
    generate_quiz,
    get_public_quiz,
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

quiz_bp = Blueprint("quiz", __name__)

MIN_MATERIAL_CHARS = 30
MAX_MATERIAL_CHARS = 30_000
MIN_QUESTIONS = 1
MAX_QUESTIONS = 20


def _normalize_answers(raw_answers) -> tuple[dict[str, str] | None, tuple | None]:
    answer_map: dict[str, str] = {}

    if isinstance(raw_answers, list):
        if len(raw_answers) == 0:
            return None, error("VALIDATION_ERROR", "answers array must not be empty.", status=422)
        for idx, entry in enumerate(raw_answers):
            if not isinstance(entry, dict):
                return None, error(
                    "VALIDATION_ERROR",
                    f"answers[{idx}] must be an object with question_id and answer.",
                    status=422,
                )
            qid = entry.get("question_id")
            ans = entry.get("answer", "")
            if not isinstance(qid, str) or not qid.strip():
                return None, error(
                    "VALIDATION_ERROR",
                    f"answers[{idx}].question_id must be a non-empty string.",
                    status=422,
                )
            if ans is not None and not isinstance(ans, str):
                return None, error(
                    "VALIDATION_ERROR",
                    f"answers[{idx}].answer must be a string.",
                    status=422,
                )
            answer_map[qid.strip()] = ans if isinstance(ans, str) else ""
        return answer_map, None

    if isinstance(raw_answers, dict):
        if len(raw_answers) == 0:
            return None, error("VALIDATION_ERROR", "answers object must not be empty.", status=422)
        for qid, ans in raw_answers.items():
            if ans is not None and not isinstance(ans, str):
                return None, error(
                    "VALIDATION_ERROR",
                    f'Answer for question "{qid}" must be a string.',
                    status=422,
                )
            answer_map[str(qid).strip()] = ans if isinstance(ans, str) else ""
        return answer_map, None

    return None, error(
        "VALIDATION_ERROR",
        "answers must be an array of { question_id, answer } objects or a question-to-answer map.",
        status=422,
    )


@quiz_bp.route("/generate", methods=["POST"])
def generate_quiz_route():
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err

    body, err = require_fields(request, ["material_text", "question_type", "num_questions"])
    if err:
        return err

    material_text, err = validate_string_length(
        body["material_text"], "material_text", MIN_MATERIAL_CHARS, MAX_MATERIAL_CHARS
    )
    if err:
        return err

    question_type, err = validate_enum(body["question_type"], "question_type", VALID_QUESTION_TYPES)
    if err:
        return err

    num_questions, err = validate_int_range(
        body["num_questions"], "num_questions", MIN_QUESTIONS, MAX_QUESTIONS
    )
    if err:
        return err

    try:
        result = generate_quiz(material_text, question_type, num_questions, user_id=user_id)
        return success(result, status=201)
    except GroqServiceError as exc:
        return error(exc.code, exc.message, status=exc.status)
    except Exception:
        return error("INTERNAL_ERROR", "Failed to generate quiz.", status=500)


@quiz_bp.route("/evaluate", methods=["POST"])
def evaluate_quiz_route():
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err

    body, err = require_fields(request, ["quiz_id", "answers"])
    if err:
        return err

    quiz_id, err = validate_string_length(body["quiz_id"], "quiz_id", min_len=1, max_len=200)
    if err:
        return err

    answer_map, err = _normalize_answers(body["answers"])
    if err:
        return err

    try:
        result = evaluate_quiz(quiz_id, answer_map, user_id=user_id)
        if result is None:
            return error("NOT_FOUND", f'Quiz "{quiz_id}" was not found.', status=404)
        return success(result, status=200)
    except GroqServiceError as exc:
        return error(exc.code, exc.message, status=exc.status)
    except Exception:
        return error("INTERNAL_ERROR", "Failed to evaluate quiz answers.", status=500)


@quiz_bp.route("/<quiz_id>", methods=["GET"])
def get_quiz_route(quiz_id: str):
    user_id, auth_err = resolve_request_user(request)
    if auth_err:
        return auth_err

    quiz = get_public_quiz(quiz_id, user_id=user_id)
    if quiz is None:
        return error("NOT_FOUND", f'Quiz "{quiz_id}" was not found.', status=404)
    return success(quiz, status=200)
