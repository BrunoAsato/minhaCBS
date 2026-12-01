import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  children: ReactNode;
}

const variants = {
  primary:
    "bg-gradient-to-b from-brand-400 to-brand-700 text-white shadow-[0_10px_24px_-10px_rgb(26_155_136_/_0.7)] hover:from-brand-300 hover:to-brand-600 disabled:cursor-not-allowed",
  secondary:
    "border border-line bg-panel/80 text-fg hover:border-brand-700/50 hover:bg-panel",
  ghost: "text-muted hover:bg-panel hover:text-fg",
  danger: "bg-red-700 text-white hover:bg-red-600",
};

export function Button({
  variant = "primary",
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold tracking-tight transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400 disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
