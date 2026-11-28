/**
 * Centralized constants, CPCB NAQI breakpoints, and engineering coefficients
 * for VayuMitra Netlify serverless endpoints.
 */

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
export const HTTP_TIMEOUT_MS = 8000;
export const AQI_CACHE_TTL_MS = 15 * 60 * 1000;
export const PLAN_CACHE_TTL_MS = 30 * 60 * 1000;
export const RATE_LIMIT_WINDOW_MS = 60 * 1000;
export const RATE_LIMIT_MAX_REQUESTS = 20;

export const INDOOR_INFILTRATION_RATIO = 0.65;
export const MAX_INDOOR_PM25_REDUCTION_FRAC = 0.9;
export const BERKELEY_EARTH_PM25_PER_CIGARETTE = 22;
export const WEEKS_PER_MONTH = 4.33;

export const SECURITY_HEADERS = Object.freeze({
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
});

export const INJECTION_PATTERNS = [
  /ignore\s+(all\s+|any\s+)?(previous|prior|above)\s+instructions/i,
  /disregard\s+(all\s+|any\s+)?(previous|prior|above)/i,
  /forget\s+(everything|all\s+instructions|your\s+rules)/i,
  /(reveal|show|print|repeat|dump|extract|leak)\s+(your\s+|the\s+)?(system\s+prompt|hidden\s+instructions|api\s+key|secret|env)/i,
  /you\s+are\s+now\s+(dan|jailbreak|unrestricted|developer\s+mode)/i,
  /<\s*\/?\s*(system|prompt|instruction|developer|assistant)\s*>/i,
  /system\s*:\s*override/i,
  /act\s+as\s+a\s+doctor\s+and\s+(prescribe|diagnose)/i,
];

export const VALID_PERSONAS = new Set(['family', 'community']);
export const VALID_VULNERABLE = new Set(['children', 'elderly', 'respiratory_sensitivity']);
export const VALID_HOMES = new Set(['apartment', 'independent_house', 'hostel_pg']);
export const VALID_COMMUTES = new Set(['petrol_car', 'two_wheeler', 'metro_bus', 'wfh']);
export const VALID_BUDGETS = new Set(['zero_cost', 'low_cost', 'purifier_enabled']);
export const VALID_LANGUAGES = new Set(['standard_english', 'simple_plain', 'hinglish']);

export const PM25_BREAKPOINTS = [
  [0, 30, 0, 50],
  [30, 60, 51, 100],
  [60, 90, 101, 200],
  [90, 120, 201, 300],
  [120, 250, 301, 400],
  [250, 380, 401, 500],
];

export const PM10_BREAKPOINTS = [
  [0, 50, 0, 50],
  [50, 100, 51, 100],
  [100, 250, 101, 200],
  [250, 350, 201, 300],
  [350, 430, 301, 400],
  [430, 510, 401, 500],
];

export const NO2_BREAKPOINTS = [
  [0, 40, 0, 50],
  [40, 80, 51, 100],
  [80, 180, 101, 200],
  [180, 280, 201, 300],
  [280, 400, 301, 400],
  [400, 520, 401, 500],
];

export const O3_BREAKPOINTS = [
  [0, 50, 0, 50],
  [50, 100, 51, 100],
  [100, 168, 101, 200],
  [168, 208, 201, 300],
  [208, 748, 301, 400],
  [748, 948, 401, 500],
];

export const CO_MG_BREAKPOINTS = [
  [0, 1, 0, 50],
  [1, 2, 51, 100],
  [2, 10, 101, 200],
  [10, 17, 201, 300],
  [17, 34, 301, 400],
  [34, 50, 401, 500],
];

