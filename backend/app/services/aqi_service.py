"""Real-time Open-Meteo fetching, deterministic Indian CPCB NAQI engine, and inversion detector."""

import asyncio
from datetime import datetime, timedelta

import httpx

from app.core.cache import aqi_cache
from app.core.config import get_settings
from app.models.schemas import (
    AirQualityResponse,
    CitySearchResult,
    HourlyAQIReading,
    InversionPeak,
    NAQICategory,
    PollutantSnapshot,
    SafeWindow,
)

# Indian CPCB National AQI Breakpoints: (B_lo, B_hi, I_lo, I_hi)
_PM25_BREAKPOINTS: tuple[tuple[float, float, int, int], ...] = (
    (0.0, 30.0, 0, 50),
    (30.0, 60.0, 51, 100),
    (60.0, 90.0, 101, 200),
    (90.0, 120.0, 201, 300),
    (120.0, 250.0, 301, 400),
    (250.0, 380.0, 401, 500),
)

_PM10_BREAKPOINTS: tuple[tuple[float, float, int, int], ...] = (
    (0.0, 50.0, 0, 50),
    (50.0, 100.0, 51, 100),
    (100.0, 250.0, 101, 200),
    (250.0, 350.0, 201, 300),
    (350.0, 430.0, 301, 400),
    (430.0, 510.0, 401, 500),
)

_NO2_BREAKPOINTS: tuple[tuple[float, float, int, int], ...] = (
    (0.0, 40.0, 0, 50),
    (40.0, 80.0, 51, 100),
    (80.0, 180.0, 101, 200),
    (180.0, 280.0, 201, 300),
    (280.0, 400.0, 301, 400),
    (400.0, 520.0, 401, 500),
)

_O3_BREAKPOINTS: tuple[tuple[float, float, int, int], ...] = (
    (0.0, 50.0, 0, 50),
    (50.0, 100.0, 51, 100),
    (100.0, 168.0, 101, 200),
    (168.0, 208.0, 201, 300),
    (208.0, 748.0, 301, 400),
    (748.0, 948.0, 401, 500),
)

# CO in mg/m3 (Open-Meteo provides ug/m3, so divide by 1000)
_CO_MG_BREAKPOINTS: tuple[tuple[float, float, int, int], ...] = (
    (0.0, 1.0, 0, 50),
    (1.0, 2.0, 51, 100),
    (2.0, 10.0, 101, 200),
    (10.0, 17.0, 201, 300),
    (17.0, 34.0, 301, 400),
    (34.0, 50.0, 401, 500),
)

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

# Typical winter urban diurnal multiplier profile (hour 0..23) for simulation fallback
_WINTER_DIURNAL_FACTORS: tuple[float, ...] = (
    1.18, 1.20, 1.22, 1.24, 1.26, 1.28,  # 00-05: nocturnal cooling & stagnation
    1.30, 1.26, 1.15, 1.02, 0.88, 0.78,  # 06-11: morning inversion peak -> breakup
    0.68, 0.62, 0.58, 0.60, 0.68, 0.82,  # 12-17: afternoon mixing window
    0.98, 1.10, 1.16, 1.20, 1.20, 1.18,  # 18-23: evening traffic + inversion return
)


def _compute_sub_index(
    concentration: float,
    breakpoints: tuple[tuple[float, float, int, int], ...],
) -> int:
    """Compute linear CPCB sub-index for a single pollutant concentration."""
    c = max(0.0, float(concentration))
    for b_lo, b_hi, i_lo, i_hi in breakpoints:
        if c <= b_hi:
            index = ((i_hi - i_lo) / (b_hi - b_lo)) * (c - b_lo) + i_lo
            return round(index)

    # Above standard 500 cap: extrapolate linearly using the Severe slope
    b_lo, b_hi, i_lo, i_hi = breakpoints[-1]
    slope = (i_hi - i_lo) / (b_hi - b_lo)
    return min(999, round(i_hi + slope * (c - b_hi)))


def classify_naqi(naqi: int) -> NAQICategory:
    """Map an integer Indian NAQI score to its official CPCB category."""
    if naqi <= 50:
        return NAQICategory.GOOD
    if naqi <= 100:
        return NAQICategory.SATISFACTORY
    if naqi <= 200:
        return NAQICategory.MODERATE
    if naqi <= 300:
        return NAQICategory.POOR
    if naqi <= 400:
        return NAQICategory.VERY_POOR
    return NAQICategory.SEVERE


