import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-5 tracking-wide",
  {
    variants: {
      variant: {
        default: "border-transparent bg-ink text-canvas",
        accent: "border-transparent bg-accent-soft text-accent-ink",
        outline: "border-line-strong bg-transparent text-muted",
        success: "border-success/15 bg-success/10 text-success",
        muted: "border-transparent bg-ink/[0.055] text-muted",
        danger: "border-danger/15 bg-danger-soft text-danger",
      },
    },
    defaultVariants: {
      variant: "outline",
    },
  },
);

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
