import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { getSessionFromCookies } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSessionFromCookies();
  if (!session) {
    redirect("/login");
  }

  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <DashboardClient
        initialUser={{
          id: session.userId,
          email: session.email,
          name: session.name,
          createdAt: "",
        }}
      />
    </Suspense>
  );
}
