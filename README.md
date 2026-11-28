# VayuMitra — Urban Smog & Clean-Air Action Assistant

> **Production-grade GenAI + Deterministic Air-Quality Assistant for Indian Families & Community/RWA Leads**

- **Live Netlify Demo**: `[https://<your-vayumitra-site>.netlify.app](https://<your-vayumitra-site>.netlify.app)` *(replace with your deployed Netlify URL)*
- **Demo Video**: `[Watch 2-Minute Walkthrough](https://<your-demo-video-link>)` *(replace with your demo video link)*

VayuMitra helps households and Resident Welfare Associations (RWAs) navigate severe winter thermal-inversion smog episodes by combining real-time Open-Meteo telemetry, deterministic **Indian CPCB National AQI (NAQI)** engineering math, **Gemini 3.8 Flash** structured personalization (with an automatic deterministic fallback engine), and a **WCAG 2.1 AA** accessible React interface.

---

## 1. Chosen Vertical & Target Personas

- **Vertical**: Urban Winter Smog & Air Pollution Mitigation (South Asian urban inversion episodes, PM2.5 / PM10 / NO₂ / O₃ / CO).
- **Selectable Personas**:
  1. **Family Household**: Tailors daily time-blocked routines, budget-filtered Indoor Air Quality (IAQ) interventions, and commute/household swaps around vulnerable members (children, elderly, respiratory sensitivity) and dwelling type (apartment, independent house, hostel/PG).
  2. **Community / RWA Lead**: Generates actionable block-level coordination tools including a **Neighbourhood Carpool plan**, **School Recess Advisory**, and a ready-to-copy **Dust-Suppression & No-Open-Burning Notice**.

---

## 2. Approach, System Architecture & Decision Logic

### System Architecture

```mermaid
flowchart LR
    UI["React 18 + TS + Tailwind<br/>WCAG 2.1 AA + Speech API"] -->|"/api/v1/* (Zero-404)<br/>Debounced + AbortController"| GW{"Runtime Gateway<br/>Netlify Function or FastAPI"}

    GW -->|"Parallel Async<br/>8s Timeout + 15m TTL Cache"| OM["Open-Meteo Geocoding<br/>& Air Quality APIs"]
    GW -->|"Deterministic Breakpoints"| NAQI["Indian CPCB NAQI Engine<br/>& Safe 2-Hr Window Detector"]
    GW -->|"Deterministic Formulas<br/>Zero Hallucinated Math"| IMP["Direct-Impact Simulator<br/>CO2, PM2.5, Cigs, INR"]

    GW -->|"XML-Delimited Prompt<br/>+ 30m Context Cache"| GEM["Gemini 3.8 Flash<br/>Strict JSON Schema"]
    GEM -.->|"No API Key / Rate Limit / Error"| FB["Deterministic Expert<br/>Fallback Engine"]
```

### Repository Architecture Tree

```text
├── netlify.toml                         # Build, zero-404 /api/* redirect, SPA fallback & security headers
├── netlify/
│   ├── functions/api.mjs                # Single top-level Netlify serverless entrypoint
│   └── shared/                          # Modular serverless domain logic (constants, security, NAQI, impact, fallback, gemini, router)
├── backend/
│   ├── pyproject.toml                   # Pytest + Ruff (mccabe max-complexity=10) config
│   ├── app/
│   │   ├── main.py                      # FastAPI app, strict CORS & exception handlers
│   │   ├── api/routes.py                # /api/v1 endpoints & sliding-window rate limiter
│   │   ├── core/                        # config.py, constants.py, cache.py, security.py
│   │   ├── models/schemas.py            # Strict Pydantic v2 input/output schemas
│   │   └── services/                    # aqi_service.py, naqi_calculator.py, impact_catalog.py, impact_calculator.py, genai_service.py, fallback_engine.py
│   └── tests/                           # Offline unit & API tests (pytest + coverage)
└── frontend/
    ├── eslint.config.js                 # ESLint + strict TS + react-hooks + jsx-a11y
    ├── tsconfig.json                    # strict, noUnusedLocals, noUnusedParameters, noImplicitReturns
    └── src/
        ├── App.tsx                      # Clean layout shell with lazy secondary panels
        ├── hooks/                       # useSmogAssistant.ts, useCitySearch.ts, useAccessibility.ts
        ├── services/api.ts              # Typed ApiError & AbortSignal fetch wrappers
        ├── utils/                       # constants.ts, naqi.ts, speech.ts
        ├── components/                  # Header, AccessibilityToolbar, LocationIntake, SimulationOverrideCard, ProfileForm, SmogDashboard, HourlyForecastChart, ActionPlanPanel, CommunityToolkitCard, ImpactSimulator, ImpactMetricsGrid, ImpactMethodologyDrawer, SmogChat, Footer
        └── __tests__/                   # Vitest + Testing Library + vitest-axe WCAG suites
```

