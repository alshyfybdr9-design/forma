"use client";

import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "sonner";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider delayDuration={250}>
      {children}
      <Toaster
        position="bottom-center"
        toastOptions={{
          style: {
            background: "#17170f",
            color: "#f5f1e8",
            border: "1px solid #2b2b22",
            fontSize: "13px",
            borderRadius: "12px",
          },
        }}
      />
    </TooltipProvider>
  );
}
