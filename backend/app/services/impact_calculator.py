"""Deterministic Direct-Impact Simulator with zero hallucinated math and cited formulas."""

from dataclasses import dataclass
from typing import Literal

from app.models.schemas import (
    BudgetTier,
    ImpactActionCatalogItem,
    ImpactBreakdownItem,
    ImpactRequest,
    ImpactResponse,
)

# Berkeley Earth equivalence: 22 ug/m3 of PM2.5 ~= 1 cigarette per day
BERKELEY_EARTH_PM25_PER_CIGARETTE = 22.0
# Default urban winter indoor-to-outdoor infiltration ratio for closed residences (CPCB/IITD)
INDOOR_INFILTRATION_RATIO = 0.65
MAX_INDOOR_PM25_REDUCTION_FRAC = 0.90
WEEKS_PER_MONTH = 4.33


@dataclass(frozen=True)
class ActionImpactSpec:
    """Deterministic engineering coefficients for a single clean-air intervention."""

    id: str
    title: str
    category: Literal["indoor", "commute", "household", "community"]
    description: str
    budget_tier: BudgetTier
    co2_kg_per_base_week: float
    pm25_reduction_frac: float
    monthly_savings_inr: float
    scales_with_commute_days: bool
    formula_summary: str
    source_citation: str


