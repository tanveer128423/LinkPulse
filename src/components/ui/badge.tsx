import { cn } from "@/lib/utils";

type BadgeTone = "emerald" | "rose" | "amber" | "teal" | "neutral";

const toneClasses: Record<BadgeTone, string> = {
  emerald: "bg-[#f0fdf4] text-[#15803d] ring-[#15803d]/15",
  rose: "bg-[#fef2f2] text-[#b91c1c] ring-[#b91c1c]/15",
  amber: "bg-[#fffbeb] text-[#b45309] ring-[#b45309]/20",
  teal: "bg-[#f0fdfa] text-[#0f766e] ring-[#0f766e]/20",
  neutral: "bg-[#f4f4f5] text-[#525252] ring-black/8",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
