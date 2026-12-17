import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("shimmer rounded-lg bg-line/50", className)}
      aria-hidden="true"
      {...props}
    />
  );
}

export { Skeleton };
