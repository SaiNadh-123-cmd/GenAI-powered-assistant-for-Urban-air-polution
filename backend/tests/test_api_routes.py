"""End-to-end FastAPI TestClient tests covering live-mocked, Gemini-mocked, and fallback modes."""

import json
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.api.routes import ai_rate_limiter
from app.core.cache import aqi_cache, plan_cache
from app.core.config import Settings
from app.main import app


@pytest.fixture(autouse=True)
def clean_state() -> None:
    """Clear caches and rate limiter between API tests."""
    aqi_cache.clear()
    plan_cache.clear()
    ai_rate_limiter.reset()


def test_health_and_impact_endpoints() -> None:
    """Verify /health, /api/v1/impact/catalog, and /api/v1/impact."""
    client = TestClient(app)

    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    catalog = client.get("/api/v1/impact/catalog")
    assert catalog.status_code == 200
    items = catalog.json()
    assert len(items) >= 8
    assert any(item["id"] == "diy_corsi_rosenthal" for item in items)

    impact = client.post(
        "/api/v1/impact",
        json={
            "selected_action_ids": ["diy_corsi_rosenthal", "neighbourhood_carpool"],
            "baseline_pm2_5": 220.0,
            "commute_days_per_week": 5,
            "household_size": 4,
        },
    )
    assert impact.status_code == 200
    data = impact.json()
    assert data["co2_avoided_kg_week"] == 9.5
    assert data["indoor_pm25_reduction_pct"] > 40.0
    assert data["cigarettes_avoided_per_day"] > 0
    assert data["monthly_savings_inr"] == 1950.0


