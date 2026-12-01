import type { ReactNode } from "react";

export function Card({
  title,
  subtitle,
  children,
  className = "",
}: {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-line/80 bg-panel/70 p-5 shadow-[0_24px_48px_-28px_rgb(0_0_0_/_0.7)] ring-1 ring-white/5 backdrop-blur-sm ${className}`}
    >
      {(title || subtitle) && (
        <header className="mb-4">
          {title && <h2 className="text-lg font-semibold tracking-tight text-fg">{title}</h2>}
          {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
        </header>
      )}
      {children}
    </section>
  );
}
