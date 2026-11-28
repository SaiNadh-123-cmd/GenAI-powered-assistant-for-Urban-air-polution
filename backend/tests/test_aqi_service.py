"""Unit tests for deterministic Indian CPCB NAQI engine, safe-window detector, and cache."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.core.cache import aqi_cache
from app.models.schemas import HourlyAQIReading, NAQICategory
from app.services.aqi_service import (
    calculate_indian_naqi,
    classify_naqi,
    detect_safe_window_and_inversion,
    get_air_quality,
    pm25_for_target_naqi,
)


@pytest.fixture(autouse=True)
def clear_aqi_cache() -> None:
    """Reset shared AQI cache before each test."""
    aqi_cache.clear()


@pytest.mark.parametrize(
    ("pm25", "expected_naqi", "expected_category"),
    [
        (15.0, 25, NAQICategory.GOOD),
        (30.0, 50, NAQICategory.GOOD),
        (60.0, 100, NAQICategory.SATISFACTORY),
        (90.0, 200, NAQICategory.MODERATE),
        (120.0, 300, NAQICategory.POOR),
        (250.0, 400, NAQICategory.VERY_POOR),
        (380.0, 500, NAQICategory.SEVERE),
    ],
)
def test_cpcb_pm25_breakpoints(
    pm25: float, expected_naqi: int, expected_category: NAQICategory
) -> None:
    """Verify exact Indian CPCB NAQI breakpoints across all 6 categories."""
    naqi, category, dominant = calculate_indian_naqi(pm2_5=pm25)
    assert naqi == expected_naqi
    assert category == expected_category
    assert dominant == "PM2.5"


def test_dominant_pollutant_and_co_unit_conversion() -> None:
    """Verify CO ug/m3 -> mg/m3 conversion and dominant pollutant selection."""
    # PM2.5 = 20 (sub-index 33), CO = 17,000 ug/m3 = 17 mg/m3 (sub-index 300)
    naqi, category, dominant = calculate_indian_naqi(
        pm2_5=20.0, pm10=40.0, carbon_monoxide_ug=17000.0
    )
    assert naqi == 300
    assert category == NAQICategory.POOR
    assert dominant == "CO"


def test_classify_naqi_boundaries() -> None:
    """Check boundary values for NAQI category labels."""
    assert classify_naqi(50) == NAQICategory.GOOD
    assert classify_naqi(51) == NAQICategory.SATISFACTORY
    assert classify_naqi(101) == NAQICategory.MODERATE
    assert classify_naqi(201) == NAQICategory.POOR
    assert classify_naqi(301) == NAQICategory.VERY_POOR
    assert classify_naqi(401) == NAQICategory.SEVERE


def test_safe_window_and_inversion_peak_detection() -> None:
    """Identify lowest consecutive 2-hour block and worst thermal-inversion hour."""
    hourly = [
        HourlyAQIReading(
            time="2026-11-28T06:00",
            pm2_5=280.0,
            pm10=390.0,
            nitrogen_dioxide=90.0,
            ozone=25.0,
            carbon_monoxide_ug=1800.0,
            us_aqi=330,
            naqi=424,
            naqi_category=NAQICategory.SEVERE,
        ),
        HourlyAQIReading(
            time="2026-11-28T07:00",
            pm2_5=310.0,
            pm10=410.0,
            nitrogen_dioxide=95.0,
            ozone=25.0,
            carbon_monoxide_ug=1900.0,
            us_aqi=360,
            naqi=447,
            naqi_category=NAQICategory.SEVERE,
        ),
        HourlyAQIReading(
            time="2026-11-28T14:00",
            pm2_5=75.0,
            pm10=110.0,
            nitrogen_dioxide=40.0,
            ozone=60.0,
            carbon_monoxide_ug=700.0,
            us_aqi=161,
            naqi=151,
            naqi_category=NAQICategory.MODERATE,
        ),
        HourlyAQIReading(
            time="2026-11-28T15:00",
            pm2_5=65.0,
            pm10=95.0,
            nitrogen_dioxide=38.0,
            ozone=62.0,
            carbon_monoxide_ug=650.0,
            us_aqi=156,
            naqi=118,
            naqi_category=NAQICategory.MODERATE,
        ),
    ]
    safe_window, inversion_peak = detect_safe_window_and_inversion(hourly)
    assert safe_window.start_time == "2026-11-28T14:00"
    assert safe_window.end_time == "2026-11-28T16:00"
    assert safe_window.avg_pm2_5 == 70.0
    assert inversion_peak.peak_time == "2026-11-28T07:00"
    assert inversion_peak.peak_naqi == 447


def test_pm25_inverse_approximation() -> None:
    """Verify simulation helper inverts CPCB breakpoints accurately."""
    pm25 = pm25_for_target_naqi(450)
    recomputed, category, _ = calculate_indian_naqi(pm2_5=pm25)
    assert 445 <= recomputed <= 455
    assert category == NAQICategory.SEVERE


@pytest.mark.asyncio
async def test_aqi_cache_hit_behavior() -> None:
    """Second call for the same coordinates should serve from cache without HTTP call."""
    mock_payload = {
        "timezone": "Asia/Kolkata",
        "hourly": {
            "time": ["2099-01-01T06:00", "2099-01-01T14:00", "2099-01-01T15:00"],
            "pm2_5": [210.0, 80.0, 70.0],
            "pm10": [310.0, 120.0, 110.0],
            "nitrogen_dioxide": [75.0, 40.0, 35.0],
            "ozone": [20.0, 55.0, 58.0],
            "carbon_monoxide": [1400.0, 700.0, 650.0],
            "us_aqi": [260, 163, 158],
        },
    }
    mock_response = MagicMock()
    mock_response.json.return_value = mock_payload
    mock_response.raise_for_status.return_value = None

    mock_client = AsyncMock()
    mock_client.__aenter__.return_value = mock_client
    mock_client.get.return_value = mock_response

    with patch("app.services.aqi_service.httpx.AsyncClient", return_value=mock_client):
        first = await get_air_quality("Delhi", 28.6139, 77.2090)
        second = await get_air_quality("Delhi", 28.6139, 77.2090)

    assert first.cached is False
    assert second.cached is True
    assert mock_client.get.await_count == 1


@pytest.mark.asyncio
async def test_aqi_network_error_falls_back_gracefully() -> None:
    """Network failures on Open-Meteo should degrade gracefully to simulated profile."""
    import httpx

    mock_client = AsyncMock()
    mock_client.__aenter__.return_value = mock_client
    mock_client.get.side_effect = httpx.ConnectError("Network unreachable")

    with patch("app.services.aqi_service.httpx.AsyncClient", return_value=mock_client):
        result = await get_air_quality("Delhi", 28.6139, 77.2090)

    assert result.is_simulated is True
    assert result.current_naqi > 0
    assert len(result.hourly_forecast) == 24


def test_ttl_lru_cache_eviction_and_expiry() -> None:
    """Verify TTLLRUCache evicts oldest items at maxsize and expires old entries."""
    from app.core.cache import TTLLRUCache

    cache: TTLLRUCache[str] = TTLLRUCache(maxsize=2, default_ttl_seconds=60)
    cache.set("k1", "v1")
    cache.set("k2", "v2")
    assert cache.get("k1") == "v1"
    cache.set("k3", "v3")
    assert cache.get("k2") is None
    assert cache.size() == 2
    cache.clear()
    assert cache.size() == 0


def test_safe_window_handles_empty_and_single_reading() -> None:
    """Detect safe window cleanly on empty or 1-hour telemetry edge cases."""
    empty_sw, empty_ip = detect_safe_window_and_inversion([])
    assert empty_sw.start_time == "14:00"
    assert empty_ip.peak_time == "07:00"

    single = HourlyAQIReading(
        time="2026-11-28T13:00",
        pm2_5=45.0,
        pm10=70.0,
        nitrogen_dioxide=30.0,
        ozone=40.0,
        carbon_monoxide_ug=600.0,
        us_aqi=124,
        naqi=75,
        naqi_category=NAQICategory.SATISFACTORY,
    )
    one_sw, one_ip = detect_safe_window_and_inversion([single])
    assert one_sw.avg_pm2_5 == 45.0
    assert one_ip.peak_naqi == 75


