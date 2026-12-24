"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";

export function DemoButton({ className }: { className?: string }) {
  const [busy, setBusy] = useState(false);

  if (process.env.NEXT_PUBLIC_DEMO_MODE === "false") {
    return null;
  }

  async function startDemo() {
    if (busy) return;
    setBusy(true);
    try {
      await apiFetch("/api/v1/auth/demo", { method: "POST" });
      window.location.assign("/dashboard");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to start demo");
      setBusy(false);
    }
  }

  return (
    <Button
      type="button"
      variant="secondary"
      loading={busy}
      onClick={startDemo}
      className={className ? `demo-btn ${className}` : "demo-btn"}
    >
      Try demo
    </Button>
  );
}
