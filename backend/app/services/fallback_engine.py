"""Deterministic expert fallback engine when Gemini API key is missing or unavailable."""

from app.core.security import get_medical_disclaimer
from app.models.schemas import (
    ActionPlanContent,
    AirQualityResponse,
    BudgetTier,
    ChatResponse,
    CommunityActionCard,
    CommuteMode,
    HomeType,
    IAQHack,
    LanguagePreference,
    NAQICategory,
    PersonaType,
    RoutineBlock,
    SustainableAlternative,
    UserProfile,
)


def _format_hour_range(start: str, end: str) -> str:
    """Extract clean HH:MM-HH:MM display from ISO timestamps."""
    start_hhmm = start.split("T", 1)[1][:5] if "T" in start else start[:5]
    end_hhmm = end.split("T", 1)[1][:5] if "T" in end else end[:5]
    return f"{start_hhmm}-{end_hhmm}"


def _extract_peak_hhmm(peak_time: str) -> str:
    """Extract HH:MM from inversion peak timestamp."""
    return peak_time.split("T", 1)[1][:5] if "T" in peak_time else peak_time


def _zero_cost_hacks(language: LanguagePreference) -> list[IAQHack]:
    """Build zero-cost IAQ hacks localized to the requested reading level."""
    hinglish = language == LanguagePreference.HINGLISH
    simple = language == LanguagePreference.SIMPLE_PLAIN
    return [
        IAQHack(
            title=(
                "Geela Pocha aur Darwaze Seal Karna"
                if hinglish
                else "Wet Mopping & Draft Sealing"
            ),
            description=(
                "Dry jhadu band karein aur geela pocha lagayein; darwazon aur khidkiyon ke neeche "
                "rolled towel ya cloth lagayein."
                if hinglish
                else (
                    "Use a wet mop instead of a broom, and put rolled towels under doors to "
                    "stop outdoor smoke."
                    if simple
                    else (
                        "Replace dry sweeping with damp mopping and seal window/door perimeter "
                        "gaps with rolled cloth or weather-stripping."
                    )
                )
            ),
            estimated_cost_inr="₹0",
            budget_tier=BudgetTier.ZERO_COST,
            why_it_works=(
                "Dry sweeping re-suspends settled PM2.5/PM10; damp wiping captures dust and "
                "draft sealing cuts outdoor infiltration."
            ),
        ),
        IAQHack(
            title=(
                "Kitchen Exhaust aur Agarbatti Band"
                if hinglish
                else "Cooking Exhaust & Zero Indoor Smoke"
            ),
            description=(
                "Khana banate waqt dhakkan lagayein aur exhaust chalayein. Smog ke dino mein "
                "agarbatti, dhoop ya mosquito coil ghar ke andar na jalayein."
                if hinglish
                else (
                    "Put lids on pots, turn on the kitchen fan while cooking, and do not burn "
                    "incense or coils inside."
                    if simple
                    else (
                        "Cook with lids on and kitchen exhaust active; pause indoor incense, "
                        "dhoop, candles, and mosquito coils on high-smog days."
                    )
                )
            ),
            estimated_cost_inr="₹0",
            budget_tier=BudgetTier.ZERO_COST,
            why_it_works=(
                "Indoor combustion adds ultrafine spikes on top of outdoor smog infiltration; "
                "exhaust venting removes cooking aerosols at source."
            ),
        ),
    ]


