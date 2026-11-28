"""FastAPI routes for VayuMitra air quality, planning, impact simulation, and Q&A."""

import asyncio

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.security import (
    PromptInjectionError,
    SlidingWindowRateLimiter,
    validate_safe_input,
)
from app.models.schemas import (
    ActionPlanRequest,
    ActionPlanResponse,
    AirQualityResponse,
    ChatRequest,
    ChatResponse,
    CitySearchResult,
    ImpactActionCatalogItem,
    ImpactRequest,
    ImpactResponse,
)
from app.services.aqi_service import get_air_quality, search_cities
from app.services.genai_service import generate_action_plan, generate_chat_reply
from app.services.impact_calculator import calculate_direct_impact, get_impact_catalog

router = APIRouter(prefix="/api/v1", tags=["vayumitra"])

# Shared sliding-window limiter for AI endpoints
ai_rate_limiter = SlidingWindowRateLimiter(
    max_requests=get_settings().ai_rate_limit_per_minute,
    window_seconds=60,
)


def _client_ip(request: Request) -> str:
    """Extract client IP safely for rate limiting."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def enforce_ai_rate_limit(request: Request) -> None:
    """Enforce sliding-window rate limits on GenAI endpoints with HTTP 429 + Retry-After."""
    allowed, retry_after = ai_rate_limiter.check_and_record(_client_ip(request))
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many AI requests. Please wait before retrying.",
            headers={"Retry-After": str(retry_after)},
        )


@router.get("/locations/search", response_model=list[CitySearchResult])
async def search_locations(
    q: str = Query(..., min_length=2, max_length=80, description="City or locality name"),
) -> list[CitySearchResult]:
    """Search global/Indian cities via Open-Meteo Geocoding API."""
    try:
        safe_q = validate_safe_input(q, max_length=80)
    except PromptInjectionError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return await search_cities(safe_q)


@router.get("/air-quality", response_model=AirQualityResponse)
async def fetch_air_quality(
    location_name: str = Query(default="New Delhi", min_length=1, max_length=120),
    latitude: float = Query(default=28.6139, ge=-90.0, le=90.0),
    longitude: float = Query(default=77.2090, ge=-180.0, le=180.0),
    simulated_naqi: int | None = Query(default=None, ge=0, le=999),
) -> AirQualityResponse:
    """Return live or simulated Indian CPCB NAQI telemetry and safe 2-hour window."""
    try:
        safe_name = validate_safe_input(location_name, max_length=120)
    except PromptInjectionError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return await get_air_quality(safe_name, latitude, longitude, simulated_naqi)


@router.get("/air-quality/resolve", response_model=AirQualityResponse)
async def resolve_city_and_air_quality(
    q: str = Query(..., min_length=2, max_length=80),
    simulated_naqi: int | None = Query(default=None, ge=0, le=999),
) -> AirQualityResponse:
    """Resolve a city query via geocoding and fetch AQI concurrently where applicable."""
    try:
        safe_q = validate_safe_input(q, max_length=80)
    except PromptInjectionError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    matches = await search_cities(safe_q)
    if not matches:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No matching city found for '{safe_q}'.",
        )
    primary = matches[0]
    label = f"{primary.name}, {primary.admin1}" if primary.admin1 else primary.name
    # Concurrently fetch primary city AQI (and secondary regional check if available)
    if len(matches) > 1:
        primary_aq, _ = await asyncio.gather(
            get_air_quality(label, primary.latitude, primary.longitude, simulated_naqi),
            get_air_quality(
                matches[1].name, matches[1].latitude, matches[1].longitude, simulated_naqi
            ),
        )
        return primary_aq
    return await get_air_quality(label, primary.latitude, primary.longitude, simulated_naqi)


@router.post(
    "/plan",
    response_model=ActionPlanResponse,
    dependencies=[Depends(enforce_ai_rate_limit)],
)
async def create_action_plan(payload: ActionPlanRequest) -> ActionPlanResponse:
    """Generate a structured, personalized clean-air action plan."""
    air_quality = await get_air_quality(
        payload.location_name,
        payload.latitude,
        payload.longitude,
        payload.simulated_naqi,
    )
    return await generate_action_plan(payload.profile, air_quality)


@router.get("/impact/catalog", response_model=list[ImpactActionCatalogItem])
async def list_impact_catalog() -> list[ImpactActionCatalogItem]:
    """List all verifiable interventions supported by the Direct-Impact Simulator."""
    return get_impact_catalog()


@router.post("/impact", response_model=ImpactResponse)
async def simulate_impact(payload: ImpactRequest) -> ImpactResponse:
    """Deterministically compute CO2, PM2.5, cigarette-equivalent, and INR savings."""
    return calculate_direct_impact(payload)


@router.post(
    "/chat",
    response_model=ChatResponse,
    dependencies=[Depends(enforce_ai_rate_limit)],
)
async def ask_smog_assistant(payload: ChatRequest) -> ChatResponse:
    """Answer grounded multi-turn smog and clean-air questions."""
    air_quality = await get_air_quality(
        payload.location_name,
        payload.latitude,
        payload.longitude,
        payload.simulated_naqi,
    )
    return await generate_chat_reply(
        question=payload.question,
        history=payload.history,
        profile=payload.profile,
        air_quality=air_quality,
    )


def rate_limit_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
    """Ensure HTTPException preserves Retry-After and uses safe JSON error envelope."""
    if isinstance(exc, HTTPException):
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error": "request_rejected",
                "detail": str(exc.detail),
                "code": f"HTTP_{exc.status_code}",
            },
            headers=exc.headers,
        )
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "error": "internal_error",
            "detail": "An unexpected server error occurred.",
            "code": "INTERNAL_SERVER_ERROR",
        },
    )
