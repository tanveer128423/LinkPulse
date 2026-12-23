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

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const isRegister = mode === "register";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Please enter your email and password.");
      return;
    }
    if (isRegister && password.length < 8) {
      setError("Password must be at least 8 characters long.");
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

      toast.success(isRegister ? "Account created! Welcome to LinkPulse." : "Welcome back!");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Unable to connect to the server. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const showDemoHint =
    !isRegister && process.env.NEXT_PUBLIC_DEMO_MODE === "true";

  function fillDemoAccount() {
    setEmail("demo@linkpulse.app");
    setPassword("DemoPass123!");
    setError(null);
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Link2 className="h-5 w-5" strokeWidth={2.4} />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {isRegister ? "Create your LinkPulse account" : "Sign in to LinkPulse"}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {isRegister
              ? "Replace messy link spreadsheets with a clean, trackable workspace."
              : "Manage, expire, and monitor all your campaign and documentation links."}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            {isRegister ? (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="block text-sm font-medium text-slate-700">
                  Name <span className="font-normal text-slate-400">(optional)</span>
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

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-sm font-medium text-slate-700">
                Email address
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

            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="block text-sm font-medium text-slate-700">
                Password
              </label>
              <div className="relative">
                <Input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  placeholder={isRegister ? "Minimum 8 characters" : "Enter your password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded p-1 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" loading={submitting} className="w-full h-10 mt-2">
              {isRegister ? "Create account" : "Sign in"}
            </Button>
          </form>

          {showDemoHint ? (
            <div className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-xs text-slate-600">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-indigo-900">Demo credentials:</span>{" "}
                  <span className="font-mono text-indigo-800">demo@linkpulse.app</span>
                </div>
                <button
                  type="button"
                  onClick={fillDemoAccount}
                  className="shrink-0 cursor-pointer font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  Autofill
                </button>
              </div>
            </div>
          ) : null}

          <p className="mt-6 text-center text-sm text-slate-500">
            {isRegister ? "Already have an account? " : "Don't have an account? "}
            <Link
              href={isRegister ? "/login" : "/register"}
              className="font-medium text-indigo-600 hover:text-indigo-700"
            >
              {isRegister ? "Sign in" : "Create one"}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
