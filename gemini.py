"""Small Gemini REST client using only the standard library. The key never leaves the server."""
import base64
import json
import os
import urllib.error
import urllib.request


class GeminiError(Exception):
    pass


def _env(name, default=""):
    return os.environ.get(name, "").strip() or default


def available():
    return bool(_env("GEMINI_API_KEY"))


def _post(model, body, timeout=40):
    base = _env("GEMINI_BASE_URL", "https://generativelanguage.googleapis.com/v1beta")
    request = urllib.request.Request(
        f"{base}/models/{model}:generateContent",
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json", "x-goog-api-key": _env("GEMINI_API_KEY")},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        try:
            message = json.load(error).get("error", {}).get("message", "")
        except (ValueError, AttributeError):
            message = ""
        raise GeminiError(f"Gemini returned {error.code}. {message}".strip()) from None
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as error:
        raise GeminiError(f"Could not reach Gemini ({type(error).__name__}).") from None


def _parts(data):
    try:
        return data["candidates"][0]["content"]["parts"]
    except (KeyError, IndexError, TypeError):
        raise GeminiError("Gemini sent back an empty answer.") from None


def audio_part(raw, mime):
    mime = mime.split(";")[0].strip().lower()
    if mime == "audio/mp4":
        mime = "audio/m4a"
    return {"inlineData": {"mimeType": mime, "data": base64.b64encode(raw).decode("ascii")}}


def ask_json(system, contents, schema):
    """Ask for an answer that follows a JSON schema."""
    data = _post(_env("GEMINI_MODEL", "gemini-flash-latest"), {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": contents,
        "generationConfig": {"responseFormat": {"text": {"mimeType": "APPLICATION_JSON", "schema": schema}}},
    })
    text = "".join(p.get("text", "") for p in _parts(data) if not p.get("thought"))
    try:
        result = json.loads(text)
    except ValueError:
        raise GeminiError("Gemini's answer was not valid JSON.") from None
    if not isinstance(result, dict):
        raise GeminiError("Gemini's answer had the wrong shape.")
    return result


def speak(text):
    """Return WAV bytes. Dogri is not on Gemini's published voice list, so callers must label this voice."""
    data = _post(_env("GEMINI_TTS_MODEL", "gemini-3.8-flash-tts"), {
        "contents": [{"role": "user", "parts": [{
            "text": text,
            "speech_metadata": {"style": "a warm, elderly grandmother speaking slowly to a small child"},
        }]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {"voiceConfig": {"voice": _env("GEMINI_VOICE", "Gacrux")}},
        },
    })
    for part in _parts(data):
        if "inlineData" in part:
            return base64.b64decode(part["inlineData"]["data"])
    raise GeminiError("Gemini sent no audio.")
