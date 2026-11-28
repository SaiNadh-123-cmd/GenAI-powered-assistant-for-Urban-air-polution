"""Real-time Open-Meteo fetching, caching, and offline fallback orchestration."""

import asyncio
import logging
from datetime import datetime

import httpx

from app.core.cache import aqi_cache
from app.core.config import get_settings
from app.models.schemas import (
    AirQualityResponse,
    CitySearchResult,
    HourlyAQIReading,
    PollutantSnapshot,
)
from app.services.naqi_calculator import (
    build_simulated_hourly,
    calculate_indian_naqi,
    classify_naqi,
    detect_safe_window_and_inversion,
    pm25_for_target_naqi,
)

__all__ = [
    "calculate_indian_naqi",
    "classify_naqi",
    "detect_safe_window_and_inversion",
    "get_air_quality",
    "pm25_for_target_naqi",
    "search_cities",
]

logger = logging.getLogger(__name__)

_FALLBACK_CITIES: tuple[CitySearchResult, ...] = (
    CitySearchResult(
        name="New Delhi",
        admin1="Delhi",
        country="India",
        latitude=28.6139,
        longitude=77.2090,
        timezone="Asia/Kolkata",
    ),
    CitySearchResult(
        name="Gurugram",
        admin1="Haryana",
        country="India",
        latitude=28.4595,
        longitude=77.0266,
        timezone="Asia/Kolkata",
    ),
    CitySearchResult(
        name="Noida",
        admin1="Uttar Pradesh",
        country="India",
        latitude=28.5355,
        longitude=77.3910,
        timezone="Asia/Kolkata",
    ),
    CitySearchResult(
        name="Mumbai",
        admin1="Maharashtra",
        country="India",
        latitude=19.0760,
        longitude=72.8777,
        timezone="Asia/Kolkata",
    ),
    CitySearchResult(
        name="Bengaluru",
        admin1="Karnataka",
        country="India",
        latitude=12.9716,
        longitude=77.5946,
        timezone="Asia/Kolkata",
    ),
    CitySearchResult(
        name="Kolkata",
        admin1="West Bengal",
        country="India",
        latitude=22.5726,
        longitude=88.3639,
        timezone="Asia/Kolkata",
    ),
    CitySearchResult(
        name="Lucknow",
        admin1="Uttar Pradesh",
        country="India",
        latitude=26.8467,
        longitude=80.9462,
        timezone="Asia/Kolkata",
    ),
    CitySearchResult(
        name="Patna",
        admin1="Bihar",
        country="India",
        latitude=25.5941,
        longitude=85.1376,
        timezone="Asia/Kolkata",
    ),
)


async def _fetch_json_with_retry(
    client: httpx.AsyncClient,
    url: str,
    params: dict[str, object],
    retries: int = 2,
) -> dict[str, object]:
    """Perform an async GET request with timeout and bounded retries."""
    last_exc: Exception | None = None
    for attempt in range(retries):
        try:
            response = await client.get(url, params=params)
            response.raise_for_status()
            payload = response.json()
            if isinstance(payload, dict):
                return payload
            raise ValueError("Unexpected JSON shape from upstream API.")
        except (httpx.HTTPError, ValueError) as exc:
            last_exc = exc
            if attempt < retries - 1:
                await asyncio.sleep(0.25 * (attempt + 1))
    assert last_exc is not None
    raise last_exc


async def search_cities(query: str) -> list[CitySearchResult]:
    """Search cities via Open-Meteo Geocoding API with safe local fallback."""
    cleaned = query.strip()
    if len(cleaned) < 2:
        return []

    settings = get_settings()
    params: dict[str, object] = {
        "name": cleaned,
        "count": 6,
        "language": "en",
        "format": "json",
    }

    try:
        async with httpx.AsyncClient(timeout=settings.http_timeout_seconds) as client:
            payload = await _fetch_json_with_retry(
                client, settings.open_meteo_geocoding_url, params
            )
        raw_results = payload.get("results")
        if not isinstance(raw_results, list):
            return []
        return [
            CitySearchResult(
                name=str(item.get("name", "")),
                admin1=str(item["admin1"]) if item.get("admin1") else None,
                country=str(item.get("country", "")),
                latitude=float(item["latitude"]),
                longitude=float(item["longitude"]),
                timezone=str(item.get("timezone", "Asia/Kolkata")),
            )
            for item in raw_results
            if item.get("name") and item.get("latitude") is not None
        ]
    except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
        logger.warning("Geocoding upstream failed; using city fallback: %s", exc)
        lower_q = cleaned.lower()
        return [
            city
            for city in _FALLBACK_CITIES
            if lower_q in city.name.lower()
            or (city.admin1 and lower_q in city.admin1.lower())
        ]


def _build_air_quality_response(
    location_name: str,
    latitude: float,
    longitude: float,
    timezone: str,
    is_simulated: bool,
    readings: list[HourlyAQIReading],
    override_naqi: int | None = None,
) -> AirQualityResponse:
    """Assemble standardized AirQualityResponse from hourly telemetry."""
    current = readings[0]
    computed_naqi, computed_cat, dominant = calculate_indian_naqi(
        current.pm2_5,
        current.pm10,
        current.nitrogen_dioxide,
        current.ozone,
        current.carbon_monoxide_ug,
    )
    final_naqi = override_naqi if override_naqi is not None else computed_naqi
    final_cat = classify_naqi(final_naqi) if override_naqi is not None else computed_cat
    safe_window, inversion_peak = detect_safe_window_and_inversion(readings)

    return AirQualityResponse(
        location_name=location_name,
        latitude=latitude,
        longitude=longitude,
        timezone=timezone,
        is_simulated=is_simulated,
        current_naqi=final_naqi,
        current_category=final_cat,
        dominant_pollutant=dominant,
        us_aqi=current.us_aqi,
        current_pollutants=PollutantSnapshot(
            pm2_5=current.pm2_5,
            pm10=current.pm10,
            nitrogen_dioxide=current.nitrogen_dioxide,
            ozone=current.ozone,
            carbon_monoxide_ug=current.carbon_monoxide_ug,
        ),
        safe_window=safe_window,
        inversion_peak=inversion_peak,
        hourly_forecast=readings,
        cached=False,
    )