def _select_iaq_hacks(profile: UserProfile) -> list[IAQHack]:
    """Return IAQ hacks strictly constrained to the user's budget tier."""
    zero_hacks = _zero_cost_hacks(profile.language)
    if profile.budget_tier == BudgetTier.ZERO_COST:
        return zero_hacks

    hinglish = profile.language == LanguagePreference.HINGLISH
    simple = profile.language == LanguagePreference.SIMPLE_PLAIN

    if profile.budget_tier == BudgetTier.LOW_COST:
        low_cost_hacks = [
            IAQHack(
                title=(
                    "DIY Box-Fan Filter (<₹2,000)"
                    if hinglish
                    else "DIY Corsi-Rosenthal Box Purifier (<₹2,000)"
                ),
                description=(
                    "12-inch box fan ke peeche MERV-13 pleated filter tape karein aur sone wale "
                    "kamre ko band rakh kar chalayein."
                    if hinglish
                    else (
                        "Tape a MERV-13 air filter onto a basic box fan and run it inside a closed "
                        "bedroom."
                        if simple
                        else (
                            "Attach a MERV-13 pleated furnace filter to a standard box fan using "
                            "duct tape to build a high-CADR bedroom cleaner under ₹2,000."
                        )
                    )
                ),
                estimated_cost_inr="₹1,400-₹1,900",
                budget_tier=BudgetTier.LOW_COST,
                why_it_works=(
                    "MERV-13 media captures >85% of fine PM2.5 particulates at high airflow, "
                    "cutting closed-room concentrations by ~45%."
                ),
            ),
            IAQHack(
                title="Foam Weather-Strip Tape + N95 Commute Kit",
                description=(
                    "Balcony sliding doors par EPDM foam tape lagayein aur main door par "
                    "N95 mask rakhein."
                    if hinglish
                    else (
                        "Install adhesive EPDM foam tape on sliding balcony tracks and keep "
                        "well-fitted N95/KN95 masks near the main door."
                    )
                ),
                estimated_cost_inr="₹450-₹900",
                budget_tier=BudgetTier.LOW_COST,
                why_it_works=(
                    "EPDM sealing closes 2-5 mm balcony gaps common in urban apartments, lowering "
                    "nocturnal smog leakage."
                ),
            ),
        ]
        return [zero_hacks[0], *low_cost_hacks]

    return [
        IAQHack(
            title="True HEPA H13 Purifier (Auto / Night CADR Sizing)",
            description=(
                "Run your True HEPA H13 purifier continuously in the closed primary bedroom at "
                "medium/auto speed, keeping CADR matched to room area (~4+ air changes/hour)."
            ),
            estimated_cost_inr="Purifier owned (₹800-₹1,500/filter)",
            budget_tier=BudgetTier.PURIFIER_ENABLED,
            why_it_works=(
                "True HEPA H13 captures 99.95% of 0.3 µm particles per pass; keeping doors closed "
                "prevents dilution from unpurified hallways."
            ),
        ),
        IAQHack(
            title="Pre-Filter Vacuuming & PM2.5 Sensor Placement",
            description=(
                "Vacuum the outer mesh pre-filter weekly and place the purifier 30 cm away from "
                "walls near the sleeping zone."
            ),
            estimated_cost_inr="₹0 maintenance",
            budget_tier=BudgetTier.PURIFIER_ENABLED,
            why_it_works=(
                "Unclogged pre-filters maintain rated CADR airflow and extend HEPA cartridge life "
                "during severe winter episodes."
            ),
        ),
        zero_hacks[0],
    ]


def _select_sustainable_alternatives(profile: UserProfile) -> list[SustainableAlternative]:
    """Generate practical, habit-tailored emission swaps."""
    commute_swaps: dict[CommuteMode, SustainableAlternative] = {
        CommuteMode.PETROL_CAR: SustainableAlternative(
            habit_area="Daily Commute",
            current_habit="Solo petrol car commute",
            recommended_swap=(
                "Shift 3-5 days/week to Metro/EV bus or start a 3-person neighbourhood carpool"
            ),
            impact_note="Cuts ~9.5 to 14.2 kg CO₂/week and reduces morning kerbside NO₂.",
        ),
        CommuteMode.TWO_WHEELER: SustainableAlternative(
            habit_area="Daily Commute",
            current_habit="Open-air two-wheeler ride in peak smog",
            recommended_swap=(
                "Switch peak-smog days to Metro/AC bus or wear a tight-seal N95 under helmet"
            ),
            impact_note="Avoids direct tailpipe PM2.5 inhalation (3-5x lower dose inside Metro).",
        ),
    }
    swaps: list[SustainableAlternative] = [
        commute_swaps.get(
            profile.commute_mode,
            SustainableAlternative(
                habit_area="Low-Carbon Mobility",
                current_habit=f"Current mode: {profile.commute_mode.value.replace('_', ' ')}",
                recommended_swap=(
                    "Batch local errands into a single afternoon trip during the 2-hr safe window"
                ),
                impact_note=(
                    "Eliminates cold-start engine emissions and cuts outdoor exposure."
                ),
            ),
        ),
        SustainableAlternative(
            habit_area="Household Habits & Waste",
            current_habit="Dry sweeping, indoor incense/coils, or mixed waste disposal",
            recommended_swap=(
                "Switch to wet mopping, electric liquid vaporizer/mosquito net, and wet/dry "
                "waste segregation so dry leaves aren't burned"
            ),
            impact_note="Prevents indoor particulate spikes and local open-burning plumes.",
        ),
    ]

    if profile.home_type == HomeType.INDEPENDENT_HOUSE:
        swaps.append(
            SustainableAlternative(
                habit_area="Driveway & Garden Maintenance",
                current_habit="Dry sweeping driveway or piling dry garden leaves",
                recommended_swap="Compost fallen leaves in a corner bin and mist lane dust lightly",
                impact_note=(
                    "Stops local PM10 resuspension and prevents neighbourhood leaf burning."
                ),
            )
        )
    elif profile.home_type == HomeType.HOSTEL_PG:
        swaps.append(
            SustainableAlternative(
                habit_area="Hostel / PG Room Air",
                current_habit="Leaving corridor doors or vents ajar overnight",
                recommended_swap="Use a damp towel door-sweep and shared kettle/induction only",
                impact_note="Minimizes nocturnal PM2.5 buildup in compact sleeping quarters.",
            )
        )
    return swaps


