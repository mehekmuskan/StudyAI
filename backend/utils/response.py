"""
Shared response helpers – every API endpoint must use these.

Usage:
    from utils.response import success, error

    # Success
    return success({"key": "value"})           # 200
    return success({"id": 1}, status=201)      # 201 Created

    # Error
    return error("VALIDATION_ERROR", "Name is required.", status=400)
    return error("NOT_FOUND", "Resource not found.", status=404)
"""
from flask import jsonify


def success(data: dict | list | None = None, status: int = 200):
    """Wrap data in the standard success envelope."""
    return jsonify({"success": True, "data": data}), status


def error(code: str, message: str, status: int = 400):
    """Wrap an error in the standard error envelope."""
    return jsonify({"success": False, "error": {"code": code, "message": message}}), status
