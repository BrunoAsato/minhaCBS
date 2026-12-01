import type { InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  hint?: string;
  error?: string;
}

export function Input({
  className = "",
  hint,
  error,
  id,
  ...props
}: InputProps) {
  return (
    <div className="space-y-1">
      <input
        id={id}
        className={`w-full rounded-lg border bg-slate-950/80 px-3 py-2.5 text-sm text-slate-100 shadow-inner transition placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500/40 disabled:opacity-50 ${
          error ? "border-red-500/60" : "border-slate-700 hover:border-slate-600"
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
      {hint && !error && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}