def calculate_indian_naqi(
    pm2_5: float,
    pm10: float = 0.0,
    nitrogen_dioxide: float = 0.0,
    ozone: float = 0.0,
    carbon_monoxide_ug: float = 0.0,
) -> tuple[int, NAQICategory, str]:
    """Calculate overall deterministic Indian CPCB NAQI, category, and dominant pollutant."""
    co_mg = max(0.0, carbon_monoxide_ug) / 1000.0
    sub_indices = {
        "PM2.5": _compute_sub_index(pm2_5, _PM25_BREAKPOINTS),
        "PM10": _compute_sub_index(pm10, _PM10_BREAKPOINTS),
        "NO2": _compute_sub_index(nitrogen_dioxide, _NO2_BREAKPOINTS),
        "O3": _compute_sub_index(ozone, _O3_BREAKPOINTS),
        "CO": _compute_sub_index(co_mg, _CO_MG_BREAKPOINTS),
    }
    dominant = max(sub_indices, key=lambda key: sub_indices[key])
    overall = sub_indices[dominant]
    return overall, classify_naqi(overall), dominant


def pm25_for_target_naqi(target_naqi: int) -> float:
    """Invert CPCB PM2.5 breakpoints to derive representative PM2.5 for simulation."""
    target = max(0, min(999, target_naqi))
    for b_lo, b_hi, i_lo, i_hi in _PM25_BREAKPOINTS:
        if target <= i_hi:
            if target <= i_lo and b_lo == 0.0:
                return round((target / i_hi) * b_hi, 1)
            ratio = max(0.0, (target - i_lo) / (i_hi - i_lo))
            return round(b_lo + ratio * (b_hi - b_lo), 1)
    b_lo, b_hi, i_lo, i_hi = _PM25_BREAKPOINTS[-1]
    slope = (i_hi - i_lo) / (b_hi - b_lo)
    return round(b_hi + (target - i_hi) / slope, 1)


def detect_safe_window_and_inversion(
    hourly: list[HourlyAQIReading],
) -> tuple[SafeWindow, InversionPeak]:
    """Identify the safest 2-hour ventilation window and worst inversion peak in next 24h."""
    if not hourly:
        fallback_window = SafeWindow(
            start_time="14:00",
            end_time="16:00",
            avg_pm2_5=45.0,
            avg_naqi=75,
            naqi_category=NAQICategory.SATISFACTORY,
            advisory="Prefer brief mid-afternoon ventilation when boundary layer mixing peaks.",
        )
        fallback_peak = InversionPeak(
            peak_time="07:00",
            peak_pm2_5=110.0,
            peak_naqi=268,
            reason="Early morning winter thermal inversion traps ground-level emissions.",
        )
        return fallback_window, fallback_peak

    window_slice = hourly[:24]
    if len(window_slice) == 1:
        only = window_slice[0]
        sw = SafeWindow(
            start_time=only.time,
            end_time=only.time,
            avg_pm2_5=round(only.pm2_5, 1),
            avg_naqi=only.naqi,
            naqi_category=only.naqi_category,
            advisory=_build_safe_window_advisory(only.naqi_category, only.time, only.time),
        )
        ip = InversionPeak(
            peak_time=only.time,
            peak_pm2_5=round(only.pm2_5, 1),
            peak_naqi=only.naqi,
            reason=_build_inversion_reason(only.time, only.naqi),
        )
        return sw, ip

    best_idx = 0
    best_avg_pm25 = float("inf")
    for idx in range(len(window_slice) - 1):
        pair_avg = (window_slice[idx].pm2_5 + window_slice[idx + 1].pm2_5) / 2.0
        # Slight tie-breaker preference for daytime hours (11:00-16:00)
        hour_num = _extract_hour(window_slice[idx].time)
        is_daytime_tie = (
            abs(pair_avg - best_avg_pm25) < 0.5 and 11 <= hour_num <= 16
        )
        if pair_avg < best_avg_pm25 - 0.5 or is_daytime_tie:
            best_avg_pm25 = pair_avg
            best_idx = idx

    w_start = window_slice[best_idx]
    w_end = window_slice[best_idx + 1]
    avg_naqi = round((w_start.naqi + w_end.naqi) / 2.0)
    avg_cat = classify_naqi(avg_naqi)
    end_display = _increment_hour_label(w_end.time)

    safe_window = SafeWindow(
        start_time=w_start.time,
        end_time=end_display,
        avg_pm2_5=round(best_avg_pm25, 1),
        avg_naqi=avg_naqi,
        naqi_category=avg_cat,
        advisory=_build_safe_window_advisory(avg_cat, w_start.time, end_display),
    )

    peak_item = max(window_slice, key=lambda item: (item.naqi, item.pm2_5))
    inversion_peak = InversionPeak(
        peak_time=peak_item.time,
        peak_pm2_5=round(peak_item.pm2_5, 1),
        peak_naqi=peak_item.naqi,
        reason=_build_inversion_reason(peak_item.time, peak_item.naqi),
    )
    return safe_window, inversion_peak


