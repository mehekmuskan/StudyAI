"""
Shared Groq Chat Completions client for StudyAI backend services.
Reads GROQ_API_KEY and GROQ_MODEL strictly from environment variables.
"""
import json
import os
import re
import requests

GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b"
DEFAULT_TIMEOUT_SECONDS = 45


class GroqServiceError(Exception):
    """Structured error raised when Groq configuration or inference fails."""

    def __init__(self, code: str, message: str, status: int = 502):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status


def get_groq_api_key() -> str:
    key = (os.getenv("GROQ_API_KEY") or "").strip()
    if not key:
        raise GroqServiceError(
            "AI_SERVICE_UNAVAILABLE",
            "GROQ_API_KEY is not configured on the server.",
            status=503,
        )
    return key


def get_groq_model() -> str:
    model = (os.getenv("GROQ_MODEL") or "").strip()
    return model or DEFAULT_GROQ_MODEL


def _strip_code_fences(raw: str) -> str:
    cleaned = raw.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


def call_groq_json(
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.25,
    timeout: int = DEFAULT_TIMEOUT_SECONDS,
) -> dict:
    """
    Invoke Groq Chat Completions in JSON mode and parse the resulting JSON object.
    Retries once on transient HTTP 429/5xx or malformed JSON output.
    """
    api_key = get_groq_api_key()
    model = get_groq_model()

    last_error: GroqServiceError | None = None

    for attempt in range(2):
        try:
            response = requests.post(
                GROQ_API_URL,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": model,
                    "temperature": temperature,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                },
                timeout=timeout,
            )

            if not response.ok:
                if (response.status_code == 429 or response.status_code >= 500) and attempt == 0:
                    last_error = GroqServiceError(
                        "AI_GENERATION_FAILED",
                        f"Groq API transient error ({response.status_code}).",
                        status=502,
                    )
                    continue
                detail = response.text[:160].strip() if response.text else "Upstream error"
                raise GroqServiceError(
                    "AI_GENERATION_FAILED",
                    f"Groq API request failed ({response.status_code}): {detail}",
                    status=502,
                )

            payload = response.json()
            choices = payload.get("choices") or []
            raw_content = (
                choices[0].get("message", {}).get("content")
                if choices and isinstance(choices[0], dict)
                else None
            )
            if not isinstance(raw_content, str) or not raw_content.strip():
                raise GroqServiceError(
                    "AI_GENERATION_FAILED",
                    "Groq API returned an empty completion.",
                    status=502,
                )

            parsed = json.loads(_strip_code_fences(raw_content))
            if not isinstance(parsed, dict):
                raise GroqServiceError(
                    "AI_GENERATION_FAILED",
                    "Groq API returned non-object JSON.",
                    status=502,
                )
            return parsed

        except GroqServiceError as exc:
            last_error = exc
            if exc.status == 503:
                raise
            if attempt == 0:
                continue
        except (requests.RequestException, ValueError, TypeError) as exc:
            last_error = GroqServiceError(
                "AI_GENERATION_FAILED",
                f"Unable to obtain structured output from Groq AI: {type(exc).__name__}.",
                status=502,
            )
            if attempt == 0:
                continue

    raise last_error or GroqServiceError(
        "AI_GENERATION_FAILED",
        "Unable to parse structured output from Groq AI. Please try again.",
        status=502,
    )
