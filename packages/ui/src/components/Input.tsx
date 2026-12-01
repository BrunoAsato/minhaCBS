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
        className={`control ${
          error ? "border-red-500/70 focus:border-red-400" : ""
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}
