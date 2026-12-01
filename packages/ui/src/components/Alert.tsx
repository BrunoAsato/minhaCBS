import type { ReactNode } from "react";

const tones = {
  info: "border-brand-500/30 bg-brand-500/10 text-brand-50",
  warn: "border-gold-500/35 bg-gold-600/10 text-gold-300",
  error: "border-red-500/30 bg-red-500/10 text-red-100",
  success: "border-brand-400/30 bg-brand-500/10 text-brand-100",
};

export function Alert({
  tone = "info",
  title,
  children,
}: {
  tone?: keyof typeof tones;
  title?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="alert"
      className={`rounded-xl border px-4 py-3 text-sm ${tones[tone]}`}
    >
      {title && <p className="mb-1 font-semibold tracking-tight">{title}</p>}
      <div className="text-fg/85 [&_code]:rounded [&_code]:bg-ink/40 [&_code]:px-1 [&_code]:font-mono [&_code]:text-xs">
        {children}
      </div>
    </div>
  );
}
