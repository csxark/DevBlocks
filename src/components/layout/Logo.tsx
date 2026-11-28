export function LogoMark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect x="3" y="3" width="12" height="12" rx="3" className="fill-primary" />
      <rect x="17" y="3" width="12" height="12" rx="3" className="fill-brand-slate" />
      <rect x="3" y="17" width="12" height="12" rx="3" className="fill-brand-slate" />
      <rect x="17" y="17" width="12" height="12" rx="3" className="fill-foreground" />
    </svg>
  );
}
