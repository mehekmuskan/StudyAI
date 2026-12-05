"""
StudyAI – Flask backend entry point.
Registers shared error handlers, CORS, /api/health, and modular feature blueprints.
"""
import os
from pathlib import Path
from flask import Flask
from flask_cors import CORS
from dotenv import load_dotenv

from features.quiz.routes import quiz_bp
from services.firestore_client import get_storage_mode
from utils.response import error, success


def create_app() -> Flask:
    load_dotenv(Path(__file__).resolve().parent / ".env")

    flask_app = Flask(__name__)

    raw_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:3000")
    origins = [o.strip() for o in raw_origins.split(",") if o.strip()]
    CORS(flask_app, origins=origins)

    # ── Global error handlers ─────────────────────────────────────────────────

    @flask_app.errorhandler(404)
    def not_found(_):
        return error("NOT_FOUND", "The requested resource does not exist.", status=404)

    @flask_app.errorhandler(405)
    def method_not_allowed(_):
        return error(
            "METHOD_NOT_ALLOWED", "HTTP method not allowed for this endpoint.", status=405
        )

    @flask_app.errorhandler(500)
    def internal_error(_):
        return error("INTERNAL_ERROR", "An unexpected error occurred.", status=500)

    # ── Health check ──────────────────────────────────────────────────────────

    @flask_app.route("/api/health", methods=["GET"])
    def health():
        """Returns 200 OK so the frontend (and CI) can verify the backend is up."""
        return success(
            {
                "service": "StudyAI API",
                "status": "ok",
                "storage": get_storage_mode(),
            }
        )

    # ── Feature blueprints ────────────────────────────────────────────────────

    flask_app.register_blueprint(quiz_bp, url_prefix="/api/quiz")

    return flask_app


app = create_app()


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    debug = os.getenv("FLASK_DEBUG", "0") == "1"
    app.run(host="0.0.0.0", port=port, debug=debug)
