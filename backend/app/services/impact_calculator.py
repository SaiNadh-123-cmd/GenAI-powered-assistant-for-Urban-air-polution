"""Deterministic Direct-Impact Simulator with zero hallucinated math and cited formulas."""

from app.core.constants import (
    BERKELEY_EARTH_PM25_PER_CIGARETTE,
    INDOOR_INFILTRATION_RATIO,
    MAX_INDOOR_PM25_REDUCTION_FRAC,
    WEEKS_PER_MONTH,
)
from app.models.schemas import (
    ImpactActionCatalogItem,
    ImpactBreakdownItem,
    ImpactRequest,
    ImpactResponse,
)
from app.services.impact_catalog import ACTION_SPECS


def get_impact_catalog() -> list[ImpactActionCatalogItem]:
    """Return the full catalog of verifiable Impact Simulator actions."""
    return [
        ImpactActionCatalogItem(
            id=spec.id,
            title=spec.title,
            category=spec.category,
            description=spec.description,
            budget_tier=spec.budget_tier,
            formula_summary=spec.formula_summary,
            source_citation=spec.source_citation,
        )
        for spec in ACTION_SPECS.values()
    ]


def calculate_direct_impact(request: ImpactRequest) -> ImpactResponse:
    """Deterministically compute CO2, PM2.5, cigarette-equivalent, and INR savings."""
    unique_ids = list(dict.fromkeys(request.selected_action_ids))
    baseline_indoor = round(request.baseline_pm2_5 * INDOOR_INFILTRATION_RATIO, 2)
    commute_scale = request.commute_days_per_week / 5.0
    household_scale = max(0.5, min(3.0, request.household_size / 4.0))

    total_co2_week = 0.0
    total_savings_month = 0.0
    remaining_pm25_fraction = 1.0
    breakdown: list[ImpactBreakdownItem] = []

    for action_id in unique_ids:
        spec = ACTION_SPECS.get(action_id)
        if spec is None:
            continue

        scale = (
            commute_scale
            if spec.scales_with_commute_days
            else (household_scale if spec.category == "household" else 1.0)
        )
        co2_week = round(spec.co2_kg_per_base_week * scale, 2)
        savings_month = round(spec.monthly_savings_inr * scale, 2)

        total_co2_week += co2_week
        total_savings_month += savings_month
        remaining_pm25_fraction *= 1.0 - spec.pm25_reduction_frac

        breakdown.append(
            ImpactBreakdownItem(
                action_id=spec.id,
                title=spec.title,
                co2_avoided_kg_week=co2_week,
                pm25_reduction_pct=round(spec.pm25_reduction_frac * 100.0, 1),
                monthly_savings_inr=savings_month,
                formula_used=spec.formula_summary,
                source_citation=spec.source_citation,
            )
        )

    total_reduction_frac = min(
        MAX_INDOOR_PM25_REDUCTION_FRAC, max(0.0, 1.0 - remaining_pm25_fraction)
    )
    reduced_indoor = round(baseline_indoor * (1.0 - total_reduction_frac), 2)
    reduction_ug = round(max(0.0, baseline_indoor - reduced_indoor), 2)
    cigs_per_day = round(reduction_ug / BERKELEY_EARTH_PM25_PER_CIGARETTE, 2)
    co2_week_rounded = round(total_co2_week, 2)

    return ImpactResponse(
        co2_avoided_kg_week=co2_week_rounded,
        co2_avoided_kg_month=round(co2_week_rounded * WEEKS_PER_MONTH, 2),
        baseline_indoor_pm25=baseline_indoor,
        reduced_indoor_pm25=reduced_indoor,
        indoor_pm25_reduction_ug=reduction_ug,
        indoor_pm25_reduction_pct=round(total_reduction_frac * 100.0, 1),
        cigarettes_avoided_per_day=cigs_per_day,
        cigarettes_avoided_per_month=round(cigs_per_day * 30.0, 1),
        monthly_savings_inr=round(total_savings_month, 2),
        methodology_notes=[
            (
                f"Baseline Indoor PM2.5 = Outdoor PM2.5 ({request.baseline_pm2_5:.1f} µg/m³) * "
                f"{INDOOR_INFILTRATION_RATIO} indoor infiltration ratio = "
                f"{baseline_indoor:.2f} µg/m³."
            ),
            (
                "Combined Indoor PM2.5 Reduction uses multiplicative retention "
                "1 - Π(1 - r_i), capped at 90% physical limit so stacked interventions never "
                "exceed realistic filtration bounds."
            ),
            (
                "Cigarette Equivalence uses the Berkeley Earth standard: "
                "22.0 µg/m³ daily PM2.5 exposure ≈ 1 cigarette/day."
            ),
            (
                "CO₂ & ₹ Savings scale deterministically with your commute days/week "
                f"({request.commute_days_per_week}) and household size ({request.household_size})."
            ),
        ],
        breakdown=breakdown,
    )