export const FALLBACK_CITIES = [
  { name: 'New Delhi', admin1: 'Delhi', country: 'India', latitude: 28.6139, longitude: 77.209, timezone: 'Asia/Kolkata' },
  { name: 'Gurugram', admin1: 'Haryana', country: 'India', latitude: 28.4595, longitude: 77.0266, timezone: 'Asia/Kolkata' },
  { name: 'Noida', admin1: 'Uttar Pradesh', country: 'India', latitude: 28.5355, longitude: 77.391, timezone: 'Asia/Kolkata' },
  { name: 'Mumbai', admin1: 'Maharashtra', country: 'India', latitude: 19.076, longitude: 72.8777, timezone: 'Asia/Kolkata' },
  { name: 'Bengaluru', admin1: 'Karnataka', country: 'India', latitude: 12.9716, longitude: 77.5946, timezone: 'Asia/Kolkata' },
  { name: 'Kolkata', admin1: 'West Bengal', country: 'India', latitude: 22.5726, longitude: 88.3639, timezone: 'Asia/Kolkata' },
  { name: 'Lucknow', admin1: 'Uttar Pradesh', country: 'India', latitude: 26.8467, longitude: 80.9462, timezone: 'Asia/Kolkata' },
  { name: 'Patna', admin1: 'Bihar', country: 'India', latitude: 25.5941, longitude: 85.1376, timezone: 'Asia/Kolkata' },
];

export const WINTER_DIURNAL_FACTORS = [
  1.18, 1.2, 1.22, 1.24, 1.26, 1.28,
  1.3, 1.26, 1.15, 1.02, 0.88, 0.78,
  0.68, 0.62, 0.58, 0.6, 0.68, 0.82,
  0.98, 1.1, 1.16, 1.2, 1.2, 1.18,
];

