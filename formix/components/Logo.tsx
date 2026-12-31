// Mark: a stylised F built from stacked extrusion layers; the top layer is the one "being printed".
const ROWS = [22, 22, 8, 15, 15, 8, 8];
export function LogoMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 22 30" className={className} aria-hidden fill="currentColor">
      {ROWS.map((w, i) => (
        <rect key={i} x="0" y={i * 4.5} width={w} height="3" rx="0.8" className={i === 0 ? 'fill-accent' : ''} />
      ))}
    </svg>
  );
}
export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`} dir="ltr">
      <LogoMark />
      <span className="text-xl font-semibold tracking-tight">Formix</span>
    </span>
  );
}
