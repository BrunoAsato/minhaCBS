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
                    ? "bg-emerald-600 text-white"
                    : active
                      ? "bg-brand-600 text-white ring-4 ring-brand-500/25"
                      : "border border-slate-700 bg-slate-900 text-slate-500"
                }`}
                aria-current={active ? "step" : undefined}
              >
                {done ? "✓" : step.id}
              </span>
              {index < steps.length - 1 && (
                <span
                  className={`hidden h-px flex-1 sm:block ${
                    done ? "bg-emerald-600/50" : "bg-slate-800"
                  }`}
                />
              )}
              <div className="min-w-0 sm:hidden">
                <p
                  className={`truncate text-sm font-medium ${
                    active ? "text-white" : "text-slate-500"
                  }`}
                >
                  {step.title}
                </p>
              </div>
            </div>
            <p
              className={`hidden truncate text-xs sm:block ${
                active ? "font-medium text-slate-200" : "text-slate-500"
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