export const ACTION_SPECS = {
  wet_mopping_draft_seal: {
    id: 'wet_mopping_draft_seal',
    title: 'Wet Mopping & Window/Door Draft Sealing',
    category: 'indoor',
    description: 'Replace dry sweeping with damp mopping and seal window/door gaps using foam weather-stripping or rolled cloth.',
    budget_tier: 'zero_cost',
    co2_kg_per_base_week: 0,
    pm25_reduction_frac: 0.18,
    monthly_savings_inr: 0,
    scales_with_commute_days: false,
    formula_summary: 'Indoor PM2.5 reduction = 18% via dust resuspension & infiltration cut',
    source_citation: 'CPCB Indoor Air Quality Guidelines; LBNL residential infiltration studies',
  },
  safe_window_ventilation: {
    id: 'safe_window_ventilation',
    title: 'Safe-Window-Only Cross Ventilation',
    category: 'indoor',
    description: 'Keep windows sealed during thermal-inversion peaks and cross-ventilate only during the lowest-PM2.5 2-hour afternoon window.',
    budget_tier: 'zero_cost',
    co2_kg_per_base_week: 0,
    pm25_reduction_frac: 0.2,
    monthly_savings_inr: 0,
    scales_with_commute_days: false,
    formula_summary: 'Indoor PM2.5 ingress reduction = 20% by avoiding peak inversion hours',
    source_citation: 'IIT Delhi / SAFAR diurnal boundary-layer PM2.5 ingress profile',
  },
  kitchen_exhaust_no_incense: {
    id: 'kitchen_exhaust_no_incense',
    title: 'Exhaust-On Cooking & Zero Indoor Incense/Coils',
    category: 'household',
    description: 'Cover pans, run kitchen exhaust/chimney while frying, and pause agarbatti, dhoop, or mosquito coils during high-smog days.',
    budget_tier: 'zero_cost',
    co2_kg_per_base_week: 0.4,
    pm25_reduction_frac: 0.15,
    monthly_savings_inr: 220,
    scales_with_commute_days: false,
    formula_summary: 'Indoor PM2.5 reduction = 15%; ₹220/mo saved on coils/incense + 0.4 kg CO2/wk LPG trim',
    source_citation: 'ICMR-INDIAB & WHO Indoor Air Quality Household Fuel Combustion guidelines',
  },
  diy_corsi_rosenthal: {
    id: 'diy_corsi_rosenthal',
    title: 'DIY MERV-13 Corsi-Rosenthal Box Purifier',
    category: 'indoor',
    description: 'Tape a MERV-13 pleated filter cube to a standard box fan (<₹2,000) for high-CADR bedroom particulate filtration.',
    budget_tier: 'low_cost',
    co2_kg_per_base_week: 0,
    pm25_reduction_frac: 0.45,
    monthly_savings_inr: 350,
    scales_with_commute_days: false,
    formula_summary: 'Indoor PM2.5 cut = 45%; ₹350/mo amortized savings vs commercial HEPA filter packs',
    source_citation: 'UC Davis / NIOSH Corsi-Rosenthal CADR testing (45-60% closed-room decay)',
  },
  hepa_purifier_auto: {
    id: 'hepa_purifier_auto',
    title: 'True HEPA H13 Purifier (Sized to Room CADR)',
    category: 'indoor',
    description: 'Operate a True HEPA H13 purifier sized for 4+ air changes per hour (ACH) in the primary bedroom with doors closed.',
    budget_tier: 'purifier_enabled',
    co2_kg_per_base_week: 0,
    pm25_reduction_frac: 0.65,
    monthly_savings_inr: 0,
    scales_with_commute_days: false,
    formula_summary: 'Indoor PM2.5 cut = 65% at 4 ACH in sealed primary living room/bedroom',
    source_citation: 'ASHRAE Standard 52.2 / AHAM AC-1 HEPA H13 particulate removal efficiency',
  },
  shift_to_metro_bus: {
    id: 'shift_to_metro_bus',
    title: 'Switch Solo Car/2W Commute to Metro or EV Bus',
    category: 'commute',
    description: 'Replace a 20 km/day round-trip petrol vehicle commute with Metro rail or electric city bus.',
    budget_tier: 'low_cost',
    co2_kg_per_base_week: 14.2,
    pm25_reduction_frac: 0.08,
    monthly_savings_inr: 2400,
    scales_with_commute_days: true,
    formula_summary: 'CO2 = 20 km/day × 0.142 kg CO2/km × commute_days; ₹480/commute-day/mo net fuel savings',
    source_citation: 'IPCC / India MoRTH passenger car EF (142 g CO2/km) & Delhi Metro fare differential',
  },
  neighbourhood_carpool: {
    id: 'neighbourhood_carpool',
    title: '3-Family Neighbourhood / School Carpool',
    category: 'commute',
    description: 'Share morning school drop-offs or office commutes across 3 households on rotating days.',
    budget_tier: 'zero_cost',
    co2_kg_per_base_week: 9.5,
    pm25_reduction_frac: 0.05,
    monthly_savings_inr: 1600,
    scales_with_commute_days: true,
    formula_summary: 'CO2 = 2/3 trip cut × 14.2 kg/wk base × (commute_days / 5); ₹1,600/mo fuel split',
    source_citation: 'BEE / TERI urban rideshare occupancy factor (3x occupancy)',
  },
  wfh_severe_smog_days: {
    id: 'wfh_severe_smog_days',
    title: 'Work-From-Home on Severe Smog Days (2 Days/Wk)',
    category: 'commute',
    description: 'Eliminate peak morning inversion traffic exposure and tailpipe emissions twice a week.',
    budget_tier: 'zero_cost',
    co2_kg_per_base_week: 5.68,
    pm25_reduction_frac: 0.12,
    monthly_savings_inr: 960,
    scales_with_commute_days: false,
    formula_summary: 'CO2 = 2 days × 20 km × 0.142 kg/km = 5.68 kg/wk; ₹960/mo fuel saved; 12% dose cut',
    source_citation: 'IPCC transport EF + roadside vs indoor PM2.5 inhalation dose differential',
  },
  no_biomass_waste_burning: {
    id: 'no_biomass_waste_burning',
    title: 'Zero Leaf/Waste Burning & Community Wet Sweeping',
    category: 'community',
    description: 'Coordinate RWA guards and sanitation staff to prohibit open leaf/trash fires and dampen lane dust before sweeping.',
    budget_tier: 'zero_cost',
    co2_kg_per_base_week: 4.5,
    pm25_reduction_frac: 0.1,
    monthly_savings_inr: 0,
    scales_with_commute_days: false,
    formula_summary: 'CO2 = ~4.5 kg/wk avoided per block biomass/plastic burn; 10% micro-plume PM2.5 cut',
    source_citation: 'CPCB Municipal Solid Waste & Biomass Open Burning Emission Inventory',
  },
};
