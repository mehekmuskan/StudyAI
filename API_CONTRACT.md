# StudyAI – API Contract

> **Audience:** teammates adding backend features (Flask blueprints) or frontend components (React).  
> Follow this contract so every module integrates without special-casing.

---

## Base URL

| Environment | URL |
|---|---|
| Local development | `http://localhost:5000` |
| Via Vite proxy (dev) | `http://localhost:5173` (all `/api/*` calls are forwarded automatically) |
| Production | Set `VITE_API_BASE_URL` in `frontend/.env` |

All API paths begin with **`/api/`**.

---

## Standard response envelope

Every endpoint — success or error — returns JSON with the same outer shape.

### Success
```json
{
  "success": true,
  "data": { }
}
```
`data` may be an object, array, or `null`. HTTP status is `2xx`.

### Error
```json
{
  "success": false,
  "error": {
    "code": "SNAKE_CASE_CODE",
    "message": "Human-readable description."
  }
}
```
HTTP status is `4xx` or `5xx`.

---

## Error codes

| Code | HTTP | Meaning |
|---|---|---|
| `NOT_FOUND` | 404 | Route or resource does not exist |
| `METHOD_NOT_ALLOWED` | 405 | Wrong HTTP verb for this route |
| `INVALID_CONTENT_TYPE` | 415 | Request body is not `application/json` |
| `INVALID_JSON` | 400 | Body cannot be parsed as JSON |
| `MISSING_FIELDS` | 422 | Required field(s) absent or empty |
| `VALIDATION_ERROR` | 422 | Field value fails domain rule |
| `UNAUTHORIZED` | 401 | Missing or invalid auth token |
| `AI_GENERATION_FAILED` | 502 | Upstream Groq AI response failed or returned invalid output |
| `AI_SERVICE_UNAVAILABLE` | 503 | `GROQ_API_KEY` is not configured on the server |
| `INTERNAL_ERROR` | 500 | Unhandled server exception |

Add new codes here when you introduce them. Keep codes uppercase and underscore-separated.

---

## Existing endpoints

### `GET /api/health`
Liveness check. No auth required.

**Response `200`**
```json
{ "success": true, "data": { "service": "StudyAI API", "status": "ok", "storage": "firestore | local_json" } }
```

### `POST /api/quiz/generate`
Generate a practice quiz strictly from supplied study material using Groq AI. Does not expose `correct_answer` or `explanation` in the response.

**Request body**
```json
{
  "material_text": "Study notes text (min 30 chars)...",
  "question_type": "mcq | true_false | short_answer",
  "num_questions": 5
}
```

**Response `201`**
```json
{
  "success": true,
  "data": {
    "quiz_id": "uuid",
    "question_type": "mcq",
    "num_questions": 5,
    "questions": [
      {
        "id": "q1",
        "question": "...",
        "type": "mcq",
        "topic": "...",
        "options": ["...", "...", "...", "..."]
      }
    ]
  }
}
```

### `POST /api/quiz/evaluate`
Evaluate submitted answers for a generated `quiz_id`, returning total score, percentage, correct answers, explanations, topic-wise performance, and weak topics.

**Request body**
```json
{
  "quiz_id": "uuid",
  "answers": [
    { "question_id": "q1", "answer": "..." }
  ]
}
```

**Response `200`**
```json
{
  "success": true,
  "data": {
    "attempt_id": "uuid",
    "quiz_id": "uuid",
    "total_score": 4,
    "total_questions": 5,
    "percentage": 80,
    "results": [],
    "topic_performance": [],
    "weak_topics": []
  }
}
```

### `GET /api/quiz/<quiz_id>`
Retrieve a previously generated quiz without answer keys.

---

## Adding a new backend module

1. Create `backend/features/<name>/routes.py` with a Flask `Blueprint`.
2. Register it in `app.py`:
   ```python
   from features.<name>.routes import <name>_bp
   app.register_blueprint(<name>_bp, url_prefix="/api/<name>")
   ```
3. Use the shared helpers — **do not return raw `jsonify()` calls**:
   ```python
   from utils.response import success, error
   from utils.validation import require_fields

   @bp.route("/", methods=["POST"])
   def create():
       data, err = require_fields(request, ["field_a", "field_b"])
       if err:
           return err
       # ... business logic ...
       return success(result, status=201)
   ```
4. Add tests in `backend/tests/test_<name>.py`. Every new route needs at least:
   - Happy-path test (correct input → `2xx` + `success: true`)
   - Validation test (missing field → `422` + correct `code`)

---

## Adding a new frontend module

1. Create `frontend/src/features/<name>/` with your component(s).
2. Use the shared `api` helper (create `frontend/src/utils/api.js` when first needed):
   ```js
   // Suggested thin wrapper — add when first required
   export async function apiFetch(path, options = {}) {
     const res = await fetch(`/api${path}`, {
       headers: { 'Content-Type': 'application/json' },
       ...options,
     })
     const body = await res.json()
     if (!body.success) throw new Error(body.error?.message ?? 'API error')
     return body.data
   }
   ```
3. Handle both `data` (success) and thrown errors (failure) in every component.
4. Never hardcode `localhost:5000` — the Vite proxy handles routing in dev.

---

## Authentication (future)

When auth is added:
- Backend sends `401 UNAUTHORIZED` if the token is missing/invalid.
- Frontend checks for `401` globally and redirects to login.
- Token transport: `Authorization: Bearer <token>` header (not cookies).

---

## Rules

- ✅ Always use `success()` / `error()` from `utils/response.py`
- ✅ Always use `require_fields()` for POST/PUT body validation
- ✅ Every new endpoint has at least two tests
- ❌ Never return a raw HTTP 200 with an error inside (`{"status": "error"}`)
- ❌ Never expose stack traces, file paths, or env vars in responses
- ❌ Never commit `.env` files or service-account JSON
