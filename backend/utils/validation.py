"""
Input validation helpers – use in POST/PUT endpoints to validate request JSON.
"""
from utils.response import error


def require_fields(req, fields: list[str]):
    """
    Parse JSON body and assert all listed fields are present and non-empty.
    Returns (data_dict, None) on success or (None, error_response) on failure.
    """
    if not req.is_json:
        return None, error("INVALID_CONTENT_TYPE", "Request must be JSON.", status=415)

    data = req.get_json(silent=True)
    if not isinstance(data, dict):
        return None, error("INVALID_JSON", "Request body is not valid JSON.", status=400)

    missing = [f for f in fields if data.get(f) in (None, "", [])]
    if missing:
        return None, error(
            "MISSING_FIELDS",
            f"Required field(s) missing or empty: {', '.join(missing)}.",
            status=422,
        )

    return data, None


def validate_string_length(
    value,
    field_name: str,
    min_len: int = 1,
    max_len: int = 30_000,
):
    """Validate that value is a string within [min_len, max_len] after trimming."""
    if not isinstance(value, str):
        return None, error("VALIDATION_ERROR", f"{field_name} must be a string.", status=422)
    trimmed = value.strip()
    if len(trimmed) < min_len:
        return None, error(
            "VALIDATION_ERROR",
            f"{field_name} must be a string of at least {min_len} characters.",
            status=422,
        )
    if len(trimmed) > max_len:
        return None, error(
            "VALIDATION_ERROR",
            f"{field_name} must not exceed {max_len} characters.",
            status=422,
        )
    return trimmed, None


def validate_int_range(value, field_name: str, min_val: int, max_val: int):
    """Validate that value is an integer (not bool) within [min_val, max_val]."""
    if isinstance(value, bool):
        return None, error(
            "VALIDATION_ERROR",
            f"{field_name} must be an integer between {min_val} and {max_val}.",
            status=422,
        )
    try:
        parsed = int(value) if isinstance(value, (int, str)) and str(value).strip() != "" else None
        if isinstance(value, float) and not value.is_integer():
            parsed = None
    except (ValueError, TypeError):
        parsed = None

    if parsed is None or parsed < min_val or parsed > max_val:
        return None, error(
            "VALIDATION_ERROR",
            f"{field_name} must be an integer between {min_val} and {max_val}.",
            status=422,
        )
    return parsed, None


def validate_enum(value, field_name: str, allowed: set[str] | tuple[str, ...]):
    """Validate that value is a string present in the allowed set."""
    if not isinstance(value, str) or value.strip() not in allowed:
        opts = ", ".join(sorted(allowed))
        return None, error(
            "VALIDATION_ERROR",
            f"{field_name} must be one of: {opts}.",
            status=422,
        )
    return value.strip(), None
