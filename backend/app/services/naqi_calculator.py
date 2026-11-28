"""Pure Indian CPCB NAQI breakpoint calculations and thermal-inversion window detection."""

from datetime import datetime, timedelta

from app.core.constants import (
    CO_MG_BREAKPOINTS,
    NO2_BREAKPOINTS,
    O3_BREAKPOINTS,
    PM10_BREAKPOINTS,
    PM25_BREAKPOINTS,
    WINTER_DIURNAL_FACTORS,
    BreakpointTable,
)
from app.models.schemas import HourlyAQIReading, InversionPeak, NAQICategory, SafeWindow


def compute_sub_index(concentration: float, breakpoints: BreakpointTable) -> int:
    """Compute linear CPCB sub-index for a single pollutant concentration."""
    value = max(0.0, float(concentration))
    for b_lo, b_hi, i_lo, i_hi in breakpoints:
        if value <= b_hi:
            index = ((i_hi - i_lo) / (b_hi - b_lo)) * (value - b_lo) + i_lo
            return round(index)

    b_lo, b_hi, i_lo, i_hi = breakpoints[-1]
    slope = (i_hi - i_lo) / (b_hi - b_lo)
    return min(999, round(i_hi + slope * (value - b_hi)))


def classify_naqi(naqi: int) -> NAQICategory:
    """Map an integer Indian NAQI score to its official CPCB category."""
    thresholds: tuple[tuple[int, NAQICategory], ...] = (
        (50, NAQICategory.GOOD),
        (100, NAQICategory.SATISFACTORY),
        (200, NAQICategory.MODERATE),
        (300, NAQICategory.POOR),
        (400, NAQICategory.VERY_POOR),
    )
    for limit, category in thresholds:
        if naqi <= limit:
            return category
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
        "PM2.5": compute_sub_index(pm2_5, PM25_BREAKPOINTS),
        "PM10": compute_sub_index(pm10, PM10_BREAKPOINTS),
        "NO2": compute_sub_index(nitrogen_dioxide, NO2_BREAKPOINTS),
        "O3": compute_sub_index(ozone, O3_BREAKPOINTS),
        "CO": compute_sub_index(co_mg, CO_MG_BREAKPOINTS),
    }
    dominant = max(sub_indices, key=lambda key: sub_indices[key])
    overall = sub_indices[dominant]
    return overall, classify_naqi(overall), dominant


def pm25_for_target_naqi(target_naqi: int) -> float:
    """Invert CPCB PM2.5 breakpoints to derive representative PM2.5 for simulation."""
    target = max(0, min(999, target_naqi))
    for b_lo, b_hi, i_lo, i_hi in PM25_BREAKPOINTS:
        if target <= i_hi:
            if target <= i_lo and b_lo == 0.0:
                return round((target / i_hi) * b_hi, 1)
            ratio = max(0.0, (target - i_lo) / (i_hi - i_lo))
            return round(b_lo + ratio * (b_hi - b_lo), 1)
    b_lo, b_hi, i_lo, i_hi = PM25_BREAKPOINTS[-1]
    slope = (i_hi - i_lo) / (b_hi - b_lo)
    return round(b_hi + (target - i_hi) / slope, 1)


def extract_hour(iso_time: str) -> int:
    """Parse hour component from ISO timestamp or HH:MM string."""
    try:
        if "T" in iso_time:
            return int(iso_time.split("T", 1)[1][:2])
        return int(iso_time[:2])
    except (ValueError, IndexError):
        return 12


def _increment_hour_label(iso_time: str) -> str:
    """Return +1 hour timestamp label to represent the end of a 2-hour block."""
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
    hour = extract_hour(peak_time)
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


