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
      toast.error("Failed to sign out. Please try again.");
    }
  }

  const initials = (user?.name ?? user?.email ?? "LP")
    .split(/[\s@]+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 text-slate-900 transition-opacity hover:opacity-85"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
              <Link2 className="h-4 w-4" strokeWidth={2.4} />
            </span>
            <span className="text-base font-semibold tracking-tight">LinkPulse</span>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex" aria-label="Main navigation">
            <Link
              href="/dashboard"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                pathname === "/dashboard"
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              )}
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              Dashboard
            </Link>
            <Link
              href="/api-docs"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                pathname === "/api-docs"
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              )}
            >
              <BookOpen className="h-3.5 w-3.5" />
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
              "inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors sm:hidden",
              pathname === "/api-docs"
                ? "bg-indigo-50 text-indigo-700"
                : "text-slate-600 hover:bg-slate-100",
            )}
          >
            <BookOpen className="h-4 w-4" />
          </Link>

          {onCreateClick ? (
            <Button onClick={onCreateClick} size="md">
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Create Link</span>
              <span className="sm:hidden">New</span>
            </Button>
          ) : null}

          {user ? (
            <div className="flex items-center gap-2 border-l border-slate-200 pl-2.5 sm:pl-3">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700"
                title={user.name ? `${user.name} (${user.email})` : user.email}
              >
                {initials}
              </span>
              <span className="hidden max-w-[160px] truncate text-sm font-medium text-slate-700 lg:inline">
                {user.name ?? user.email}
              </span>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <Link
              href="/login"
              className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
