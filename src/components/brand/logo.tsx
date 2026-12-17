import { cn } from "@/lib/utils";

/** Brand lockup: a quiet typographic wordmark with an accent signal dot. */
export function Logo({
  className,
  markOnly = false,
  size = "default",
}: {
  className?: string;
  markOnly?: boolean;
  size?: "default" | "lg";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2.5 text-ink",
        className,
      )}
      aria-label="FORMA"
    >
      <span
        className={cn(
          "grid place-items-center rounded-full bg-ink",
          size === "lg" ? "size-8" : "size-7",
        )}
        aria-hidden="true"
      >
        <span
          className={cn(
            "rounded-full bg-accent",
            size === "lg" ? "size-3" : "size-2.5",
          )}
        />
      </span>
      {markOnly ? null : (
        <span
          className={cn(
            "font-medium uppercase tracking-[0.24em]",
            size === "lg" ? "text-lg" : "text-[15px]",
          )}
        >
          Forma
        </span>
      )}
    </span>
  );
}
