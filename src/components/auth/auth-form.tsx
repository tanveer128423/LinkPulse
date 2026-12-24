"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { Brand } from "@/components/brand";
import { DemoButton } from "@/components/auth/demo-button";
import { TrafficPreview } from "@/components/traffic-preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { AuthUser } from "@/types";

interface AuthFormProps {
  mode: "login" | "register";
}

export function AuthForm({ mode }: AuthFormProps) {
  const isRegister = mode === "register";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const showDemoHint = !isRegister && process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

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
      window.location.replace("/dashboard");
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
      <div className="flex flex-col justify-between bg-white px-6 py-8 sm:px-12 lg:col-span-5 lg:border-r lg:border-black/8">
        <Brand />

        <div className="mx-auto my-12 w-full max-w-[360px] animate-content-enter">
          <h1 className="text-[28px] font-medium leading-[1.15] tracking-[-0.02em] text-[#0b3048]">
            {isRegister ? "Create an account" : "Sign in"}
          </h1>
          <p className="mt-2 text-sm text-[#525252]">
            {isRegister
              ? "Create your first short link in a few moments."
              : "Manage campaign, documentation, and social links."}
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4" noValidate>
            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#b91c1c]/20 bg-[#fef2f2] px-3 py-2 text-sm text-[#b91c1c]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>{error}</span>
              </div>
            ) : null}

            {isRegister ? (
              <div className="space-y-2">
                <label htmlFor="auth-name" className="block text-sm font-medium text-[#0b3048]">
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
              <label htmlFor="auth-email" className="block text-sm font-medium text-[#0b3048]">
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
              <label htmlFor="auth-password" className="block text-sm font-medium text-[#0b3048]">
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
                  className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-[#737373] transition-colors duration-150 hover:text-[#0b3048]"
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
              {isRegister ? "Create account" : "Sign in"}
            </Button>
          </form>

          {showDemoHint ? (
            <div className="mt-3 grid">
              <DemoButton />
            </div>
          ) : null}

          <p className="mt-6 text-sm text-[#525252]">
            {isRegister ? "Already have an account? " : "New to LinkPulse? "}
            <Link
              href={isRegister ? "/login" : "/register"}
              className="font-medium text-[#0b3048] hover:text-[#194b6b]"
            >
              {isRegister ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </div>

        <Link className="text-sm text-[#0b3048] hover:text-[#194b6b]" href="/api-docs">
          API documentation
        </Link>
      </div>

      <div className="hidden items-center justify-center bg-[#0b3048] px-14 lg:col-span-7 lg:flex">
        <TrafficPreview />
      </div>
    </div>
  );
}
