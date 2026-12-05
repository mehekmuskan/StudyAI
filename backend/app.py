"""
StudyAI – Flask backend entry point.
Registers shared error handlers, CORS, /api/health, and modular feature blueprints.
"""
import os
from pathlib import Path
from flask import Flask
from flask_cors import CORS
from dotenv import load_dotenv

from features.analytics.routes import analytics_bp
from features.auth.routes import auth_bp
from features.flashcards.routes import flashcards_bp
from features.materials.routes import materials_bp
from features.quiz.routes import quiz_bp
from features.schedule.routes import schedule_bp
from features.summarizer.routes import summarizer_bp
from services.firestore_client import get_storage_mode
from utils.response import error, success


def create_app() -> Flask:
    load_dotenv(Path(__file__).resolve().parent / ".env")

    flask_app = Flask(__name__)
    flask_app.config["MAX_CONTENT_LENGTH"] = 6 * 1024 * 1024  # 6 MB multipart ceiling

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

    @flask_app.errorhandler(413)
    def payload_too_large(_):
        return error(
            "PAYLOAD_TOO_LARGE",
            "Uploaded payload exceeds the maximum allowed size.",
            status=413,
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

    flask_app.register_blueprint(auth_bp, url_prefix="/api/auth")
    flask_app.register_blueprint(materials_bp, url_prefix="/api/materials")
    flask_app.register_blueprint(summarizer_bp, url_prefix="/api/summarizer")
    flask_app.register_blueprint(flashcards_bp, url_prefix="/api/flashcards")
    flask_app.register_blueprint(quiz_bp, url_prefix="/api/quiz")
    flask_app.register_blueprint(schedule_bp, url_prefix="/api/schedule")
    flask_app.register_blueprint(analytics_bp, url_prefix="/api/analytics")

    return flask_app


app = create_app()


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    debug = os.getenv("FLASK_DEBUG", "0") == "1"
    app.run(host="0.0.0.0", port=port, debug=debug)
