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
    <label className="block text-sm text-slate-300" htmlFor={htmlFor}>
      <span className="mb-1.5 flex flex-wrap items-center gap-1 font-medium">
        {label}
        {required && <span className="text-brand-400">*</span>}
        {hint && (
          <span className="w-full text-xs font-normal text-slate-500">{hint}</span>
        )}
      </span>
      {children}
    </label>
  );
}