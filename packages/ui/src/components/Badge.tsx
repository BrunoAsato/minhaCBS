export function Badge({ children, tone = "default" }: { children: string; tone?: "default" | "ok" | "warn" | "err" }) {
  const tones = {
    default: "bg-slate-800 text-slate-200",
    ok: "bg-emerald-900/60 text-emerald-200",
    warn: "bg-amber-900/50 text-amber-200",
    err: "bg-red-900/50 text-red-200",
  };
  return (
    <span className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}