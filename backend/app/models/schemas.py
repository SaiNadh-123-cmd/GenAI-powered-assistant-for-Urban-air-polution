"""Strict Pydantic v2 schemas for VayuMitra API and Gemini structured outputs."""

from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.core.security import sanitize_text, validate_safe_input


class PersonaType(StrEnum):
    """Selectable user persona."""

    FAMILY = "family"
    COMMUNITY = "community"


class VulnerableMember(StrEnum):
    """Household/community vulnerability categories."""

    CHILDREN = "children"
    ELDERLY = "elderly"
    RESPIRATORY_SENSITIVITY = "respiratory_sensitivity"


class HomeType(StrEnum):
    """Dwelling architecture influencing air infiltration."""

    APARTMENT = "apartment"
    INDEPENDENT_HOUSE = "independent_house"
    HOSTEL_PG = "hostel_pg"


class CommuteMode(StrEnum):
    """Primary daily transport mode."""

    PETROL_CAR = "petrol_car"
    TWO_WHEELER = "two_wheeler"
    METRO_BUS = "metro_bus"
    WFH = "wfh"


class BudgetTier(StrEnum):
    """Budget constraints for IAQ and emission interventions."""

    ZERO_COST = "zero_cost"
    LOW_COST = "low_cost"
    PURIFIER_ENABLED = "purifier_enabled"


class LanguagePreference(StrEnum):
    """Preferred language and reading level."""

    STANDARD_ENGLISH = "standard_english"
    SIMPLE_PLAIN = "simple_plain"
    HINGLISH = "hinglish"


class NAQICategory(StrEnum):
    """Official Indian CPCB National Air Quality Index categories."""

    GOOD = "Good"
    SATISFACTORY = "Satisfactory"
    MODERATE = "Moderate"
    POOR = "Poor"
    VERY_POOR = "Very Poor"
    SEVERE = "Severe"


class CitySearchResult(BaseModel):
    """Geocoding search candidate returned to the location selector."""

    name: str
    admin1: str | None = None
    country: str
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    timezone: str = "Asia/Kolkata"


class PollutantSnapshot(BaseModel):
    """Current pollutant concentrations."""

    pm2_5: float = Field(..., ge=0.0)
    pm10: float = Field(..., ge=0.0)
    nitrogen_dioxide: float = Field(..., ge=0.0)
    ozone: float = Field(..., ge=0.0)
    carbon_monoxide_ug: float = Field(..., ge=0.0)


class HourlyAQIReading(BaseModel):
    """Hourly pollutant reading paired with deterministic Indian NAQI."""

    time: str
    pm2_5: float = Field(..., ge=0.0)
    pm10: float = Field(..., ge=0.0)
    nitrogen_dioxide: float = Field(..., ge=0.0)
    ozone: float = Field(..., ge=0.0)
    carbon_monoxide_ug: float = Field(..., ge=0.0)
    us_aqi: int = Field(..., ge=0)
    naqi: int = Field(..., ge=0)
    naqi_category: NAQICategory


class SafeWindow(BaseModel):
    """Safest 2-hour ventilation/outdoor window in the next 24 hours."""

    start_time: str
    end_time: str
    avg_pm2_5: float = Field(..., ge=0.0)
    avg_naqi: int = Field(..., ge=0)
    naqi_category: NAQICategory
    advisory: str


class InversionPeak(BaseModel):
    """Detected winter thermal-inversion peak hour in the next 24 hours."""

    peak_time: str
    peak_pm2_5: float = Field(..., ge=0.0)
    peak_naqi: int = Field(..., ge=0)
    reason: str


class AirQualityResponse(BaseModel):
    """Complete live or simulated smog intelligence payload."""

    location_name: str
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    timezone: str
    is_simulated: bool = False
    current_naqi: int = Field(..., ge=0)
    current_category: NAQICategory
    dominant_pollutant: str
    us_aqi: int = Field(..., ge=0)
    current_pollutants: PollutantSnapshot
    safe_window: SafeWindow
    inversion_peak: InversionPeak
    hourly_forecast: list[HourlyAQIReading]
    cached: bool = False


class UserProfile(BaseModel):
    """User context intake form payload."""

    persona: PersonaType = PersonaType.FAMILY
    vulnerable_members: list[VulnerableMember] = Field(default_factory=list, max_length=3)
    home_type: HomeType = HomeType.APARTMENT
    commute_mode: CommuteMode = CommuteMode.PETROL_CAR
    budget_tier: BudgetTier = BudgetTier.LOW_COST
    language: LanguagePreference = LanguagePreference.STANDARD_ENGLISH
    household_notes: str = Field(default="", max_length=240)

    @field_validator("household_notes")
    @classmethod
    def validate_notes(cls, value: str) -> str:
        """Sanitize notes and reject prompt-injection payloads."""
        if not value.strip():
            return ""
        return validate_safe_input(value, max_length=240)


class ActionPlanRequest(BaseModel):
    """Request payload to generate a personalized clean-air action plan."""

    location_name: str = Field(..., min_length=1, max_length=120)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    simulated_naqi: int | None = Field(default=None, ge=0, le=999)
    profile: UserProfile

    @field_validator("location_name")
    @classmethod
    def sanitize_location(cls, value: str) -> str:
        """Sanitize location name against HTML/control characters and injection."""
        cleaned = validate_safe_input(value, max_length=120)
        if not cleaned:
            raise ValueError("Location name cannot be empty.")
        return cleaned


