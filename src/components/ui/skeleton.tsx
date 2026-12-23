import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("rounded-md bg-[#f4f4f5]", className)}
      aria-hidden="true"
    />
  );
}
