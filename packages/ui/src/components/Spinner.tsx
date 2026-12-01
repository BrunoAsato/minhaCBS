export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-block size-5 animate-spin rounded-full border-2 border-line border-t-gold-500 ${className}`}
      aria-hidden
    />
  );
}