class RoutineBlock(BaseModel):
    """Single time-blocked routine entry."""

    period: Literal["Morning", "Afternoon", "Evening", "Night"]
    time_window: str = Field(..., max_length=80)
    title: str = Field(..., max_length=120)
    action: str = Field(..., max_length=400)
    why_it_helps: str = Field(..., max_length=300)


class IAQHack(BaseModel):
    """Budget-filtered indoor air quality intervention."""

    title: str = Field(..., max_length=120)
    description: str = Field(..., max_length=350)
    estimated_cost_inr: str = Field(..., max_length=60)
    budget_tier: BudgetTier
    why_it_works: str = Field(..., max_length=280)


class SustainableAlternative(BaseModel):
    """Practical low-emission swap tailored to user habits."""

    habit_area: str = Field(..., max_length=80)
    current_habit: str = Field(..., max_length=160)
    recommended_swap: str = Field(..., max_length=260)
    impact_note: str = Field(..., max_length=220)


class CommunityActionCard(BaseModel):
    """Community/RWA coordination toolkit when Community mode is active."""

    carpool_plan: str = Field(..., max_length=350)
    school_recess_advisory: str = Field(..., max_length=350)
    dust_suppression_notice: str = Field(..., max_length=600)


class ActionPlanContent(BaseModel):
    """Structured JSON schema enforced on Gemini and fallback outputs."""

    summary: str = Field(..., max_length=450)
    daily_routine: list[RoutineBlock] = Field(..., min_length=4, max_length=4)
    iaq_hacks: list[IAQHack] = Field(..., min_length=2, max_length=6)
    sustainable_alternatives: list[SustainableAlternative] = Field(..., min_length=2, max_length=5)
    community_action_card: CommunityActionCard | None = None
    recommended_action_ids: list[str] = Field(default_factory=list, max_length=12)


class ActionPlanResponse(BaseModel):
    """API response wrapping the structured plan, provenance, and disclaimer."""

    plan: ActionPlanContent
    source: Literal["gemini", "deterministic_fallback"]
    model_used: str
    cached: bool = False
    medical_disclaimer: str
    air_quality: AirQualityResponse


class ImpactActionCatalogItem(BaseModel):
    """Metadata for a toggleable action in the Impact Simulator."""

    id: str
    title: str
    category: Literal["indoor", "commute", "household", "community"]
    description: str
    budget_tier: BudgetTier
    formula_summary: str
    source_citation: str


class ImpactRequest(BaseModel):
    """Input parameters for deterministic impact calculation."""

    selected_action_ids: list[str] = Field(default_factory=list, max_length=20)
    baseline_pm2_5: float = Field(..., ge=0.0, le=1000.0)
    commute_days_per_week: int = Field(default=5, ge=1, le=7)
    household_size: int = Field(default=4, ge=1, le=20)


class ImpactBreakdownItem(BaseModel):
    """Per-action contribution shown in the transparent methodology drawer."""

    action_id: str
    title: str
    co2_avoided_kg_week: float
    pm25_reduction_pct: float
    monthly_savings_inr: float
    formula_used: str
    source_citation: str


class ImpactResponse(BaseModel):
    """Deterministic quantified impact output with zero hallucinated math."""

    co2_avoided_kg_week: float
    co2_avoided_kg_month: float
    baseline_indoor_pm25: float
    reduced_indoor_pm25: float
    indoor_pm25_reduction_ug: float
    indoor_pm25_reduction_pct: float
    cigarettes_avoided_per_day: float
    cigarettes_avoided_per_month: float
    monthly_savings_inr: float
    methodology_notes: list[str]
    breakdown: list[ImpactBreakdownItem]


class ChatMessage(BaseModel):
    """Single conversation message in Smog Q&A."""

    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=1000)

    @field_validator("content")
    @classmethod
    def clean_content(cls, value: str, info: object) -> str:
        """Sanitize message content."""
        return sanitize_text(value, max_length=1000)


class ChatRequest(BaseModel):
    """Grounded multi-turn Smog Q&A request."""

    question: str = Field(..., min_length=1, max_length=500)
    history: list[ChatMessage] = Field(default_factory=list, max_length=10)
    location_name: str = Field(..., min_length=1, max_length=120)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    simulated_naqi: int | None = Field(default=None, ge=0, le=999)
    profile: UserProfile

    @field_validator("question")
    @classmethod
    def validate_question(cls, value: str) -> str:
        """Reject prompt injection and sanitize the user question."""
        cleaned = validate_safe_input(value, max_length=500)
        if not cleaned:
            raise ValueError("Question cannot be empty.")
        return cleaned

    @field_validator("location_name")
    @classmethod
    def sanitize_location(cls, value: str) -> str:
        """Sanitize location name."""
        return validate_safe_input(value, max_length=120)


class ChatResponse(BaseModel):
    """Grounded Smog Q&A response."""

    answer: str
    why_it_matters: list[str]
    source: Literal["gemini", "deterministic_fallback"]
    medical_disclaimer: str


class ErrorResponse(BaseModel):
    """Safe structured error envelope."""

    error: str
    detail: str
    code: str
