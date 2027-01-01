export default function Loading() {
  return (
    <main className="page status-page" aria-busy="true" aria-live="polite">
      <div className="skeleton-brand" />
      <div className="skeleton-line wide" />
      <div className="kpis">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="kpi skeleton-card" />)}
      </div>
      <p className="empty">Loading records…</p>
    </main>
  );
}
