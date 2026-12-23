"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { AuthUser } from "@/types";

interface AuthFormProps {
  mode: "login" | "register";
}

const PREVIEW_ROUTES = [
  {
    code: "/r/q1Lnch1",
    label: "Q1 product launch",
    target: "example.com/campaigns/q1-launch",
    status: "Active",
    dot: "bg-[#15803d]",
    visits: "2,410",
    expiry: "In 3d",
  },
  {
    code: "/r/apiDocs",
    label: "Developer quickstart",
    target: "example.com/docs/quickstart",
    status: "Active",
    dot: "bg-[#15803d]",
    visits: "1,185",
    expiry: "Never",
  },
  {
    code: "/r/webnr26",
    label: "Growth webinar signup",
    target: "example.com/events/webinar-26",
    status: "Expiring",
    dot: "bg-[#b45309]",
    visits: "842",
    expiry: "In 5d",
  },
  {
    code: "/r/flshSl2",
    label: "Spring flash sale",
    target: "example.com/promo/spring-sale",
    status: "Expired",
    dot: "bg-[#b91c1c]",
    visits: "530",
    expiry: "410 Gone",
  },
];

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const isRegister = mode === "register";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const showDemoHint =
    !isRegister && process.env.NEXT_PUBLIC_DEMO_MODE === "true";

  function fillDemoAccount() {
    setEmail("demo@linkpulse.app");
    setPassword("DemoPass123!");
    setError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Enter your email and password");
      return;
    }
    if (isRegister && password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isRegister ? "/api/v1/auth/register" : "/api/v1/auth/login";
      await apiFetch<{ user: AuthUser }>(endpoint, {
        method: "POST",
        body: JSON.stringify(
          isRegister
            ? { email: trimmedEmail, password, name: name.trim() || undefined }
            : { email: trimmedEmail, password },
        ),
      });

      toast.success(isRegister ? "Account created" : "Signed in");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Unable to reach the server. Try again in a moment.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-[#fafafa] lg:grid-cols-12">
      {/* Left: Auth form on calm paper surface */}
      <div className="flex flex-col justify-between bg-white px-6 py-8 sm:px-12 lg:col-span-5 lg:border-r lg:border-black/8">
        <div className="flex items-center gap-2 text-[#171717]">
          <span className="flex h-7 w-7 items-center justify-center rounded-[7px] bg-[#0f766e] text-white">
            <Link2 className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <span className="text-[15px] font-semibold tracking-tight">LinkPulse</span>
        </div>

        <div className="mx-auto my-12 w-full max-w-[360px] animate-content-enter">
          <h1 className="text-[28px] font-medium leading-[1.15] tracking-[-0.02em] text-[#171717]">
            {isRegister ? "Create an account" : "Sign in"}
          </h1>
          <p className="mt-2 text-sm text-[#525252]">
            {isRegister
              ? "Shorten, expire, and track campaign links from one ledger."
              : "Manage campaign, documentation, and social links."}
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4" noValidate>
            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#b91c1c]/20 bg-[#fef2f2] px-3 py-2 text-[13px] text-[#b91c1c]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>{error}</span>
              </div>
            ) : null}

            {isRegister ? (
              <div className="space-y-2">
                <label htmlFor="auth-name" className="block text-[13px] font-medium text-[#171717]">
                  Name <span className="font-normal text-[#737373]">(optional)</span>
                </label>
                <Input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Alex Morgan"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            ) : null}

            <div className="space-y-2">
              <label htmlFor="auth-email" className="block text-[13px] font-medium text-[#171717]">
                Email
              </label>
              <Input
                id="auth-email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="auth-password"
                className="block text-[13px] font-medium text-[#171717]"
              >
                Password
              </label>
              <div className="relative">
                <Input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  placeholder={isRegister ? "8–72 characters" : "Password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-[#737373] transition-colors duration-150 hover:text-[#171717]"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.5} />
                  )}
                </button>
              </div>
            </div>

            <Button type="submit" loading={submitting} className="mt-2 h-10 w-full">
              {isRegister ? "Create account" : "Continue"}
            </Button>
          </form>

          {showDemoHint ? (
            <div className="mt-6 flex items-center justify-between gap-2 rounded-lg border border-black/8 bg-[#fafafa] px-3 py-2 text-xs text-[#525252]">
              <span className="truncate font-mono">demo@linkpulse.app</span>
              <button
                type="button"
                onClick={fillDemoAccount}
                className="shrink-0 cursor-pointer font-medium text-[#0f766e] hover:text-[#115e59]"
              >
                Fill demo
              </button>
            </div>
          ) : null}

          <p className="mt-6 text-[13px] text-[#525252]">
            {isRegister ? "Already have an account? " : "New to LinkPulse? "}
            <Link
              href={isRegister ? "/login" : "/register"}
              className="font-medium text-[#0f766e] hover:text-[#115e59]"
            >
              {isRegister ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </div>

        <p className="text-xs text-[#737373]">Link routing ledger · 302 redirects · UTC expiry</p>
      </div>

      {/* Right: Calm coded product preview (no decorative blobs or stock art) */}
      <div className="hidden items-center justify-center bg-[#f4f4f5] px-12 py-16 lg:col-span-7 lg:flex">
        <div className="w-full max-w-[600px] animate-content-enter">
          <p className="mb-4 font-mono text-xs text-[#737373]">Sample routing ledger</p>

          <div className="overflow-hidden rounded-2xl border border-black/8 bg-white shadow-[0_8px_24px_rgba(0,0,0,0.05)]">
            <div className="flex items-center justify-between border-b border-black/8 px-5 py-3">
              <span className="text-[13px] font-medium text-[#171717]">Active &amp; scheduled links</span>
              <span className="font-mono text-xs text-[#737373]">HTTP 302 · no-store</span>
            </div>

            <div className="divide-y divide-black/6">
              {PREVIEW_ROUTES.map((row) => (
                <div
                  key={row.code}
                  className="grid grid-cols-12 items-center gap-3 px-5 py-3 text-[13px]"
                >
                  <div className="col-span-5 min-w-0">
                    <p className="truncate font-medium text-[#171717]">{row.label}</p>
                    <p className="truncate text-xs text-[#737373]">{row.target}</p>
                  </div>
                  <div className="col-span-3">
                    <span className="font-mono text-xs font-medium text-[#0f766e]">
                      {row.code}
                    </span>
                  </div>
                  <div className="col-span-2 flex items-center gap-2 text-xs text-[#525252]">
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${row.dot}`} />
                    <span>{row.status}</span>
                  </div>
                  <div className="col-span-2 text-right">
                    <p className="font-mono text-xs font-medium text-[#171717] tabular-nums">
                      {row.visits}
                    </p>
                    <p className="text-[11px] text-[#737373]">{row.expiry}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 divide-x divide-black/8 border-t border-black/8 bg-[#fafafa] px-2 py-3 text-center">
              <div>
                <p className="font-mono text-sm font-medium text-[#171717] tabular-nums">4,967</p>
                <p className="text-[11px] text-[#737373]">Total visits</p>
              </div>
              <div>
                <p className="font-mono text-sm font-medium text-[#171717] tabular-nums">2</p>
                <p className="text-[11px] text-[#737373]">Expiring in 7d</p>
              </div>
              <div>
                <p className="font-mono text-sm font-medium text-[#171717] tabular-nums">1</p>
                <p className="text-[11px] text-[#737373]">Expired (410)</p>
              </div>
            </div>
          </div>

          <p className="mt-4 text-xs text-[#525252]">
            Replace spreadsheet link lists with atomic visit counts, explicit expirations, and
            live status checks.
          </p>
        </div>
      </div>
    </div>
  );
}
