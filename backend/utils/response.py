"""
Shared response helpers – every API endpoint must use these.
"""
from flask import jsonify


def success(data: dict | list | None = None, status: int = 200):
    """Wrap data in the standard success envelope."""
    return jsonify({"success": True, "data": data}), status


def error(code: str, message: str, status: int = 400):
    """Wrap an error in the standard error envelope."""
    return jsonify({"success": False, "error": {"code": code, "message": message}}), status
