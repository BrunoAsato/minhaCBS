export function Badge({
  children,
  tone = "default",
}: {
  children: string;
  tone?: "default" | "ok" | "warn" | "err";
}) {
  const tones = {
    default: "border-line bg-ink-2 text-muted",
    ok: "border-brand-700/40 bg-brand-900/50 text-brand-200",
    warn: "border-gold-600/40 bg-gold-700/20 text-gold-300",
    err: "border-red-500/30 bg-red-950/50 text-red-200",
  };
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
