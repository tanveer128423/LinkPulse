import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "icon";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

const variantClasses: Record<Variant, string> = {
  primary: "bg-[#0b3048] text-white hover:bg-[#194b6b] focus-visible:ring-[#0b3048]",
  secondary:
    "border border-black/10 bg-white text-[#0b3048] shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:bg-[#f4f4f5] focus-visible:ring-[#0b3048]",
  ghost: "text-[#525252] hover:bg-[#f4f4f5] hover:text-[#0b3048] focus-visible:ring-[#0b3048]",
  danger: "bg-[#b91c1c] text-white hover:bg-[#991b1b] focus-visible:ring-[#b91c1c]",
};

const sizeClasses: Record<Size, string> = {
  sm: "h-9 px-3 text-sm font-medium rounded-lg gap-2",
  md: "h-10 px-4 text-sm font-medium rounded-lg gap-2",
  icon: "h-9 w-9 rounded-lg",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant = "primary", size = "md", loading = false, disabled, children, ...props },
    ref,
  ) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          "inline-flex shrink-0 cursor-pointer items-center justify-center transition-[color,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50",
          variantClasses[variant],
          sizeClasses[size],
          className,
        )}
        {...props}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} /> : null}
        {children}
      </button>
    );
  },
);

Button.displayName = "Button";