def _select_recommended_action_ids(profile: UserProfile) -> list[str]:
    """Choose default Simulator action IDs aligned with profile constraints."""
    ids = ["wet_mopping_draft_seal", "safe_window_ventilation", "kitchen_exhaust_no_incense"]
    budget_map = {
        BudgetTier.LOW_COST: "diy_corsi_rosenthal",
        BudgetTier.PURIFIER_ENABLED: "hepa_purifier_auto",
    }
    if profile.budget_tier in budget_map:
        ids.append(budget_map[profile.budget_tier])

    if profile.commute_mode in {CommuteMode.PETROL_CAR, CommuteMode.TWO_WHEELER}:
        ids.append("shift_to_metro_bus")
    elif profile.commute_mode == CommuteMode.WFH:
        ids.append("wfh_severe_smog_days")

    if profile.persona == PersonaType.COMMUNITY:
        ids.extend(["neighbourhood_carpool", "no_biomass_waste_burning"])
    return ids


def _build_plan_summary(
    profile: UserProfile,
    air_quality: AirQualityResponse,
    safe_range: str,
    peak_time: str,
) -> str:
    """Create localized executive summary for the clean-air plan."""
    if profile.language == LanguagePreference.HINGLISH:
        return (
            f"{air_quality.location_name} mein abhi NAQI {air_quality.current_naqi} "
            f"({air_quality.current_category.value}) hai aur PM2.5 "
            f"{air_quality.current_pollutants.pm2_5} µg/m³ hai. Sabse safe 2-ghante ki "
            f"window {safe_range} hai; baaki samay khidkiyan band rakhein aur indoor "
            "exposure kam karein."
        )
    if profile.language == LanguagePreference.SIMPLE_PLAIN:
        return (
            f"Air quality in {air_quality.location_name} is {air_quality.current_category.value} "
            f"(NAQI {air_quality.current_naqi}). Stay indoors during peak smog around {peak_time}, "
            f"and open windows briefly only between {safe_range}."
        )
    elevated = air_quality.current_category in {
        NAQICategory.POOR,
        NAQICategory.VERY_POOR,
        NAQICategory.SEVERE,
    }
    vuln_note = (
        " With vulnerable household members present, keep outdoor exertion indoors."
        if profile.vulnerable_members and elevated
        else ""
    )
    return (
        f"{air_quality.location_name} is currently at NAQI {air_quality.current_naqi} "
        f"({air_quality.current_category.value}; PM2.5 {air_quality.current_pollutants.pm2_5} "
        f"µg/m³). Thermal inversion peaks near {peak_time}, while the safest 2-hour window "
        f"is {safe_range}.{vuln_note}"
    )


