export function LoadingSkeleton({ label, variant = "list" }: {
  label: string;
  variant?: "list" | "messages";
}) {
  return <div className={"nx-skeleton nx-skeleton-" + variant} role="status" aria-label={label}>
    <span className="nx-sr-only">{label}</span>
    {Array.from({ length: 3 }, (_, index) => <div className="nx-skeleton-row" key={index} aria-hidden="true">
      <i/><div><b/><b/></div>
    </div>)}
  </div>;
}