### Key Decision Logic

1. **Deterministic Indian CPCB NAQI Engine (`backend/app/services/aqi_service.py` & `netlify/functions/api.mjs`)**:
   - Computes sub-indices for **PM2.5, PM10, NO₂, O₃, and CO** (converting Open-Meteo's µg/m³ CO to mg/m³) using official CPCB breakpoints (`Good`, `Satisfactory`, `Moderate`, `Poor`, `Very Poor`, `Severe`), selects `max(sub_indices)` as the NAQI score, and identifies the dominant pollutant.
   - **Winter Thermal-Inversion & Safe 2-Hour Window Detector**: Scans the next 24 hourly readings to pinpoint the morning/nocturnal inversion peak and selects the lowest-PM2.5 consecutive 2-hour block (with a daytime mixing tie-breaker) as the safest cross-ventilation window.
   - **1-Click Evaluator Simulation**: Includes a **"Simulate Severe Smog (AQI 450+)"** button plus fine-grained NAQI slider using inverted CPCB breakpoints paired with a realistic diurnal winter thermal-inversion curve.

2. **GenAI Personalization + Deterministic Fallback (`genai_service.py` & `fallback_engine.py`)**:
   - Uses `from google import genai` (`gemini-3.8-flash`, configurable via `GEMINI_MODEL`) with strict Pydantic `response_schema` JSON enforcement (`ActionPlanContent`).
   - Strictly filters IAQ hacks by budget tier (`zero_cost`, `low_cost <₹2,000`, `purifier_enabled`) and adapts language/reading level (`Standard English`, `Simple Plain Language`, `Hinglish`).
   - If `GEMINI_API_KEY` is missing, placeholder, invalid, or rate-limited, automatically falls back to the deterministic expert engine so the UI and tests never crash.

3. **Zero-Hallucination Direct-Impact Simulator (`impact_calculator.py`)**:
   - All CO₂, PM2.5, cigarette-equivalent, and monthly ₹ savings are calculated deterministically—never generated by an LLM:
     - **Baseline Indoor PM2.5**: $\text{Outdoor PM2.5} \times 0.65$ (urban winter indoor infiltration ratio).
     - **Combined PM2.5 Reduction**: Multiplicative retention $1 - \prod (1 - r_i)$, capped at a realistic 90% physical ceiling.
     - **Cigarette Equivalence**: Berkeley Earth rule ($\Delta \text{PM2.5}_{\mu\text{g/m}^3} / 22.0 \approx \text{cigarettes/day}$).
     - **CO₂ & Savings**: Scaled by commute days/week and household size using IPCC/India MoRTH fuel emission factors (0.142 kg CO₂/km).

4. **Security & Responsible AI**:
   - `GEMINI_API_KEY` stays strictly server-side (`.env` locally, Netlify Environment Variables in production; zero `VITE_GEMINI_*` client keys).
   - Prompt-injection patterns (`ignore previous instructions`, system-prompt extraction, `<system>` tags, medical-prescription overrides) are blocked with HTTP `400`; user context is sanitized and wrapped in escaped XML delimiters.
   - Sliding-window IP rate limiter (20 req/min on AI endpoints returning `HTTP 429` + `Retry-After`).
   - Strict CORS + HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Content-Security-Policy`) enforced in both FastAPI middleware and `netlify.toml`.

---

## 3. How the Solution Works (Local Setup, Netlify Deployment & Testing)

### Prerequisites
- Python **3.11+**
- Node.js **20+** & npm

### 1. Environment Setup
```bash
cp .env.example .env
# Optional: set GEMINI_API_KEY in .env (leave blank to run in deterministic fallback mode)
```

### 2. Run Locally (FastAPI Backend + React Frontend)
```bash
# Terminal 1: FastAPI Backend
cd backend
python -m venv .venv
.\.venv\Scripts\activate   # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Terminal 2: React Frontend (Vite proxies /api/* -> localhost:8000)
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Backend Swagger docs: `http://localhost:8000/docs`.

### 3. Live Netlify Deployment (`netlify.toml` + `netlify/functions/api.mjs`)
- `netlify.toml` builds `frontend/` into `frontend/dist`, bundles `netlify/functions/api.mjs` (zero external dependencies, full parity with FastAPI routes), forwards `/api/*` to `/.netlify/functions/api/:splat` (`status = 200`, `force = true`) BEFORE the SPA fallback (`/* -> /index.html`), and attaches production security headers.
- In Netlify **Site configuration -> Environment variables**, optionally add:
  - `GEMINI_API_KEY` (server-side only — never prefix with `VITE_`)
  - `GEMINI_MODEL=gemini-3.8-flash`
- If `GEMINI_API_KEY` is omitted, the Netlify Function seamlessly serves the deterministic expert fallback engine with zero errors.

### 4. Run Automated Quality & Test Suites (100% Offline)
```bash
# Backend lint, tests & coverage
cd backend
ruff check .
pytest --cov=app --cov-report=term-missing -v

# Frontend TypeScript check, ESLint + jsx-a11y, production build, and Vitest + vitest-axe
cd ../frontend
npx tsc --noEmit
npm run lint
npm run build
npm test
```

---

## 4. Assumptions & Limitations

- **Regional Model Resolution vs. Hyper-Local Sensors**: Open-Meteo Air Quality forecasts use atmospheric dispersion models (~10–11 km grid), which may smooth out localized roadside, construction-site, or biomass-burning spikes compared to a street-level CPCB/CAAQMS monitor.
- **Emission & Filtration Coefficients**: Impact Simulator numbers use peer-reviewed/agency averages (Berkeley Earth 22 µg/m³ per cigarette/day, IPCC/MoRTH 142 g CO₂/km petrol car factor, UC Davis Corsi-Rosenthal CADR decay, 0.65 winter residential I/O ratio) rather than real-time home sensor readings.
- **Non-Medical Advisory Scope**: VayuMitra provides environmental exposure and emission-reduction guidance only. It never diagnoses medical conditions or prescribes medications and displays a clear medical disclaimer during elevated AQI or vulnerable-member scenarios.

---

## 5. Evaluation Rubric Mapping

| Pillar | Implemented & Verified Evidence |
|---|---|
| **Code Quality** | Modular `backend/app/{core,models,services,api}`, `frontend/src/{types,services,hooks,components,utils}`, and `netlify/functions/api.mjs`; Python type hints & docstrings; TypeScript `strict: true` with zero `any`; `ruff check .` and ESLint clean. |
| **Security** | Server-side `GEMINI_API_KEY` isolation, Pydantic & input validation, HTML/control-char sanitization, prompt-injection blocking, XML delimiters, non-medical disclaimer guardrail, CSP/`nosniff`/`DENY` headers in FastAPI & `netlify.toml`, strict CORS, 20 req/min sliding-window rate limiter (`HTTP 429` + `Retry-After`), zero `dangerouslySetInnerHTML`/`eval`. |
| **Efficiency** | `asyncio.gather` concurrent fetching with 8s timeout + retries, 15m AQI & 30m SHA-256 plan TTL/LRU caches, compact JSON telemetry prompts, 350ms debounced search + `AbortController`, lazy-loaded simulator/chat panels, SVG-only icons, strict `.gitignore` (<1 MB repo size). |
| **Testing** | Offline `pytest` suite (`test_aqi_service.py`, `test_impact_calculator.py`, `test_security.py`, `test_api_routes.py`) + offline `vitest` & `vitest-axe` suite (`App.test.tsx`, `ImpactSimulator.test.tsx`, `accessibility.test.tsx`, `netlifyFunction.test.ts`). |
| **Accessibility (WCAG 2.1 AA)** | Semantic landmarks + skip link, sequential headings, explicit `<label htmlFor>`, `aria-live="polite"`, `aria-busy`, colorblind-safe icon+score+text AQI badges, High-Contrast toggle, `A- / A / A+` text sizing, Web Speech API Read Aloud, `prefers-reduced-motion`, `eslint-plugin-jsx-a11y`, and `vitest-axe` zero-violation check. |
| **Problem Statement Alignment** | Dual personas (`Family Household`, `Community / RWA Lead`), Open-Meteo Geocoding + Air Quality, CPCB NAQI + thermal-inversion safe-window detector, 1-click Severe Smog (AQI 450+) simulation, structured Gemini + fallback plans, deterministic Impact Simulator, grounded Q&A chat. |
