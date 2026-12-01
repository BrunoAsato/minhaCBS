import type { ReactNode } from "react";

const tones = {
  info: "border-sky-500/30 bg-sky-500/10 text-sky-100",
  warn: "border-amber-500/30 bg-amber-500/10 text-amber-100",
  error: "border-red-500/30 bg-red-500/10 text-red-100",
  success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-100",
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
      {title && <p className="mb-1 font-semibold">{title}</p>}
      <div className="text-slate-200/90 [&_code]:rounded bg-black/20 px-1">
        {children}
      </div>
    </div>
  );
}