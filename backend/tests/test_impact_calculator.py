"""Unit tests for deterministic Direct-Impact Simulator math and edge cases."""

import pytest

from app.models.schemas import ImpactRequest
from app.services.impact_calculator import (
    BERKELEY_EARTH_PM25_PER_CIGARETTE,
    INDOOR_INFILTRATION_RATIO,
    calculate_direct_impact,
)


def test_empty_selection_returns_zero_impact() -> None:
    """No selected actions must yield zero avoided CO2, PM2.5, cigarettes, and savings."""
    res = calculate_direct_impact(
        ImpactRequest(
            selected_action_ids=[],
            baseline_pm2_5=200.0,
            commute_days_per_week=5,
            household_size=4,
        )
    )
    assert res.baseline_indoor_pm25 == pytest.approx(200.0 * INDOOR_INFILTRATION_RATIO)
    assert res.reduced_indoor_pm25 == res.baseline_indoor_pm25
    assert res.indoor_pm25_reduction_ug == 0.0
    assert res.indoor_pm25_reduction_pct == 0.0
    assert res.co2_avoided_kg_week == 0.0
    assert res.co2_avoided_kg_month == 0.0
    assert res.cigarettes_avoided_per_day == 0.0
    assert res.monthly_savings_inr == 0.0
    assert res.breakdown == []


def test_berkeley_earth_cigarette_and_co2_math() -> None:
    """Verify exact Berkeley Earth cigarette formula and multiplicative PM2.5 reduction."""
    res = calculate_direct_impact(
        ImpactRequest(
            selected_action_ids=["hepa_purifier_auto", "shift_to_metro_bus"],
            baseline_pm2_5=200.0,
            commute_days_per_week=5,
            household_size=4,
        )
    )
    # baseline_indoor = 200 * 0.65 = 130.0
    # remaining = (1 - 0.65) * (1 - 0.08) = 0.35 * 0.92 = 0.322 -> reduction = 67.8%
    assert res.baseline_indoor_pm25 == 130.0
    assert res.indoor_pm25_reduction_pct == 67.8
    expected_reduced = round(130.0 * 0.322, 2)
    expected_ug = round(130.0 - expected_reduced, 2)
    assert res.reduced_indoor_pm25 == expected_reduced
    assert res.indoor_pm25_reduction_ug == expected_ug
    assert res.cigarettes_avoided_per_day == round(
        expected_ug / BERKELEY_EARTH_PM25_PER_CIGARETTE, 2
    )
    assert res.co2_avoided_kg_week == 14.2
    assert res.co2_avoided_kg_month == round(14.2 * 4.33, 2)
    assert res.monthly_savings_inr == 2400.0


def test_multiplicative_pm25_ceiling_and_unknown_ids() -> None:
    """Stacked interventions must cap at 90% physical limit and ignore unknown/duplicate IDs."""
    all_ids = [
        "wet_mopping_draft_seal",
        "safe_window_ventilation",
        "kitchen_exhaust_no_incense",
        "diy_corsi_rosenthal",
        "hepa_purifier_auto",
        "shift_to_metro_bus",
        "neighbourhood_carpool",
        "wfh_severe_smog_days",
        "no_biomass_waste_burning",
        "unknown_fake_action",
        "hepa_purifier_auto",  # duplicate
    ]
    res = calculate_direct_impact(
        ImpactRequest(
            selected_action_ids=all_ids,
            baseline_pm2_5=300.0,
            commute_days_per_week=6,
            household_size=4,
        )
    )
    assert res.indoor_pm25_reduction_pct <= 90.0
    assert res.reduced_indoor_pm25 >= round(300.0 * 0.65 * 0.10, 2)
    assert all(item.action_id != "unknown_fake_action" for item in res.breakdown)
    # Duplicate hepa_purifier_auto should appear only once
    assert sum(1 for item in res.breakdown if item.action_id == "hepa_purifier_auto") == 1


def test_zero_baseline_pm25_edge_case() -> None:
    """Zero outdoor PM2.5 must not cause division by zero or negative reductions."""
    res = calculate_direct_impact(
        ImpactRequest(
            selected_action_ids=["wet_mopping_draft_seal"],
            baseline_pm2_5=0.0,
        )
    )
    assert res.baseline_indoor_pm25 == 0.0
    assert res.reduced_indoor_pm25 == 0.0
    assert res.cigarettes_avoided_per_day == 0.0
