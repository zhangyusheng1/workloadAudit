export function App() {
  return (
    <main className="app-shell">
      <section className="hero">
        <p className="eyebrow">Harness Demo Skeleton</p>
        <h1>Workload Audit Adjustment Tool</h1>
        <p className="lead">
          Project skeleton is ready. Next implementation steps will fill upload,
          transformation, validation, and review flows inside this structure.
        </p>
      </section>

      <section className="grid">
        <article className="card">
          <h2>Upload Pipeline</h2>
          <p>Placeholder for file ingestion, parsing, and normalization.</p>
        </article>
        <article className="card">
          <h2>Rule Engine</h2>
          <p>Placeholder for sentence template adjustment and sensitive-term controls.</p>
        </article>
        <article className="card">
          <h2>Review Console</h2>
          <p>Placeholder for duplicate-rate checks, diff view, and export flow.</p>
        </article>
        <article className="card">
          <h2>Harness Panels</h2>
          <p>Placeholder for architecture, plans, specs, and quality visibility.</p>
        </article>
      </section>
    </main>
  );
}
