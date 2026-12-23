"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, LayoutDashboard, Link2, LogOut, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { AuthUser } from "@/types";

interface NavbarProps {
  user?: AuthUser | null;
  onCreateClick?: () => void;
}

export function Navbar({ user, onCreateClick }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();

  async function handleLogout() {
    try {
      await apiFetch("/api/v1/auth/logout", { method: "POST" });
      queryClient.clear();
      toast.success("Signed out");
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Unable to sign out");
    }
  }

  const initials = (user?.name ?? user?.email ?? "LP")
    .split(/[\s@]+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-black/8 bg-white">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 text-[#171717] transition-opacity duration-150 hover:opacity-80"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-[7px] bg-[#0f766e] text-white">
              <Link2 className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <span className="text-[15px] font-semibold tracking-tight">LinkPulse</span>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex" aria-label="Main navigation">
            <Link
              href="/dashboard"
              className={cn(
                "inline-flex h-8 items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition-colors duration-150",
                pathname === "/dashboard"
                  ? "bg-[#f4f4f5] text-[#171717]"
                  : "text-[#525252] hover:bg-[#f4f4f5]/70 hover:text-[#171717]",
              )}
            >
              <LayoutDashboard className="h-4 w-4 text-[#737373]" strokeWidth={1.5} />
              Links
            </Link>
            <Link
              href="/api-docs"
              className={cn(
                "inline-flex h-8 items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition-colors duration-150",
                pathname === "/api-docs"
                  ? "bg-[#f4f4f5] text-[#171717]"
                  : "text-[#525252] hover:bg-[#f4f4f5]/70 hover:text-[#171717]",
              )}
            >
              <BookOpen className="h-4 w-4 text-[#737373]" strokeWidth={1.5} />
              API Docs
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/api-docs"
            aria-label="API Docs"
            title="API Docs"
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors duration-150 sm:hidden",
              pathname === "/api-docs"
                ? "bg-[#f4f4f5] text-[#171717]"
                : "text-[#525252] hover:bg-[#f4f4f5]",
            )}
          >
            <BookOpen className="h-4 w-4" strokeWidth={1.5} />
          </Link>

          {onCreateClick ? (
            <Button onClick={onCreateClick} size="sm" className="h-8 px-3">
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              <span>Create link</span>
            </Button>
          ) : null}

          {user ? (
            <div className="flex items-center gap-2 border-l border-black/8 pl-3">
              <span
                className="flex h-7 w-7 items-center justify-center rounded-md bg-[#f4f4f5] font-mono text-[11px] font-medium text-[#525252] ring-1 ring-inset ring-black/8"
                title={user.name ? `${user.name} (${user.email})` : user.email}
              >
                {initials}
              </span>
              <span className="hidden max-w-[160px] truncate text-[13px] font-medium text-[#525252] lg:inline">
                {user.name ?? user.email}
              </span>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.5} />
              </Button>
            </div>
          ) : (
            <Link
              href="/login"
              className="text-[13px] font-medium text-[#525252] hover:text-[#171717]"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
