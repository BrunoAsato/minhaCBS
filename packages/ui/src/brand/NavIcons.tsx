import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

function IconBase({ children, className = "", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`size-4 shrink-0 ${className}`}
      aria-hidden
      {...props}
    >
      {children}
    </svg>
  );
}

export function IconHome(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5.5v-6h-3v6H5a1 1 0 0 1-1-1z" />
    </IconBase>
  );
}

export function IconCredits(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v8M9.5 10.5 12 8l2.5 2.5" />
    </IconBase>
  );
}

export function IconDebits(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 16V8M9.5 13.5 12 16l2.5-2.5" />
    </IconBase>
  );
}

export function IconPayments(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="3.5" y="6" width="17" height="12" rx="2" />
      <path d="M3.5 10h17M8 15h3" />
    </IconBase>
  );
}

export function IconCollections(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 7h11a3 3 0 0 1 3 3v7H7a3 3 0 0 1-3-3z" />
      <path d="M7 7V5.8A1.8 1.8 0 0 1 8.8 4H18a2 2 0 0 1 2 2v9" />
    </IconBase>
  );
}

export function IconRequests(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M8 6h11M8 12h11M8 18h7" />
      <path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" />
    </IconBase>
  );
}

export function IconDarf(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M8 3.5h6.5L18.5 8v12.5a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-16a1 1 0 0 1 1-1Z" />
      <path d="M14.5 3.5V8H18.5M9.5 13h7M9.5 16.5h5" />
    </IconBase>
  );
}

export function IconSettings(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2.2M12 18.3v2.2M4.9 6.5l1.6 1.6M17.5 16l1.6 1.6M3.5 12h2.2M18.3 12h2.2M4.9 17.5l1.6-1.6M17.5 8.1l1.6-1.6" />
    </IconBase>
  );
}

export function IconShield(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 3.5 19 6.5v6c0 4.2-2.8 7.2-7 8.5-4.2-1.3-7-4.3-7-8.5v-6Z" />
      <path d="m9 12 2 2 4-4.5" />
    </IconBase>
  );
}

export function IconQuota(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l3 2" />
    </IconBase>
  );
}

export function IconLock(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </IconBase>
  );
}

export function IconSpark(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 3.5 13.6 9H19l-4.4 3.2L16.2 18 12 14.6 7.8 18l1.6-5.8L5 9h5.4Z" />
    </IconBase>
  );
}

export function IconFeedback(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M5 6.5h14a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 18 16.5H9.2L5.5 19.2V16.5H5a1.5 1.5 0 0 1-1.5-1.5V8A1.5 1.5 0 0 1 5 6.5Z" />
      <path d="M8.5 10.5h3.5M8.5 13h7" />
    </IconBase>
  );
}
