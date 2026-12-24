"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, LayoutDashboard, LogOut, Plus, Settings } from "lucide-react";
import { toast } from "sonner";
import { Brand } from "@/components/brand";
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
  const queryClient = useQueryClient();

  async function handleLogout() {
    try {
      await apiFetch("/api/v1/auth/logout", { method: "POST" });
      queryClient.clear();
      toast.success("Signed out");
      window.location.replace("/login");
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
    <header className="sticky top-0 z-30 h-16 border-b border-black/8 bg-white">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Brand />

          <nav className="hidden items-center gap-1 sm:flex" aria-label="Main navigation">
            <Link
              href="/dashboard"
              aria-current={pathname === "/dashboard" ? "page" : undefined}
              className={cn(
                "inline-flex h-8 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors duration-150",
                pathname === "/dashboard"
                  ? "nav-active"
                  : "text-[#f2f0e9] hover:bg-[#264c66] hover:text-white",
              )}
            >
              <LayoutDashboard className="h-4 w-4" strokeWidth={1.5} />
              Links
            </Link>
            <Link
              href="/api-docs"
              aria-current={pathname === "/api-docs" ? "page" : undefined}
              className={cn(
                "inline-flex h-8 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors duration-150",
                pathname === "/api-docs"
                  ? "nav-active"
                  : "text-[#f2f0e9] hover:bg-[#264c66] hover:text-white",
              )}
            >
              <BookOpen className="h-4 w-4" strokeWidth={1.5} />
              API docs
            </Link>
            {user ? (
              <Link
                href="/settings"
                aria-current={pathname === "/settings" ? "page" : undefined}
                className={cn(
                  "inline-flex h-8 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors duration-150",
                  pathname === "/settings"
                    ? "nav-active"
                    : "text-[#f2f0e9] hover:bg-[#264c66] hover:text-white",
                )}
              >
                <Settings className="h-4 w-4" strokeWidth={1.5} />
                Settings
              </Link>
            ) : null}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/api-docs"
            aria-label="API docs"
            title="API docs"
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors duration-150 sm:hidden",
              pathname === "/api-docs"
                ? "bg-[#f4f4f5] text-[#0b3048]"
                : "text-[#525252] hover:bg-[#f4f4f5]",
            )}
          >
            <BookOpen className="h-4 w-4" strokeWidth={1.5} />
          </Link>

          {user ? (
            <Link
              href="/settings"
              aria-label="Settings"
              title="Settings"
              className={cn(
                "inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors duration-150 sm:hidden",
                pathname === "/settings"
                  ? "bg-[#f4f4f5] text-[#0b3048]"
                  : "text-[#525252] hover:bg-[#f4f4f5]",
              )}
            >
              <Settings className="h-4 w-4" strokeWidth={1.5} />
            </Link>
          ) : null}

          {onCreateClick ? (
            <Button onClick={onCreateClick} size="sm" className="h-9 px-3">
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              <span>Create link</span>
            </Button>
          ) : null}

          {user ? (
            <div className="flex items-center gap-2 border-l border-black/15 pl-3">
              <Link
                href="/settings"
                className="hidden h-7 w-7 items-center justify-center rounded-md bg-white/15 font-mono text-[11px] font-medium text-[#f2f0e9] transition-colors hover:bg-white/25 sm:flex"
                title={user.name ? `${user.name} (${user.email}) — Account settings` : `${user.email} — Account settings`}
                aria-label="Account settings"
              >
                {initials}
              </Link>
              <span className="account-name hidden max-w-[160px] truncate text-sm font-medium text-[#525252] lg:inline">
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
            <Link href="/login" className="text-sm font-medium text-[#525252] hover:text-[#0b3048]">
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
