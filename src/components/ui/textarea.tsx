import * as React from "react";

import { cn } from "@/lib/utils";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        "flex min-h-[84px] w-full rounded-[9px] border border-white/25 bg-[#041022]/40 backdrop-blur-md px-3.5 py-2.5 text-sm text-white shadow-[inset_0_2px_6px_rgba(0,0,0,0.42),0_1px_0_rgba(255,255,255,0.16)] ring-offset-background transition-colors placeholder:text-slate-300/60 focus-visible:bg-[#071a33]/55 focus-visible:border-sky-300/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/25 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export { Textarea };
