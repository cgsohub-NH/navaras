export function TricolorDivider({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`h-[2px] w-full tricolor-hairline opacity-90 ${className}`}
    />
  );
}
