# StudyAI

AI-powered personalised learning platform.

**Stack:** React (Vite) · Flask · Firebase Firestore · Groq

---

## Project structure

```
StudyAI/
├── backend/
│   ├── app.py              # Flask entry point (CORS, /api/health)
│   ├── requirements.txt
│   ├── .env.example
│   └── tests/
│       └── test_health.py
├── frontend/
│   ├── index.html
│   ├── vite.config.js      # /api proxy → Flask :5000
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── main.jsx
│       ├── App.jsx         # Integration shell – add feature components here
│       └── tests/
│           └── App.test.jsx
├── .gitignore
├── .env.example
└── README.md
```

---

## Quick start

### Backend

```bash
cd backend
python -m venv .venv
# Windows:  .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # fill in secrets
python app.py
```

Runs on **http://localhost:5000**. Test: `GET /api/health` → `{"status":"ok"}`.

### Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Runs on **http://localhost:5173**. The Vite proxy forwards `/api/*` to Flask.

---

## Running tests

```bash
# Backend (from repo root)
cd backend && pip install -r requirements.txt
pytest tests/

# Frontend (from repo root)
cd frontend && npm install
npm test
```

---

## Adding features (for teammates)

1. **Backend:** Create a Blueprint in `backend/features/<name>.py`, register it in `app.py`.
2. **Frontend:** Create a component in `frontend/src/features/<name>/`, import it in `App.jsx`.
3. Keep secrets in `.env` (never commit).
4. Run both test suites before opening a PR.

---

## Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `GROQ_API_KEY` | `backend/.env` | Groq LLM API |
| `FIREBASE_PROJECT_ID` | `backend/.env` | Firestore project |
| `GOOGLE_APPLICATION_CREDENTIALS` | `backend/.env` | Path to service-account JSON |
| `ALLOWED_ORIGINS` | `backend/.env` | Comma-separated allowed CORS origins |
| `VITE_API_BASE_URL` | `frontend/.env` | Backend base URL (build-time) |

> **Never commit `.env` files or service-account JSON files.**