def _build_daily_routine(
    profile: UserProfile,
    air_quality: AirQualityResponse,
    safe_range: str,
    peak_time: str,
) -> list[RoutineBlock]:
    """Generate the 4 time-blocked routine cards."""
    hinglish = profile.language == LanguagePreference.HINGLISH
    commute_label = profile.commute_mode.value.replace("_", " ")
    return [
        RoutineBlock(
            period="Morning",
            time_window=f"06:00-10:30 (Peak ~{peak_time})",
            title="Lock Out Thermal Inversion Smog",
            action=(
                f"Subah {peak_time} ke inversion peak par khidkiyan band rakhein. Morning walk "
                "ghar ke andar karein aur commute par N95 mask pehnein."
                if hinglish
                else (
                    f"Keep all windows sealed around {peak_time} inversion peak. Shift morning "
                    f"walks indoors; if commuting via {commute_label}, wear a snug N95 mask."
                )
            ),
            why_it_helps=(
                "Cold morning air traps overnight emissions near ground level; sealing indoors "
                "avoids breathing the highest PM2.5 spike of the day."
            ),
        ),
        RoutineBlock(
            period="Afternoon",
            time_window=safe_range,
            title="Safest 2-Hour Ventilation Window",
            action=(
                f"{safe_range} ke safe window mein 15-20 minute cross-ventilation karein (PM2.5 "
                f"~{air_quality.safe_window.avg_pm2_5} µg/m³), phir geela pocha lagayein."
                if hinglish
                else (
                    f"Open opposite windows for 15-20 minutes during {safe_range} (PM2.5 "
                    f"~{air_quality.safe_window.avg_pm2_5} µg/m³) to flush indoor CO2, then "
                    "do a quick wet mop."
                )
            ),
            why_it_helps=(
                "Solar warming lifts the boundary layer in this 2-hour slot, dispersing smog so "
                "you can refresh stale indoor CO₂ with minimal particulate ingress."
            ),
        ),
        RoutineBlock(
            period="Evening",
            time_window="17:30-21:00",
            title="Pre-Inversion Seal & Clean Cooking",
            action=(
                "Shaam 17:30 se pehle khidkiyan band kar dein. Khana banate samay exhaust "
                "chalayein aur filtration on karein."
                if hinglish
                else (
                    "Close windows before 17:30 as boundary-layer cooling starts. Run kitchen "
                    "exhaust during cooking and activate filtration in living spaces."
                )
            ),
            why_it_helps=(
                "Evening rush-hour emissions coincide with sunset cooling; sealing early and "
                "venting cooking smoke cuts combined exposure."
            ),
        ),
        RoutineBlock(
            period="Night",
            time_window="21:00-06:00",
            title="Clean-Air Sleep Sanctuary",
            action=(
                "Raat ko bedroom ke darwaze ka gap seal karein, agarbatti/coil na jalayein, aur "
                "purifier ya DIY box-fan chalakar soyein."
                if hinglish
                else (
                    "Seal bedroom door gaps with a draft stopper, skip indoor incense/coils, "
                    "and run your bedroom purifier/DIY box fan on steady low speed overnight."
                )
            ),
            why_it_helps=(
                "Humans spend 7-8 hours sleeping; keeping a single bedroom sealed and filtered "
                "cuts total 24-hour inhaled PM2.5 dose dramatically."
            ),
        ),
    ]


def generate_fallback_plan(
    profile: UserProfile,
    air_quality: AirQualityResponse,
) -> ActionPlanContent:
    """Build a complete, grounded, deterministic action plan."""
    safe_range = _format_hour_range(
        air_quality.safe_window.start_time, air_quality.safe_window.end_time
    )
    peak_time = _extract_peak_hhmm(air_quality.inversion_peak.peak_time)

    community_card: CommunityActionCard | None = None
    if profile.persona == PersonaType.COMMUNITY:
        community_card = CommunityActionCard(
            carpool_plan=(
                f"Organize a 3-family school/office carpool WhatsApp group for "
                f"{air_quality.location_name} blocks departing 07:45-08:30, cutting solo "
                "morning vehicles by up to 66%."
            ),
            school_recess_advisory=(
                f"At NAQI {air_quality.current_naqi} ({air_quality.current_category.value}), "
                "request local schools/RWA clubs to move morning assembly and sports indoors and "
                f"limit outdoor recess strictly to {safe_range} only if NAQI drops below 200."
            ),
            dust_suppression_notice=(
                f"RWA NOTICE ({air_quality.location_name}): Due to "
                f"{air_quality.current_category.value} air quality "
                f"(NAQI {air_quality.current_naqi}), dry sweeping and leaf/trash burning "
                "are suspended immediately. Security & housekeeping teams must sprinkle water on "
                "driveways before morning sweeping and enforce idle-off rules at entry gates."
            ),
        )

    return ActionPlanContent(
        summary=_build_plan_summary(profile, air_quality, safe_range, peak_time),
        daily_routine=_build_daily_routine(profile, air_quality, safe_range, peak_time),
        iaq_hacks=_select_iaq_hacks(profile),
        sustainable_alternatives=_select_sustainable_alternatives(profile),
        community_action_card=community_card,
        recommended_action_ids=_select_recommended_action_ids(profile),
    )


