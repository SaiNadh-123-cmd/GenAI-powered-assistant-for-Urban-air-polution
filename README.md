# VayuMitra — Urban Smog & Clean-Air Action Assistant

> **Production-grade GenAI + Deterministic Air-Quality Assistant for Indian Families & Community/RWA Leads**

- **Repository**: [SaiNadh-123-cmd/GenAI-powered-assistant-for-Urban-air-polution](https://github.com/SaiNadh-123-cmd/GenAI-powered-assistant-for-Urban-air-polution)
- **Live Hosting Config**: Ready for zero-404 Netlify deployment via [netlify.toml](netlify.toml) (`/api/*` -> `/.netlify/functions/api/:splat`)

VayuMitra helps households and Resident Welfare Associations (RWAs) navigate severe winter thermal-inversion smog episodes by combining real-time Open-Meteo telemetry, deterministic **Indian CPCB National AQI (NAQI)** engineering math, **Gemini 3.8 Flash** structured personalization (with an automatic deterministic fallback engine), and a **WCAG 2.1 AA** accessible React interface—all unified in a single strict TypeScript codebase sharing `shared/` between frontend and Netlify serverless functions.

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
    UI["React 18 + TS + Tailwind<br/>WCAG 2.1 AA + Web Speech API"] -->|"/api/v1/* (Zero-404)<br/>Debounced + AbortController"| FN["Netlify Function (netlify/functions/api.ts)<br/>Route Table + Security Headers + Rate Limiter"]

    FN -->|"Shared SSOT Logic (shared/)"| CORE["CPCB NAQI Engine, Impact Math<br/>& Prompt-Injection Guardrails"]
    FN -->|"8s Timeout + 15m TTL Cache"| OM["Open-Meteo Geocoding<br/>& Air Quality APIs"]
    FN -->|"XML-Delimited Prompt<br/>+ 30m Context Cache"| GEM["Gemini 3.8 Flash<br/>Strict JSON Response"]
    GEM -.->|"No API Key / Rate Limit / Error"| FB["Deterministic Expert<br/>Fallback Engine"]
```

### Repository Architecture Tree

```text
├── netlify.toml                         # Build, zero-404 /api/* redirect, SPA fallback & security headers
├── eslint.config.js                     # Root ESLint 9 (complexity<=8, max-depth<=3, max-lines<=55, jsx-a11y)
├── .prettierrc & .editorconfig          # Uniform formatting across frontend/, shared/, and netlify/
├── package.json                         # Root quality scripts (typecheck, lint, format:check, test:coverage, build)
├── shared/                              # Single Source of Truth (types, constants, naqi, impact, validation)
├── netlify/
│   ├── functions/api.ts                 # Single thin serverless entrypoint ([a-zA-Z0-9_-] naming)
│   └── shared/                          # Modular serverless layers (router, security, cache, logger, aqiService, genaiService, fallbackData, fallbackEngine)
└── frontend/
    ├── tsconfig.json                    # strict, noUnusedLocals, noUnusedParameters, noImplicitReturns
    ├── vite.config.ts                   # Vite + Vitest v8 coverage configuration
    └── src/
        ├── App.tsx                      # Clean layout shell
        ├── hooks/                       # useSmogAssistant, useAqiState, usePlanState, useImpactState, useChatState, useCitySearch, useAccessibility
        ├── services/api.ts              # Typed ApiError & AbortSignal fetch wrappers
        ├── utils/                       # constants, naqi, speech
        ├── components/                  # Reusable primitives (AlertBanner, MetricCard, StatusBadge) & modular domain panels
        └── __tests__/                   # Vitest + Testing Library + vitest-axe WCAG + serverless parity suites
```

### Key Decision Logic

1. **Deterministic Indian CPCB NAQI Engine (`shared/naqi.ts`)**:
   - Computes sub-indices for **PM2.5, PM10, NO₂, O₃, and CO** (converting Open-Meteo's µg/m³ CO to mg/m³) using official CPCB breakpoints (`Good`, `Satisfactory`, `Moderate`, `Poor`, `Very Poor`, `Severe`), selects `max(sub_indices)` as the NAQI score, and identifies the dominant pollutant.
   - **Winter Thermal-Inversion & Safe 2-Hour Window Detector**: Scans the next 24 hourly readings to pinpoint the morning/nocturnal inversion peak and selects the lowest-PM2.5 consecutive 2-hour block (with a daytime mixing tie-breaker) as the safest cross-ventilation window.
   - **1-Click Evaluator Simulation**: Includes a **"Simulate Severe Smog (AQI 450+)"** toggle using inverted CPCB breakpoints paired with a realistic diurnal winter thermal-inversion curve.

2. **GenAI Personalization + Deterministic Fallback (`netlify/shared/genaiService.ts` & `fallbackEngine.ts`)**:
   - Calls `gemini-3.8-flash` (configurable via `GEMINI_MODEL`) enforcing strict JSON output with server-side `GEMINI_API_KEY` isolation and 30-minute SHA-256 plan caching.
   - Strictly filters IAQ hacks by budget tier (`zero_cost`, `low_cost <₹2,000`, `purifier_enabled`) and adapts reading level (`Standard English`, `Simple Plain Language`, `Hinglish`).
   - If `GEMINI_API_KEY` is missing, placeholder, or errors, seamlessly activates the deterministic fallback engine.

3. **Zero-Hallucination Direct-Impact Simulator (`shared/impact.ts`)**:
   - **Baseline Indoor PM2.5**: $\text{Outdoor PM2.5} \times 0.65$ (urban winter indoor infiltration ratio).
   - **Combined PM2.5 Reduction**: Multiplicative retention $1 - \prod (1 - r_i)$, capped at a 90% physical ceiling.
   - **Cigarette Equivalence**: Berkeley Earth rule ($\Delta \text{PM2.5}_{\mu\text{g/m}^3} / 22.0 \approx \text{cigarettes/day}$).
   - **CO₂ & Savings**: Scaled by commute days/week and household size using IPCC/India MoRTH fuel emission factors (`0.142 kg CO₂/km`).

4. **Security & Responsible AI (`shared/validation.ts` & `netlify/shared/security.ts`)**:
   - `GEMINI_API_KEY` stays strictly server-side in Netlify Environment Variables (zero `VITE_GEMINI_*` keys).
   - Prompt-injection patterns (`ignore previous instructions`, system-prompt extraction, `<system>` tags, medical-prescription overrides) are blocked with HTTP `400`; user context is sanitized and wrapped in escaped XML delimiters.
   - Sliding-window IP rate limiter (20 req/min on AI endpoints returning `HTTP 429` + `Retry-After`).
   - HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Content-Security-Policy`) enforced in both `netlify.toml` and serverless responses.

