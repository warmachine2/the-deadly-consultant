import * as React from "react";

import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-11 w-full rounded-[9px] border border-white/25 bg-[#041022]/40 backdrop-blur-md px-3.5 py-2.5 text-base text-white shadow-[inset_0_2px_6px_rgba(0,0,0,0.42),0_1px_0_rgba(255,255,255,0.16)] ring-offset-background transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-slate-300/60 focus-visible:bg-[#071a33]/55 focus-visible:border-sky-300/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/25 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