async def get_air_quality(
    location_name: str,
    latitude: float,
    longitude: float,
    simulated_naqi: int | None = None,
) -> AirQualityResponse:
    """Fetch live Open-Meteo hourly air quality (or apply simulation) with 15m caching."""
    settings = get_settings()
    cache_key = f"aqi:{round(latitude, 2)}:{round(longitude, 2)}:{simulated_naqi}"
    cached_value = aqi_cache.get(cache_key)
    if isinstance(cached_value, AirQualityResponse):
        return cached_value.model_copy(update={"location_name": location_name, "cached": True})

    if simulated_naqi is not None:
        result = _build_air_quality_response(
            location_name=location_name,
            latitude=latitude,
            longitude=longitude,
            timezone="Asia/Kolkata",
            is_simulated=True,
            readings=build_simulated_hourly(simulated_naqi),
            override_naqi=simulated_naqi,
        )
        aqi_cache.set(cache_key, result, ttl_seconds=settings.aqi_cache_ttl_seconds)
        return result

    params: dict[str, object] = {
        "latitude": latitude,
        "longitude": longitude,
        "hourly": "pm2_5,pm10,nitrogen_dioxide,ozone,carbon_monoxide,us_aqi",
        "forecast_days": 2,
        "timezone": "auto",
    }

    try:
        async with httpx.AsyncClient(timeout=settings.http_timeout_seconds) as client:
            payload = await _fetch_json_with_retry(client, settings.open_meteo_aqi_url, params)
        result = _parse_open_meteo_aqi(location_name, latitude, longitude, payload)
    except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
        logger.warning("Open-Meteo AQI fetch failed; serving simulated fallback: %s", exc)
        result = _build_air_quality_response(
            location_name=location_name,
            latitude=latitude,
            longitude=longitude,
            timezone="Asia/Kolkata",
            is_simulated=True,
            readings=build_simulated_hourly(185),
        )

    aqi_cache.set(cache_key, result, ttl_seconds=settings.aqi_cache_ttl_seconds)
    return result


def _parse_open_meteo_aqi(
    location_name: str,
    latitude: float,
    longitude: float,
    payload: dict[str, object],
) -> AirQualityResponse:
    """Parse Open-Meteo hourly JSON arrays into deterministic Indian NAQI forecast."""
    hourly_raw = payload.get("hourly")
    if not isinstance(hourly_raw, dict):
        raise ValueError("Missing hourly block in Open-Meteo response.")

    times = hourly_raw.get("time") or []
    if not isinstance(times, list) or not times:
        raise ValueError("Empty hourly timestamps in Open-Meteo response.")

    pm25_list = hourly_raw.get("pm2_5") or []
    pm10_list = hourly_raw.get("pm10") or []
    no2_list = hourly_raw.get("nitrogen_dioxide") or []
    o3_list = hourly_raw.get("ozone") or []
    co_list = hourly_raw.get("carbon_monoxide") or []
    us_aqi_list = hourly_raw.get("us_aqi") or []

    start_idx = _find_current_hour_index(times)
    readings: list[HourlyAQIReading] = []
    for idx in range(start_idx, min(len(times), start_idx + 24)):
        pm25 = _safe_float(pm25_list, idx)
        pm10 = _safe_float(pm10_list, idx)
        no2 = _safe_float(no2_list, idx)
        o3 = _safe_float(o3_list, idx)
        co_ug = _safe_float(co_list, idx)
        naqi, category, _ = calculate_indian_naqi(pm25, pm10, no2, o3, co_ug)
        readings.append(
            HourlyAQIReading(
                time=str(times[idx]),
                pm2_5=round(pm25, 1),
                pm10=round(pm10, 1),
                nitrogen_dioxide=round(no2, 1),
                ozone=round(o3, 1),
                carbon_monoxide_ug=round(co_ug, 1),
                us_aqi=max(0, round(_safe_float(us_aqi_list, idx))),
                naqi=naqi,
                naqi_category=category,
            )
        )

    if not readings:
        raise ValueError("No valid hourly readings parsed.")

    return _build_air_quality_response(
        location_name=location_name,
        latitude=latitude,
        longitude=longitude,
        timezone=str(payload.get("timezone", "Asia/Kolkata")),
        is_simulated=False,
        readings=readings,
    )


def _find_current_hour_index(times: list[object]) -> int:
    """Locate the first timestamp >= current local hour, or 0 if unavailable."""
    now_prefix = datetime.now().strftime("%Y-%m-%dT%H")
    for idx, ts in enumerate(times):
        if str(ts) >= now_prefix:
            return idx
    return 0


def _safe_float(values: object, idx: int) -> float:
    """Safely extract a non-negative float from an Open-Meteo hourly array."""
    if not isinstance(values, list) or idx >= len(values) or values[idx] is None:
        return 0.0
    try:
        return max(0.0, float(values[idx]))
    except (TypeError, ValueError):
        return 0.0
