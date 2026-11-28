/** Semantic footer documenting telemetry provenance and non-medical advisory scope. */
export function Footer() {
  return (
    <footer className="mt-10 border-t border-slate-200 bg-white py-6 text-xs text-slate-600 hc-surface hc-muted">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p>
          <strong>VayuMitra</strong> — Urban Smog &amp; Clean-Air Action Assistant. Air telemetry
          via Open-Meteo; NAQI breakpoints per Indian CPCB; cigarette equivalence per Berkeley Earth
          (22 µg/m³ PM2.5 ≈ 1 cigarette/day).
        </p>
        <p className="shrink-0">
          Environmental guidance only — not a substitute for professional medical care.
        </p>
      </div>
    </footer>
  );
}
