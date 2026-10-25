export function ListPlaceholder({ label }: { label: string }) {
  return (
    <div className="list-placeholder" role="status" aria-label={label}>
      <span className="sr-only">{label}</span>
      {[0, 1, 2].map((row) => (
        <div key={row} className="placeholder-row" aria-hidden="true">
          <span className="placeholder-avatar" />
          <span className="placeholder-copy">
            <span />
            <span />
          </span>
          <span className="placeholder-action" />
        </div>
      ))}
    </div>
  );
}