def _extract_hour(iso_time: str) -> int:
    """Parse hour component from ISO timestamp or HH:MM string."""
    try:
        if "T" in iso_time:
            return int(iso_time.split("T", 1)[1][:2])
        return int(iso_time[:2])
    except (ValueError, IndexError):
        return 12


def _increment_hour_label(iso_time: str) -> str:
    """Return +1 hour timestamp label to represent end of a 2-hour block."""
    try:
        dt = datetime.fromisoformat(iso_time)
        return (dt + timedelta(hours=1)).isoformat(timespec="minutes")
    except ValueError:
        return iso_time


def _build_safe_window_advisory(category: NAQICategory, start: str, end: str) -> str:
    """Generate clear guidance for the detected lowest-pollution 2-hour window."""
    if category in {NAQICategory.GOOD, NAQICategory.SATISFACTORY}:
        return (
            f"Best 2-hour window ({start} to {end}): air mixing is strongest; safe for brief "
            "outdoor errands and cross-ventilation."
        )
    if category == NAQICategory.MODERATE:
        return (
            f"Relative safest window ({start} to {end}): open windows briefly (15-20 min) for "
            "CO2 flushing while sensitive groups keep outdoor exertion light."
        )
    return (
        f"Least polluted 2-hour slot ({start} to {end}), though still {category.value}: "
        "avoid outdoor exercise; keep ventilation brief and run filtration/wet-mopping right after."
    )


