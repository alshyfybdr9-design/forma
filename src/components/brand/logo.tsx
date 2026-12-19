import { cn } from "@/lib/utils";

/** Brand lockup: playful rounded mark inspired by forma-studio. */
export function Logo({
  className,
  markOnly = false,
  size = "default",
}: {
  className?: string;
  markOnly?: boolean;
  size?: "default" | "lg";
}) {
  const mark = size === "lg" ? "size-9 rounded-[14px]" : "size-8 rounded-[12px]";
  return (
    <span
      className={cn("inline-flex items-center gap-2.5 text-ink", className)}
      aria-label="FORMA"
    >
      <span
        className={cn(
          "relative grid place-items-center bg-accent shadow-[0_8px_18px_-10px_rgba(91,75,255,.9)]",
          mark,
        )}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className={size === "lg" ? "size-5" : "size-[18px]"} fill="none">
          <path d="M7 17V7.8c0-.99.81-1.8 1.8-1.8H17v3.2h-5.7v1.9h5v3.1h-5V17H7Z" fill="white"/>
          <circle cx="17.2" cy="16.9" r="2.1" fill="#FFD447"/>
        </svg>
      </span>
      {markOnly ? null : (
        <span
          className={cn(
            "font-[family-name:var(--font-rubik)] font-bold tracking-[-0.035em] text-ink",
            size === "lg" ? "text-[26px]" : "text-[22px]",
          )}
        >
          Forma
        </span>
      )}
    </span>
  );
}
