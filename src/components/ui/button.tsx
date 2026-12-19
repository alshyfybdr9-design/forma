"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-all duration-200 disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent hover:-translate-y-[1px] active:translate-y-0",
  {
    variants: {
      variant: {
        default: "bg-accent text-white shadow-[0_10px_24px_-12px_rgba(91,75,255,.85)] hover:bg-accent-strong",
        accent: "bg-[#FFD447] text-[#16123f] shadow-[0_10px_22px_-14px_rgba(255,212,71,.9)] hover:bg-[#ffdd6b]",
        outline:
          "border border-line-strong bg-white text-ink shadow-[0_1px_2px_rgba(22,18,63,.03)] hover:border-ink/40 hover:shadow-[0_8px_18px_-14px_rgba(22,18,63,.3)]",
        ghost: "text-ink hover:bg-accent-soft/70",
        subtle: "bg-accent-soft text-[#4332e0] hover:bg-[#e2ddff]",
        destructive: "bg-danger text-white hover:bg-danger/90",
        link: "text-accent underline underline-offset-4 hover:text-accent-strong",
      },
      size: {
        sm: "h-9 px-4 text-[13px]",
        default: "h-11 px-5",
        lg: "h-12 px-7 text-[15px]",
        icon: "size-10",
        iconSm: "size-8 [&_svg]:size-3.5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : (type ?? "button")}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
