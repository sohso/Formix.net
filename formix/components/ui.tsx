import type { ReactNode } from 'react';

export function Field({ label, error, hint, optional, children }: { label: string; error?: string; hint?: string; optional?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label">
        {label} {optional && <span className="font-normal text-mist">({optional})</span>}
      </span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-mist">{hint}</span>}
      {error && (
        <span role="alert" className="mt-1 block text-xs text-red-400">
          {error}
        </span>
      )}
    </label>
  );
}

export function Spinner({ className = 'h-4 w-4' }: { className?: string }) {
  return <span aria-hidden className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} />;
}
