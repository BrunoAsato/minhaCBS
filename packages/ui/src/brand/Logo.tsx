import { useId } from "react";

const markSize = {
  sm: "size-7",
  md: "size-9",
  lg: "size-14",
  xl: "size-[4.5rem]",
} as const;

const wordSize = {
  sm: "text-sm",
  md: "text-lg",
  lg: "text-2xl",
  xl: "text-4xl",
} as const;

export function LogoMark({
  className = "",
  size = "md",
  title = "minhaCBS",
}: {
  className?: string;
  size?: keyof typeof markSize;
  title?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const bg = `cbs-bg-${uid}`;
  const arc = `cbs-arc-${uid}`;

  return (
    <svg
      viewBox="0 0 40 40"
      className={`shrink-0 ${markSize[size]} ${className}`}
      role="img"
      aria-label={title}
    >
      <defs>
        <linearGradient id={bg} x1="6" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1A4650" />
          <stop offset="1" stopColor="#0B242C" />
        </linearGradient>
        <linearGradient id={arc} x1="8" y1="8" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#5EEAD4" />
          <stop offset="1" stopColor="#1A9B88" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill={`url(#${bg})`} />
      <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="10.25" fill="none" stroke="#D4A84B" strokeOpacity="0.35" />
      <path
        d="M28.2 12.6a11.2 11.2 0 1 0 0 14.8"
        fill="none"
        stroke={`url(#${arc})`}
        strokeWidth="3.15"
        strokeLinecap="round"
      />
      <rect x="18.35" y="10.5" width="3.3" height="19" rx="1.65" fill="#D4A84B" />
    </svg>
  );
}

export function Wordmark({
  className = "",
  size = "md",
}: {
  className?: string;
  size?: keyof typeof wordSize;
}) {
  return (
    <span className={`inline-flex items-baseline tracking-tight ${wordSize[size]} ${className}`}>
      <span className="font-semibold text-fg">minha</span>
      <span className="font-extrabold tracking-[0.06em] text-gold-500">CBS</span>
    </span>
  );
}

export function BrandLockup({
  size = "md",
  subtitle,
  className = "",
}: {
  size?: keyof typeof markSize;
  subtitle?: string;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} />
      <div className="min-w-0 leading-tight">
        <Wordmark size={size === "xl" ? "lg" : size === "lg" ? "md" : size} />
        {subtitle && (
          <p className="truncate text-[11px] font-medium tracking-wide text-muted">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
