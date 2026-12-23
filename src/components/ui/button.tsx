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
  primary:
    "bg-[#171717] text-white hover:bg-[#2a2a2a] focus-visible:ring-[#0f766e]",
  secondary:
    "border border-black/10 bg-white text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:bg-[#f4f4f5] focus-visible:ring-[#0f766e]",
  ghost:
    "text-[#525252] hover:bg-[#f4f4f5] hover:text-[#171717] focus-visible:ring-[#0f766e]",
  danger:
    "bg-[#b91c1c] text-white hover:bg-[#991b1b] focus-visible:ring-[#b91c1c]",
};

const sizeClasses: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] font-medium rounded-lg gap-2",
  md: "h-9 px-4 text-sm font-medium rounded-lg gap-2",
  icon: "h-8 w-8 rounded-lg",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      children,
      ...props
    },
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
