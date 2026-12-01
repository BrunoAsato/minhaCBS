export function Stepper({
  steps,
  current,
}: {
  steps: { id: number; title: string }[];
  current: number;
}) {
  return (
    <ol className="flex flex-wrap gap-2 sm:gap-0">
      {steps.map((step, index) => {
        const done = current > step.id;
        const active = current === step.id;
        return (
          <li
            key={step.id}
            className="flex min-w-0 flex-1 items-center gap-2 sm:flex-col sm:items-start sm:gap-1"
          >
            <div className="flex w-full items-center gap-2">
              <span
                className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                  done
                    ? "bg-gold-500 text-ink"
                    : active
                      ? "bg-brand-600 text-white ring-4 ring-brand-500/25"
                      : "border border-line bg-ink-2 text-muted"
                }`}
                aria-current={active ? "step" : undefined}
              >
                {done ? "✓" : step.id}
              </span>
              {index < steps.length - 1 && (
                <span
                  className={`hidden h-px flex-1 sm:block ${
                    done ? "bg-gold-500/50" : "bg-line"
                  }`}
                />
              )}
              <div className="min-w-0 sm:hidden">
                <p
                  className={`truncate text-sm font-medium ${
                    active ? "text-fg" : "text-muted"
                  }`}
                >
                  {step.title}
                </p>
              </div>
            </div>
            <p
              className={`hidden truncate text-xs sm:block ${
                active ? "font-medium text-fg" : "text-muted"
              }`}
            >
              {step.title}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
