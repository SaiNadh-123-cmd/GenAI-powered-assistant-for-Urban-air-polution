"""Centralized engineering constants, CPCB breakpoints, and citation coefficients."""

from typing import Final

# Deterministic Direct-Impact Simulator constants
BERKELEY_EARTH_PM25_PER_CIGARETTE: Final[float] = 22.0
INDOOR_INFILTRATION_RATIO: Final[float] = 0.65
MAX_INDOOR_PM25_REDUCTION_FRAC: Final[float] = 0.90
WEEKS_PER_MONTH: Final[float] = 4.33

# Indian CPCB National AQI Breakpoints: (B_lo, B_hi, I_lo, I_hi)
BreakpointTable = tuple[tuple[float, float, int, int], ...]

PM25_BREAKPOINTS: Final[BreakpointTable] = (
    (0.0, 30.0, 0, 50),
    (30.0, 60.0, 51, 100),
    (60.0, 90.0, 101, 200),
    (90.0, 120.0, 201, 300),
    (120.0, 250.0, 301, 400),
    (250.0, 380.0, 401, 500),
)

PM10_BREAKPOINTS: Final[BreakpointTable] = (
    (0.0, 50.0, 0, 50),
    (50.0, 100.0, 51, 100),
    (100.0, 250.0, 101, 200),
    (250.0, 350.0, 201, 300),
    (350.0, 430.0, 301, 400),
    (430.0, 510.0, 401, 500),
)

NO2_BREAKPOINTS: Final[BreakpointTable] = (
    (0.0, 40.0, 0, 50),
    (40.0, 80.0, 51, 100),
    (80.0, 180.0, 101, 200),
    (180.0, 280.0, 201, 300),
    (280.0, 400.0, 301, 400),
    (400.0, 520.0, 401, 500),
)

O3_BREAKPOINTS: Final[BreakpointTable] = (
    (0.0, 50.0, 0, 50),
    (50.0, 100.0, 51, 100),
    (100.0, 168.0, 101, 200),
    (168.0, 208.0, 201, 300),
    (208.0, 748.0, 301, 400),
    (748.0, 948.0, 401, 500),
)

# CO in mg/m3 (Open-Meteo reports ug/m3, converted by / 1000)
CO_MG_BREAKPOINTS: Final[BreakpointTable] = (
    (0.0, 1.0, 0, 50),
    (1.0, 2.0, 51, 100),
    (2.0, 10.0, 101, 200),
    (10.0, 17.0, 201, 300),
    (17.0, 34.0, 301, 400),
    (34.0, 50.0, 401, 500),
)

# Typical winter urban diurnal multiplier profile (hour 0..23)
WINTER_DIURNAL_FACTORS: Final[tuple[float, ...]] = (
    1.18, 1.20, 1.22, 1.24, 1.26, 1.28,
    1.30, 1.26, 1.15, 1.02, 0.88, 0.78,
    0.68, 0.62, 0.58, 0.60, 0.68, 0.82,
    0.98, 1.10, 1.16, 1.20, 1.20, 1.18,
)