ACTION_SPECS: dict[str, ActionImpactSpec] = {
    "wet_mopping_draft_seal": ActionImpactSpec(
        id="wet_mopping_draft_seal",
        title="Wet Mopping & Window/Door Draft Sealing",
        category="indoor",
        description=(
            "Replace dry sweeping with damp mopping and seal window/door gaps using "
            "foam weather-stripping or rolled cloth."
        ),
        budget_tier=BudgetTier.ZERO_COST,
        co2_kg_per_base_week=0.0,
        pm25_reduction_frac=0.18,
        monthly_savings_inr=0.0,
        scales_with_commute_days=False,
        formula_summary="Indoor PM2.5 reduction = 18% via dust resuspension & infiltration cut",
        source_citation="CPCB Indoor Air Quality Guidelines; LBNL residential infiltration studies",
    ),
    "safe_window_ventilation": ActionImpactSpec(
        id="safe_window_ventilation",
        title="Safe-Window-Only Cross Ventilation",
        category="indoor",
        description=(
            "Keep windows sealed during thermal-inversion peaks and cross-ventilate only "
            "during the lowest-PM2.5 2-hour afternoon window."
        ),
        budget_tier=BudgetTier.ZERO_COST,
        co2_kg_per_base_week=0.0,
        pm25_reduction_frac=0.20,
        monthly_savings_inr=0.0,
        scales_with_commute_days=False,
        formula_summary="Indoor PM2.5 ingress reduction = 20% by avoiding peak inversion hours",
        source_citation="IIT Delhi / SAFAR diurnal boundary-layer PM2.5 ingress profile",
    ),
    "kitchen_exhaust_no_incense": ActionImpactSpec(
        id="kitchen_exhaust_no_incense",
        title="Exhaust-On Cooking & Zero Indoor Incense/Coils",
        category="household",
        description=(
            "Cover pans, run kitchen exhaust/chimney while frying, and pause agarbatti, "
            "dhoop, or mosquito coils during high-smog days."
        ),
        budget_tier=BudgetTier.ZERO_COST,
        co2_kg_per_base_week=0.4,
        pm25_reduction_frac=0.15,
        monthly_savings_inr=220.0,
        scales_with_commute_days=False,
        formula_summary=(
            "Indoor PM2.5 reduction = 15%; ₹220/mo saved on coils/incense + 0.4 kg CO2/wk LPG trim"
        ),
        source_citation="ICMR-INDIAB & WHO Indoor Air Quality Household Fuel Combustion guidelines",
    ),
    "diy_corsi_rosenthal": ActionImpactSpec(
        id="diy_corsi_rosenthal",
        title="DIY MERV-13 Corsi-Rosenthal Box Purifier",
        category="indoor",
        description=(
            "Tape a MERV-13 pleated filter cube to a standard box fan (<₹2,000) for high-CADR "
            "bedroom particulate filtration."
        ),
        budget_tier=BudgetTier.LOW_COST,
        co2_kg_per_base_week=0.0,
        pm25_reduction_frac=0.45,
        monthly_savings_inr=350.0,
        scales_with_commute_days=False,
        formula_summary=(
            "Indoor PM2.5 cut = 45%; ₹350/mo amortized savings vs commercial HEPA filter packs"
        ),
        source_citation="UC Davis / NIOSH Corsi-Rosenthal CADR testing (45-60% closed-room decay)",
    ),
    "hepa_purifier_auto": ActionImpactSpec(
        id="hepa_purifier_auto",
        title="True HEPA H13 Purifier (Sized to Room CADR)",
        category="indoor",
        description=(
            "Operate a True HEPA H13 purifier sized for 4+ air changes per hour (ACH) in the "
            "primary bedroom with doors closed."
        ),
        budget_tier=BudgetTier.PURIFIER_ENABLED,
        co2_kg_per_base_week=0.0,
        pm25_reduction_frac=0.65,
        monthly_savings_inr=0.0,
        scales_with_commute_days=False,
        formula_summary=(
            "Indoor PM2.5 cut = 65% at 4 ACH in sealed primary living room/bedroom"
        ),
        source_citation="ASHRAE Standard 52.2 / AHAM AC-1 HEPA H13 particulate removal efficiency",
    ),
    "shift_to_metro_bus": ActionImpactSpec(
        id="shift_to_metro_bus",
        title="Switch Solo Car/2W Commute to Metro or EV Bus",
        category="commute",
        description=(
            "Replace a 20 km/day round-trip petrol vehicle commute with Metro rail or electric "
            "city bus."
        ),
        budget_tier=BudgetTier.LOW_COST,
        co2_kg_per_base_week=14.2,
        pm25_reduction_frac=0.08,
        monthly_savings_inr=2400.0,
        scales_with_commute_days=True,
        formula_summary=(
            "CO2 = 20 km/day × 0.142 kg CO2/km × commute_days; ₹480/commute-day/mo net fuel savings"
        ),
        source_citation=(
            "IPCC / India MoRTH passenger car EF (142 g CO2/km) & Delhi Metro fare differential"
        ),
    ),
    "neighbourhood_carpool": ActionImpactSpec(
        id="neighbourhood_carpool",
        title="3-Family Neighbourhood / School Carpool",
        category="commute",
        description=(
            "Share morning school drop-offs or office commutes across 3 households on "
            "rotating days."
        ),
        budget_tier=BudgetTier.ZERO_COST,
        co2_kg_per_base_week=9.5,
        pm25_reduction_frac=0.05,
        monthly_savings_inr=1600.0,
        scales_with_commute_days=True,
        formula_summary=(
            "CO2 = 2/3 trip cut × 14.2 kg/wk base × (commute_days / 5); ₹1,600/mo fuel split"
        ),
        source_citation="BEE / TERI urban rideshare occupancy factor (3x occupancy)",
    ),
    "wfh_severe_smog_days": ActionImpactSpec(
        id="wfh_severe_smog_days",
        title="Work-From-Home on Severe Smog Days (2 Days/Wk)",
        category="commute",
        description=(
            "Eliminate peak morning inversion traffic exposure and tailpipe emissions twice a week."
        ),
        budget_tier=BudgetTier.ZERO_COST,
        co2_kg_per_base_week=5.68,
        pm25_reduction_frac=0.12,
        monthly_savings_inr=960.0,
        scales_with_commute_days=False,
        formula_summary=(
            "CO2 = 2 days × 20 km × 0.142 kg/km = 5.68 kg/wk; ₹960/mo fuel saved; 12% dose cut"
        ),
        source_citation="IPCC transport EF + roadside vs indoor PM2.5 inhalation dose differential",
    ),
    "no_biomass_waste_burning": ActionImpactSpec(
        id="no_biomass_waste_burning",
        title="Zero Leaf/Waste Burning & Community Wet Sweeping",
        category="community",
        description=(
            "Coordinate RWA guards and sanitation staff to prohibit open leaf/trash fires and "
            "dampen lane dust before sweeping."
        ),
        budget_tier=BudgetTier.ZERO_COST,
        co2_kg_per_base_week=4.5,
        pm25_reduction_frac=0.10,
        monthly_savings_inr=0.0,
        scales_with_commute_days=False,
        formula_summary=(
            "CO2 = ~4.5 kg/wk avoided per block biomass/plastic burn; 10% micro-plume PM2.5 cut"
        ),
        source_citation="CPCB Municipal Solid Waste & Biomass Open Burning Emission Inventory",
    ),
}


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

        co2_week = spec.co2_kg_per_base_week
        savings_month = spec.monthly_savings_inr
        if spec.scales_with_commute_days:
            co2_week *= commute_scale
            savings_month *= commute_scale
        elif spec.category == "household":
            co2_week *= household_scale
            savings_month *= household_scale

        co2_week = round(co2_week, 2)
        savings_month = round(savings_month, 2)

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
    reduction_pct = round(total_reduction_frac * 100.0, 1)

    cigs_per_day = round(reduction_ug / BERKELEY_EARTH_PM25_PER_CIGARETTE, 2)
    cigs_per_month = round(cigs_per_day * 30.0, 1)
    co2_week_rounded = round(total_co2_week, 2)
    co2_month_rounded = round(co2_week_rounded * WEEKS_PER_MONTH, 2)

    methodology_notes = [
        (
            f"Baseline Indoor PM2.5 = Outdoor PM2.5 ({request.baseline_pm2_5:.1f} µg/m³) × "
            f"{INDOOR_INFILTRATION_RATIO} indoor infiltration ratio = {baseline_indoor:.2f} µg/m³."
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
    ]

    return ImpactResponse(
        co2_avoided_kg_week=co2_week_rounded,
        co2_avoided_kg_month=co2_month_rounded,
        baseline_indoor_pm25=baseline_indoor,
        reduced_indoor_pm25=reduced_indoor,
        indoor_pm25_reduction_ug=reduction_ug,
        indoor_pm25_reduction_pct=reduction_pct,
        cigarettes_avoided_per_day=cigs_per_day,
        cigarettes_avoided_per_month=cigs_per_month,
        monthly_savings_inr=round(total_savings_month, 2),
        methodology_notes=methodology_notes,
        breakdown=breakdown,
    )