def _build_inversion_reason(peak_time: str, peak_naqi: int) -> str:
    """Explain the thermal-inversion risk at the peak smog hour."""
    hour = _extract_hour(peak_time)
    if 5 <= hour <= 9:
        return (
            f"Peak NAQI {peak_naqi} around {peak_time}: morning thermal inversion lid traps "
            "overnight vehicular, heating, and dust emissions close to ground level."
        )
    if hour >= 19 or hour <= 4:
        return (
            f"Peak NAQI {peak_naqi} around {peak_time}: rapid radiative cooling builds a "
            "shallow nocturnal boundary layer, concentrating evening traffic and biomass smoke."
        )
    return (
        f"Peak NAQI {peak_naqi} around {peak_time}: low wind dispersion causes localized "
        "particulate accumulation."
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
            data = response.json()
            if isinstance(data, dict):
                return data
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
        if isinstance(raw_results, list):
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
        return []
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        lower_q = cleaned.lower()
        return [
            city
            for city in _FALLBACK_CITIES
            if lower_q in city.name.lower()
            or (city.admin1 and lower_q in city.admin1.lower())
        ]


def _build_simulated_hourly(
    target_naqi: int,
    base_time: datetime | None = None,
) -> list[HourlyAQIReading]:
    """Generate a realistic 24-hour winter inversion curve centered on target_naqi."""
    anchor = (base_time or datetime.now()).replace(minute=0, second=0, microsecond=0)
    base_pm25 = pm25_for_target_naqi(target_naqi)
    current_factor = _WINTER_DIURNAL_FACTORS[anchor.hour]
    readings: list[HourlyAQIReading] = []

    for offset in range(24):
        ts = anchor + timedelta(hours=offset)
        factor = _WINTER_DIURNAL_FACTORS[ts.hour] / current_factor
        pm25 = round(max(5.0, base_pm25 * factor), 1)
        pm10 = round(pm25 * 1.55, 1)
        no2 = round(min(260.0, 28.0 + pm25 * 0.25), 1)
        o3 = round(35.0 + (22.0 if 12 <= ts.hour <= 16 else 4.0), 1)
        co_ug = round(650.0 + pm25 * 8.5, 1)
        naqi, category, _ = calculate_indian_naqi(pm25, pm10, no2, o3, co_ug)
        us_aqi = min(500, round(naqi * 0.92))
        readings.append(
            HourlyAQIReading(
                time=ts.isoformat(timespec="minutes"),
                pm2_5=pm25,
                pm10=pm10,
                nitrogen_dioxide=no2,
                ozone=o3,
                carbon_monoxide_ug=co_ug,
                us_aqi=us_aqi,
                naqi=naqi,
                naqi_category=category,
            )
        )
    return readings


async def get_air_quality(
    location_name: str,
    latitude: float,
    longitude: float,
    simulated_naqi: int | None = None,
) -> AirQualityResponse:
    """Fetch live Open-Meteo hourly air quality (or apply manual simulation) with 15m caching."""
    settings = get_settings()
    cache_key = f"aqi:{round(latitude, 2)}:{round(longitude, 2)}:{simulated_naqi}"
    cached_value = aqi_cache.get(cache_key)
    if isinstance(cached_value, AirQualityResponse):
        return cached_value.model_copy(update={"location_name": location_name, "cached": True})

    if simulated_naqi is not None:
        hourly = _build_simulated_hourly(simulated_naqi)
        current = hourly[0]
        naqi, cat, dominant = calculate_indian_naqi(
            current.pm2_5,
            current.pm10,
            current.nitrogen_dioxide,
            current.ozone,
            current.carbon_monoxide_ug,
        )
        safe_window, inversion_peak = detect_safe_window_and_inversion(hourly)
        result = AirQualityResponse(
            location_name=location_name,
            latitude=latitude,
            longitude=longitude,
            timezone="Asia/Kolkata",
            is_simulated=True,
            current_naqi=simulated_naqi,
            current_category=classify_naqi(simulated_naqi),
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
            hourly_forecast=hourly,
            cached=False,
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
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        # Graceful offline/network fallback modeled on moderate winter urban profile
        hourly = _build_simulated_hourly(185)
        current = hourly[0]
        naqi, cat, dominant = calculate_indian_naqi(
            current.pm2_5,
            current.pm10,
            current.nitrogen_dioxide,
            current.ozone,
            current.carbon_monoxide_ug,
        )
        safe_window, inversion_peak = detect_safe_window_and_inversion(hourly)
        result = AirQualityResponse(
            location_name=location_name,
            latitude=latitude,
            longitude=longitude,
            timezone="Asia/Kolkata",
            is_simulated=True,
            current_naqi=naqi,
            current_category=cat,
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
            hourly_forecast=hourly,
            cached=False,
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
    pm25_list = hourly_raw.get("pm2_5") or []
    pm10_list = hourly_raw.get("pm10") or []
    no2_list = hourly_raw.get("nitrogen_dioxide") or []
    o3_list = hourly_raw.get("ozone") or []
    co_list = hourly_raw.get("carbon_monoxide") or []
    us_aqi_list = hourly_raw.get("us_aqi") or []

    if not isinstance(times, list) or not times:
        raise ValueError("Empty hourly timestamps in Open-Meteo response.")

    # Align forecast start to current local hour when possible
    start_idx = _find_current_hour_index(times)
    readings: list[HourlyAQIReading] = []

    for idx in range(start_idx, min(len(times), start_idx + 24)):
        pm25 = _safe_float(pm25_list, idx, 0.0)
        pm10 = _safe_float(pm10_list, idx, 0.0)
        no2 = _safe_float(no2_list, idx, 0.0)
        o3 = _safe_float(o3_list, idx, 0.0)
        co_ug = _safe_float(co_list, idx, 0.0)
        us_aqi = round(_safe_float(us_aqi_list, idx, 0.0))
        naqi, category, _ = calculate_indian_naqi(pm25, pm10, no2, o3, co_ug)
        readings.append(
            HourlyAQIReading(
                time=str(times[idx]),
                pm2_5=round(pm25, 1),
                pm10=round(pm10, 1),
                nitrogen_dioxide=round(no2, 1),
                ozone=round(o3, 1),
                carbon_monoxide_ug=round(co_ug, 1),
                us_aqi=max(0, us_aqi),
                naqi=naqi,
                naqi_category=category,
            )
        )

    if not readings:
        raise ValueError("No valid hourly readings parsed.")

    current = readings[0]
    naqi, cat, dominant = calculate_indian_naqi(
        current.pm2_5,
        current.pm10,
        current.nitrogen_dioxide,
        current.ozone,
        current.carbon_monoxide_ug,
    )
    safe_window, inversion_peak = detect_safe_window_and_inversion(readings)

    return AirQualityResponse(
        location_name=location_name,
        latitude=latitude,
        longitude=longitude,
        timezone=str(payload.get("timezone", "Asia/Kolkata")),
        is_simulated=False,
        current_naqi=naqi,
        current_category=cat,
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


def _find_current_hour_index(times: list[object]) -> int:
    """Locate the first timestamp >= current local hour, or 0 if unavailable."""
    now_prefix = datetime.now().strftime("%Y-%m-%dT%H")
    for idx, ts in enumerate(times):
        if str(ts) >= now_prefix:
            return idx
    return 0


def _safe_float(values: object, idx: int, default: float) -> float:
    """Safely extract a non-negative float from an Open-Meteo hourly array."""
    if not isinstance(values, list) or idx >= len(values) or values[idx] is None:
        return default
    try:
        return max(0.0, float(values[idx]))
    except (TypeError, ValueError):
        return default
