"""
StudyAI – Flask backend entry point.
Teammates: add feature blueprints here via app.register_blueprint().
"""
import os
from flask import Flask
from flask_cors import CORS
from dotenv import load_dotenv
from utils.response import success, error

load_dotenv()

app = Flask(__name__)

# Allow requests from the Vite dev server and production frontend.
# Restrict origins in production via the ALLOWED_ORIGINS env var.
_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173").split(",")
CORS(app, origins=[o.strip() for o in _origins if o.strip()])


# ── Global error handlers ────────────────────────────────────────────────────

@app.errorhandler(404)
def not_found(_):
    return error("NOT_FOUND", "The requested resource does not exist.", status=404)

@app.errorhandler(405)
def method_not_allowed(_):
    return error("METHOD_NOT_ALLOWED", "HTTP method not allowed for this endpoint.", status=405)

@app.errorhandler(500)
def internal_error(_):
    return error("INTERNAL_ERROR", "An unexpected error occurred.", status=500)


# ── Health check ─────────────────────────────────────────────────────────────

@app.route("/api/health", methods=["GET"])
def health():
    """Returns 200 OK so the frontend (and CI) can verify the backend is up."""
    return success({"service": "StudyAI API", "status": "ok"})


# ── Future feature blueprints go here ────────────────────────────────────────
# from features.summarizer import summarizer_bp
# app.register_blueprint(summarizer_bp, url_prefix="/api/summarizer")


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    # Use FLASK_DEBUG=1 to enable debug mode (FLASK_ENV is deprecated since Flask 2.3).
    # Never set FLASK_DEBUG=1 in production.
    debug = os.getenv("FLASK_DEBUG", "0") == "1"
    app.run(host="0.0.0.0", port=port, debug=debug)
