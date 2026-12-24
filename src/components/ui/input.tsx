import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, hasError, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          "h-10 w-full rounded-lg border bg-white px-3 text-sm text-[#0b3048] placeholder:text-[#737373] transition-colors duration-150 focus:outline-none focus:ring-2",
          hasError
            ? "border-[#b91c1c]/40 focus:border-[#b91c1c] focus:ring-[#b91c1c]/15"
            : "border-black/10 focus:border-[#0b3048] focus:ring-[#0b3048]/15",
          className,
        )}
        {...props}
      />
    );
  },
);

Input.displayName = "Input";