def test_air_quality_simulated_severe_smog() -> None:
    """Manual AQI 450 override should return Severe NAQI telemetry and safe 2-hour window."""
    client = TestClient(app)
    res = client.get(
        "/api/v1/air-quality",
        params={
            "location_name": "Anand Vihar, Delhi",
            "latitude": 28.6469,
            "longitude": 77.3160,
            "simulated_naqi": 455,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["is_simulated"] is True
    assert body["current_naqi"] == 455
    assert body["current_category"] == "Severe"
    assert len(body["hourly_forecast"]) == 24
    assert body["safe_window"]["start_time"]
    assert body["inversion_peak"]["peak_naqi"] > 0


def test_plan_endpoint_deterministic_fallback_family_and_community() -> None:
    """Plan endpoint works cleanly in fallback mode for both Family and Community personas."""
    client = TestClient(app)
    no_key_settings = Settings(gemini_api_key="")

    with patch("app.services.genai_service.get_settings", return_value=no_key_settings):
        family_res = client.post(
            "/api/v1/plan",
            json={
                "location_name": "Gurugram",
                "latitude": 28.4595,
                "longitude": 77.0266,
                "simulated_naqi": 380,
                "profile": {
                    "persona": "family",
                    "vulnerable_members": ["children", "elderly"],
                    "home_type": "apartment",
                    "commute_mode": "petrol_car",
                    "budget_tier": "zero_cost",
                    "language": "simple_plain",
                    "household_notes": "Elderly parents live on 4th floor.",
                },
            },
        )
        assert family_res.status_code == 200
        f_body = family_res.json()
        assert f_body["source"] == "deterministic_fallback"
        assert f_body["plan"]["community_action_card"] is None
        assert len(f_body["plan"]["daily_routine"]) == 4
        # Zero-cost filter check
        assert all(h["budget_tier"] == "zero_cost" for h in f_body["plan"]["iaq_hacks"])
        assert "not medical advice" in f_body["medical_disclaimer"].lower()

        community_res = client.post(
            "/api/v1/plan",
            json={
                "location_name": "Noida Sector 62",
                "latitude": 28.6279,
                "longitude": 77.3649,
                "simulated_naqi": 440,
                "profile": {
                    "persona": "community",
                    "vulnerable_members": ["children"],
                    "home_type": "apartment",
                    "commute_mode": "metro_bus",
                    "budget_tier": "low_cost",
                    "language": "standard_english",
                    "household_notes": "RWA managing 120 flats.",
                },
            },
        )
        assert community_res.status_code == 200
        c_body = community_res.json()
        assert c_body["plan"]["community_action_card"] is not None
        assert "RWA NOTICE" in c_body["plan"]["community_action_card"]["dust_suppression_notice"]


def test_plan_and_chat_with_mocked_gemini() -> None:
    """Verify Gemini SDK integration path with mocked structured JSON responses."""
    client = TestClient(app)
    with_key_settings = Settings(
        gemini_api_key="test-fake-key-for-unit-tests",
        gemini_model="gemini-3.8-flash",
    )

    mock_plan_json = json.dumps(
        {
            "summary": "Mocked Gemini Severe smog plan for Delhi NCR.",
            "daily_routine": [
                {
                    "period": "Morning",
                    "time_window": "06:00-10:00",
                    "title": "Stay Indoors",
                    "action": "Keep windows sealed during peak inversion.",
                    "why_it_helps": "Blocks cold morning PM2.5 spike.",
                },
                {
                    "period": "Afternoon",
                    "time_window": "14:00-16:00",
                    "title": "Brief Airing",
                    "action": "Ventilate for 15 minutes.",
                    "why_it_helps": "Lowest hourly PM2.5 window.",
                },
                {
                    "period": "Evening",
                    "time_window": "17:30-21:00",
                    "title": "Clean Cooking",
                    "action": "Use chimney and wet mop.",
                    "why_it_helps": "Prevents indoor buildup.",
                },
                {
                    "period": "Night",
                    "time_window": "21:00-06:00",
                    "title": "Filtered Sleep",
                    "action": "Run bedroom filtration overnight.",
                    "why_it_helps": "Cuts 8-hour sleep dose.",
                },
            ],
            "iaq_hacks": [
                {
                    "title": "DIY Box Filter",
                    "description": "Tape MERV-13 filter to box fan.",
                    "estimated_cost_inr": "₹1,600",
                    "budget_tier": "low_cost",
                    "why_it_works": "High CADR particulate removal.",
                },
                {
                    "title": "Wet Mopping",
                    "description": "Damp mop instead of broom.",
                    "estimated_cost_inr": "₹0",
                    "budget_tier": "zero_cost",
                    "why_it_works": "Prevents dust resuspension.",
                },
            ],
            "sustainable_alternatives": [
                {
                    "habit_area": "Commute",
                    "current_habit": "Petrol car",
                    "recommended_swap": "Take Metro",
                    "impact_note": "Saves 14.2 kg CO2/week.",
                },
                {
                    "habit_area": "Home",
                    "current_habit": "Incense burning",
                    "recommended_swap": "Pause incense",
                    "impact_note": "Removes indoor PM spikes.",
                },
            ],
            "community_action_card": None,
            "recommended_action_ids": ["diy_corsi_rosenthal", "shift_to_metro_bus"],
        }
    )

    mock_chat_json = json.dumps(
        {
            "answer": "Open windows only between 14:00 and 16:00 when boundary layer mixing peaks.",
            "why_it_matters": [
                "Afternoon thermal mixing lowers ground-level PM2.5 concentration."
            ],
        }
    )

    mock_aio_models = MagicMock()
    mock_aio_models.generate_content = AsyncMock(
        side_effect=[
            SimpleNamespace(text=mock_plan_json),
            SimpleNamespace(text=mock_chat_json),
        ]
    )
    mock_genai_client = MagicMock()
    mock_genai_client.aio.models = mock_aio_models

    with (
        patch("app.services.genai_service.get_settings", return_value=with_key_settings),
        patch("app.services.genai_service.genai.Client", return_value=mock_genai_client),
    ):
        plan_res = client.post(
            "/api/v1/plan",
            json={
                "location_name": "New Delhi",
                "latitude": 28.6139,
                "longitude": 77.2090,
                "simulated_naqi": 450,
                "profile": {
                    "persona": "family",
                    "vulnerable_members": ["respiratory_sensitivity"],
                    "home_type": "apartment",
                    "commute_mode": "petrol_car",
                    "budget_tier": "low_cost",
                    "language": "standard_english",
                    "household_notes": "",
                },
            },
        )
        assert plan_res.status_code == 200
        assert plan_res.json()["source"] == "gemini"
        assert plan_res.json()["model_used"] == "gemini-3.8-flash"

        chat_res = client.post(
            "/api/v1/chat",
            json={
                "question": "When should we ventilate today?",
                "history": [],
                "location_name": "New Delhi",
                "latitude": 28.6139,
                "longitude": 77.2090,
                "simulated_naqi": 450,
                "profile": {
                    "persona": "family",
                    "vulnerable_members": ["respiratory_sensitivity"],
                    "home_type": "apartment",
                    "commute_mode": "petrol_car",
                    "budget_tier": "low_cost",
                    "language": "standard_english",
                    "household_notes": "",
                },
            },
        )
        assert chat_res.status_code == 200
        assert chat_res.json()["source"] == "gemini"
        assert len(chat_res.json()["why_it_matters"]) >= 1