def detect_safe_window_and_inversion(
    hourly: list[HourlyAQIReading],
) -> tuple[SafeWindow, InversionPeak]:
    """Identify the safest 2-hour ventilation window and worst inversion peak in next 24h."""
    if not hourly:
        return (
            SafeWindow(
                start_time="14:00",
                end_time="16:00",
                avg_pm2_5=45.0,
                avg_naqi=75,
                naqi_category=NAQICategory.SATISFACTORY,
                advisory="Prefer brief mid-afternoon ventilation when boundary layer mixing peaks.",
            ),
            InversionPeak(
                peak_time="07:00",
                peak_pm2_5=110.0,
                peak_naqi=268,
                reason="Early morning winter thermal inversion traps ground-level emissions.",
            ),
        )

    window_slice = hourly[:24]
    if len(window_slice) == 1:
        only = window_slice[0]
        return (
            SafeWindow(
                start_time=only.time,
                end_time=only.time,
                avg_pm2_5=round(only.pm2_5, 1),
                avg_naqi=only.naqi,
                naqi_category=only.naqi_category,
                advisory=_build_safe_window_advisory(only.naqi_category, only.time, only.time),
            ),
            InversionPeak(
                peak_time=only.time,
                peak_pm2_5=round(only.pm2_5, 1),
                peak_naqi=only.naqi,
                reason=_build_inversion_reason(only.time, only.naqi),
            ),
        )

    best_idx = 0
    best_avg_pm25 = float("inf")
    for idx in range(len(window_slice) - 1):
        pair_avg = (window_slice[idx].pm2_5 + window_slice[idx + 1].pm2_5) / 2.0
        hour_num = extract_hour(window_slice[idx].time)
        is_daytime_tie = abs(pair_avg - best_avg_pm25) < 0.5 and 11 <= hour_num <= 16
        if pair_avg < best_avg_pm25 - 0.5 or is_daytime_tie:
            best_avg_pm25 = pair_avg
            best_idx = idx

    w_start = window_slice[best_idx]
    w_end = window_slice[best_idx + 1]
    avg_naqi = round((w_start.naqi + w_end.naqi) / 2.0)
    avg_cat = classify_naqi(avg_naqi)
    end_display = _increment_hour_label(w_end.time)
    peak_item = max(window_slice, key=lambda item: (item.naqi, item.pm2_5))

    return (
        SafeWindow(
            start_time=w_start.time,
            end_time=end_display,
            avg_pm2_5=round(best_avg_pm25, 1),
            avg_naqi=avg_naqi,
            naqi_category=avg_cat,
            advisory=_build_safe_window_advisory(avg_cat, w_start.time, end_display),
        ),
        InversionPeak(
            peak_time=peak_item.time,
            peak_pm2_5=round(peak_item.pm2_5, 1),
            peak_naqi=peak_item.naqi,
            reason=_build_inversion_reason(peak_item.time, peak_item.naqi),
        ),
    )


def build_simulated_hourly(
    target_naqi: int,
    base_time: datetime | None = None,
) -> list[HourlyAQIReading]:
    """Generate a realistic 24-hour winter inversion curve centered on target_naqi."""
    anchor = (base_time or datetime.now()).replace(minute=0, second=0, microsecond=0)
    base_pm25 = pm25_for_target_naqi(target_naqi)
    current_factor = WINTER_DIURNAL_FACTORS[anchor.hour]
    readings: list[HourlyAQIReading] = []

    for offset in range(24):
        ts = anchor + timedelta(hours=offset)
        factor = WINTER_DIURNAL_FACTORS[ts.hour] / current_factor
        pm25 = round(max(5.0, base_pm25 * factor), 1)
        pm10 = round(pm25 * 1.55, 1)
        no2 = round(min(260.0, 28.0 + pm25 * 0.25), 1)
        o3 = round(35.0 + (22.0 if 12 <= ts.hour <= 16 else 4.0), 1)
        co_ug = round(650.0 + pm25 * 8.5, 1)
        naqi, category, _ = calculate_indian_naqi(pm25, pm10, no2, o3, co_ug)
        readings.append(
            HourlyAQIReading(
                time=ts.isoformat(timespec="minutes"),
                pm2_5=pm25,
                pm10=pm10,
                nitrogen_dioxide=no2,
                ozone=o3,
                carbon_monoxide_ug=co_ug,
                us_aqi=min(500, round(naqi * 0.92)),
                naqi=naqi,
                naqi_category=category,
            )
        )
    return readings
