"""
Input validation helpers – use in POST/PUT endpoints to validate request JSON.

Usage:
    from utils.validation import require_fields

    @app.route("/api/something", methods=["POST"])
    def something():
        data, err = require_fields(request, ["title", "content"])
        if err:
            return err
        # data is the parsed JSON dict with guaranteed fields present
"""
from flask import request
from utils.response import error


def require_fields(req, fields: list[str]):
    """
    Parse JSON body and assert all listed fields are present and non-empty.
    Returns (data_dict, None) on success or (None, error_response) on failure.
    """
    if not req.is_json:
        return None, error("INVALID_CONTENT_TYPE", "Request must be JSON.", status=415)

    data = req.get_json(silent=True)
    if data is None:
        return None, error("INVALID_JSON", "Request body is not valid JSON.", status=400)

    missing = [f for f in fields if not data.get(f)]
    if missing:
        return None, error(
            "MISSING_FIELDS",
            f"Required field(s) missing or empty: {', '.join(missing)}.",
            status=422,
        )

    return data, None