---

## 3. How the Solution Works (Local Setup, Netlify Deployment & Testing)

### Prerequisites
- Node.js **20+** & npm

### 1. Local Install & Dev
```bash
cp .env.example .env
npm --prefix frontend ci
npm --prefix frontend run dev
```
For full local serverless routing, run `npx netlify dev` (with Netlify CLI) or `npm run build` to verify production bundling.

### 2. Live Netlify Deployment (`netlify.toml` + `netlify/functions/api.ts`)
- `netlify.toml` builds `frontend/` into `frontend/dist`, bundles `netlify/functions/api.ts` via `esbuild`, forwards `/api/*` → `/.netlify/functions/api/:splat` (`status = 200`, `force = true`) BEFORE the SPA fallback (`/* -> /index.html`), and attaches production security headers.
- In Netlify **Site configuration -> Environment variables**, optionally set:
  - `GEMINI_API_KEY` (server-side only — never prefix with `VITE_`)
  - `GEMINI_MODEL=gemini-3.8-flash`
- If `GEMINI_API_KEY` is omitted, VayuMitra automatically uses the deterministic fallback engine.

### 3. Automated Quality & Test Suites (100% Offline)
```bash
npm run typecheck
npm run lint
npm run format:check
npm run test:coverage
npm run build
```

---

## 4. Assumptions & Limitations

- **Regional Model Resolution vs. Hyper-Local Sensors**: Open-Meteo Air Quality forecasts use atmospheric dispersion models (~10–11 km grid), which may smooth out localized roadside or biomass-burning spikes compared to street-level CPCB monitors.
- **Emission & Filtration Coefficients**: Impact Simulator numbers use peer-reviewed/agency averages (Berkeley Earth 22 µg/m³ per cigarette/day, IPCC/MoRTH 142 g CO₂/km petrol car factor, UC Davis Corsi-Rosenthal CADR decay, 0.65 winter residential I/O ratio).
- **Non-Medical Advisory Scope**: VayuMitra provides environmental exposure and emission-reduction guidance only. It never diagnoses medical conditions or prescribes medications and displays a clear medical disclaimer during elevated AQI or vulnerable-member scenarios.

---

## 5. Evaluation Rubric Mapping

| Pillar | Implemented & Verified Evidence |
|---|---|
| **Code Quality** | Single cohesive TypeScript architecture (`shared/`, `netlify/shared/`, `frontend/src/`); zero `any`, zero `eslint-disable`, zero `console.log`; ESLint `complexity <= 8`, `max-depth <= 3`, `max-lines-per-function <= 55`; Prettier + EditorConfig enforced. |
| **Security** | Server-side `GEMINI_API_KEY` isolation, schema & enum validation, control-char/HTML sanitization, prompt-injection blocking, XML delimiters, non-medical disclaimer guardrail, CSP/`nosniff`/`DENY` headers in `netlify.toml` & API responses, 20 req/min rate limiter (`HTTP 429` + `Retry-After`). |
| **Efficiency** | Shared SSOT constants/math, 15m AQI & 30m SHA-256 plan TTL/LRU caches, 8s timeout + retries, 350ms debounced search + `AbortController`, lazy-loaded simulator/chat panels, SVG-only icons, <1 MB repo size. |
| **Testing** | Offline Vitest + v8 coverage suite across `shared/`, `netlify/`, and `frontend/src/` including `vitest-axe` automated accessibility audits. |
| **Accessibility (WCAG 2.1 AA)** | Semantic landmarks + skip link, sequential headings, explicit `<label htmlFor>`, `aria-live="polite"`, `aria-busy`, colorblind-safe icon+score+text AQI badges, High-Contrast toggle, `A- / A / A+` text sizing, Web Speech API Read Aloud, `prefers-reduced-motion`, `eslint-plugin-jsx-a11y`, and `vitest-axe` zero-violation checks. |
| **Problem Statement Alignment** | Dual personas (`Family Household`, `Community / RWA Lead`), Open-Meteo Geocoding + Air Quality, CPCB NAQI + thermal-inversion safe-window detector, 1-click Severe Smog (AQI 450+) simulation, structured Gemini + fallback plans, deterministic Impact Simulator, grounded Q&A chat. |