def generate_fallback_chat_reply(
    question: str,
    profile: UserProfile,
    air_quality: AirQualityResponse,
) -> ChatResponse:
    """Produce a grounded, deterministic Q&A answer explaining exposure & emissions."""
    safe_range = _format_hour_range(
        air_quality.safe_window.start_time, air_quality.safe_window.end_time
    )
    peak_time = _extract_peak_hhmm(air_quality.inversion_peak.peak_time)
    q_lower = question.lower()
    budget_label = profile.budget_tier.value.replace("_", " ")

    if any(w in q_lower for w in ("window", "ventilat", "walk", "exercise", "outside", "park")):
        answer = (
            f"In {air_quality.location_name}, current NAQI is {air_quality.current_naqi} "
            f"({air_quality.current_category.value}, PM2.5 "
            f"{air_quality.current_pollutants.pm2_5} µg/m³). Avoid outdoor exercise near the "
            f"{peak_time} inversion peak. Your lowest-pollution 2-hour window is {safe_range} "
            f"(avg PM2.5 {air_quality.safe_window.avg_pm2_5} µg/m³) — use that slot only for "
            "brief cross-ventilation or essential errands."
        )
        why_list = [
            "Afternoon solar heating deepens the mixing layer, diluting ground-level PM2.5.",
            "Vigorous outdoor exercise increases breathing rate 5-10x, multiplying inhaled dose.",
        ]
    elif any(w in q_lower for w in ("mask", "n95", "purifier", "diy", "corsi", "filter", "indoor")):
        answer = (
            f"With outdoor PM2.5 at {air_quality.current_pollutants.pm2_5} µg/m³ in "
            f"{air_quality.location_name}, indoor filtration and tight sealing are essential. "
            f"For your '{budget_label}' budget, combine wet mopping, draft sealing, and a DIY "
            "MERV-13 Corsi-Rosenthal box (<₹2,000) or True HEPA H13 purifier in a closed bedroom; "
            "outdoors, wear a snug N95/FFP2 mask."
        )
        why_list = [
            "Cloth/surgical masks lack edge seals and electrostatic capture for 2.5 µm particles.",
            "Closing bedroom doors keeps filtered air from escaping into unsealed corridors.",
        ]
    elif any(w in q_lower for w in ("commute", "car", "metro", "bus", "carpool", "drive")):
        answer = (
            f"Switching from {profile.commute_mode.value.replace('_', ' ')} to Metro/EV bus or "
            "a 3-family carpool directly reduces morning kerbside NO₂ and tailpipe PM2.5 while "
            "cutting ~9.5-14.2 kg CO₂/week. If driving, keep AC on recirculation mode."
        )
        why_list = [
            "AC recirculation blocks concentrated roadside exhaust plumes from the cabin.",
            "Fewer cold-start vehicle trips during morning inversion cut ground-level smog.",
        ]
    else:
        answer = (
            f"Based on {air_quality.location_name}'s live NAQI of {air_quality.current_naqi} "
            f"({air_quality.current_category.value}) and dominant pollutant "
            f"{air_quality.dominant_pollutant}, keep windows sealed near the {peak_time} "
            f"inversion peak, ventilate briefly during {safe_range}, and follow your "
            f"{budget_label} IAQ steps."
        )
        why_list = [
            "Timing airing to the afternoon mixing window cuts indoor PM2.5 ingress by ~20%.",
            "Skipping indoor smoke (incense, frying fumes) avoids stacking indoor peaks.",
        ]

    if profile.language == LanguagePreference.HINGLISH:
        answer = (
            f"[Hinglish Summary] {air_quality.location_name} mein NAQI {air_quality.current_naqi} "
            f"({air_quality.current_category.value}) hai. {peak_time} ke peak smog par ghar band "
            f"rakhein, {safe_range} mein thodi ventilation karein, aur geela pocha/N95 use "
            f"karein. Details: {answer}"
        )

    return ChatResponse(
        answer=answer,
        why_it_matters=why_list,
        source="deterministic_fallback",
        medical_disclaimer=get_medical_disclaimer(
            air_quality.current_category.value,
            [member.value for member in profile.vulnerable_members],
            profile.language.value,
        ),
    )
