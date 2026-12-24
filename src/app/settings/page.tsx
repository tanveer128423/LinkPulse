import { redirect } from "next/navigation";
import { SettingsClient } from "@/components/settings/settings-client";
import { getSessionFromCookies } from "@/lib/auth";
import { getUserProfile } from "@/services/auth.service";
import { getUserOverview } from "@/services/links.service";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getSessionFromCookies();
  if (!session) {
    redirect("/login");
  }

  let user;
  let overview;
  try {
    [user, overview] = await Promise.all([
      getUserProfile(session.userId),
      getUserOverview(session.userId),
    ]);
  } catch {
    redirect("/login");
  }

  return <SettingsClient initialUser={user} overview={overview} />;
}
