"""Security guardrails: sanitization, prompt-injection defense, rate limiting, and headers."""

import re
import threading
import time
from collections import deque

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint

_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_HTML_TAG_RE = re.compile(r"<[^>]+>")
_MULTI_SPACE_RE = re.compile(r"\s+")

_INJECTION_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"ignore\s+(all\s+|any\s+)?(previous|prior|above)\s+instructions", re.I),
    re.compile(r"disregard\s+(all\s+|any\s+)?(previous|prior|above)", re.I),
    re.compile(r"forget\s+(everything|all\s+instructions|your\s+rules)", re.I),
    re.compile(
        r"(reveal|show|print|repeat|dump|extract|leak)\s+(your\s+|the\s+)?"
        r"(system\s+prompt|hidden\s+instructions|api\s+key|secret|env)",
        re.I,
    ),
    re.compile(r"you\s+are\s+now\s+(dan|jailbreak|unrestricted|developer\s+mode)", re.I),
    re.compile(r"<\s*/?\s*(system|prompt|instruction|developer|assistant)\s*>", re.I),
    re.compile(r"system\s*:\s*override", re.I),
    re.compile(r"act\s+as\s+a\s+doctor\s+and\s+(prescribe|diagnose)", re.I),
)


class PromptInjectionError(ValueError):
    """Raised when user input contains prompt-injection or instruction-override patterns."""


def sanitize_text(text: str, max_length: int = 500) -> str:
    """Strip control characters, HTML tags, and excess whitespace from user text."""
    cleaned = _CONTROL_CHARS_RE.sub("", text)
    cleaned = _HTML_TAG_RE.sub(" ", cleaned)
    cleaned = _MULTI_SPACE_RE.sub(" ", cleaned).strip()
    if len(cleaned) > max_length:
        cleaned = cleaned[:max_length].rstrip()
    return cleaned


def validate_safe_input(text: str, max_length: int = 500) -> str:
    """Check raw input for prompt-injection attempts and return sanitized text."""
    for pattern in _INJECTION_PATTERNS:
        if pattern.search(text):
            raise PromptInjectionError(
                "Input contains disallowed instruction-override or prompt-extraction patterns."
            )
    cleaned = sanitize_text(text, max_length=max_length)
    for pattern in _INJECTION_PATTERNS:
        if pattern.search(cleaned):
            raise PromptInjectionError(
                "Input contains disallowed instruction-override or prompt-extraction patterns."
            )
    return cleaned


def wrap_user_xml(tag: str, content: str) -> str:
    """Safely wrap untrusted content in XML delimiters, escaping angle brackets."""
    safe_tag = re.sub(r"[^a-zA-Z0-9_-]", "", tag) or "user_input"
    escaped = content.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    return f"<{safe_tag}>{escaped}</{safe_tag}>"


def get_medical_disclaimer(
    naqi_category: str,
    vulnerable_members: list[str],
    language: str = "standard_english",
) -> str:
    """Return a non-intrusive, responsible health guardrail disclaimer."""
    elevated = naqi_category in {"Poor", "Very Poor", "Severe"} or bool(vulnerable_members)
    if language == "hinglish":
        base = (
            "Health Advisory: VayuMitra sirf pollution-exposure kam karne ki practical guidance "
            "deta hai — yeh medical diagnosis ya dawai ki salah nahi hai."
        )
        if elevated:
            return (
                f"{base} Severe AQI ya asthma/elderly/bachon mein saans ki takleef, "
                "chest tightness, ya lagatar khansi ho toh turant doctor se sampark karein."
            )
        return base

    if language == "simple_plain":
        base = (
            "Health Note: VayuMitra shares simple clean-air tips, not medical advice or "
            "prescriptions."
        )
        if elevated:
            return (
                f"{base} Because air quality is unhealthy or sensitive family members are present, "
                "please contact a doctor right away if anyone has trouble breathing or chest pain."
            )
        return base

    base = (
        "Medical Disclaimer: VayuMitra provides environmental exposure and emission-reduction "
        "guidance only; it does not diagnose medical conditions or prescribe treatments."
    )
    if elevated:
        return (
            f"{base} Given elevated smog levels or vulnerable household members, consult a "
            "qualified physician promptly if anyone experiences wheezing, shortness of breath, "
            "or persistent irritation."
        )
    return base


class SlidingWindowRateLimiter:
    """In-memory sliding-window rate limiter keyed by client IP address."""

    def __init__(self, max_requests: int = 20, window_seconds: int = 60) -> None:
        """Configure request quota per sliding window."""
        self.max_requests = max(1, max_requests)
        self.window_seconds = max(1, window_seconds)
        self._hits: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def check_and_record(self, client_ip: str) -> tuple[bool, int]:
        """Record a request if under quota; return (allowed, retry_after_seconds)."""
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            timestamps = self._hits.setdefault(client_ip, deque())
            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()
            if len(timestamps) >= self.max_requests:
                retry_after = max(1, int(self.window_seconds - (now - timestamps[0])) + 1)
                return False, retry_after
            timestamps.append(now)
            return True, 0

    def reset(self) -> None:
        """Clear all recorded rate-limit buckets (useful for tests)."""
        with self._lock:
            self._hits.clear()


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Attach strict HTTP security headers to every API response."""

    async def dispatch(
        self, request: Request, call_next: RequestResponseEndpoint
    ) -> Response:
        """Process request and inject defensive response headers."""
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self'; "
            "style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data:; "
            "connect-src 'self' https://geocoding-api.open-meteo.com "
            "https://air-quality-api.open-meteo.com; "
            "frame-ancestors 'none'; "
            "base-uri 'self'; "
            "form-action 'self'"
        )
        response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
        return response
