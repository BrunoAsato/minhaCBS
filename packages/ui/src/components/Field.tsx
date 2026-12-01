import type { ReactNode } from "react";

export function Field({
  label,
  htmlFor,
  children,
  required,
  hint,
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
  required?: boolean;
  hint?: string;
}) {
  return (
    <label className="block text-sm text-fg/90" htmlFor={htmlFor}>
      <span className="mb-1.5 flex flex-wrap items-center gap-1 font-medium">
        {label}
        {required && (
          <span className="text-gold-500" aria-hidden>
            *
          </span>
        )}
        {hint && (
          <span className="w-full text-xs font-normal text-muted">{hint}</span>
        )}
      </span>
      {children}
    </label>
  );
}
