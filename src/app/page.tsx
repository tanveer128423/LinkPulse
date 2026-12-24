import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarClock, ChartNoAxesColumn, Link2 } from "lucide-react";
import { Brand } from "@/components/brand";
import { DemoButton } from "@/components/auth/demo-button";
import { TrafficPreview } from "@/components/traffic-preview";
import { getSessionFromCookies } from "@/lib/auth";
import "./home.css";

export default async function HomePage() {
  if (await getSessionFromCookies()) {
    redirect("/dashboard");
  }

  return (
    <div className="landing">
      <header className="site-head wrap">
        <Brand />
        <nav aria-label="Main">
          <Link href="#features">Features</Link>
          <Link href="/api-docs">API docs</Link>
        </nav>
        <div className="site-actions">
          <Link href="/login">Sign in</Link>
          <Link className="action dark" href="/register">
            Get started
          </Link>
        </div>
      </header>

      <main>
        <div className="hero wrap">
          <div className="pitch">
            <h1>
              Short links.
              <br />
              <em>Clear results.</em>
            </h1>
            <p>
              Turn long URLs into links you can update, organize and track. See what gets opened and
              what is about to expire.
            </p>
            <div className="hero-actions">
              <Link className="action" href="/register">
                Create an account
              </Link>
              <DemoButton />
            </div>
            {process.env.NEXT_PUBLIC_DEMO_MODE !== "false" ? (
              <small>The demo opens a private workspace with sample links.</small>
            ) : (
              <small>Built for campaigns, documentation, and marketing teams.</small>
            )}
          </div>

          <TrafficPreview />
        </div>

        <section className="features" id="features" aria-label="Features">
          <div className="wrap feature-grid">
            <article>
              <Link2 strokeWidth={1.75} />
              <h2>Keep the same short link</h2>
              <p>
                Update a destination after sharing it. Your posts, emails and docs keep working
                without broken URLs.
              </p>
            </article>
            <article>
              <CalendarClock strokeWidth={1.75} />
              <h2>Set an end date</h2>
              <p>
                Close campaigns on schedule, spot upcoming expirations early and reactivate links
                whenever needed.
              </p>
            </article>
            <article>
              <ChartNoAxesColumn strokeWidth={1.75} />
              <h2>Follow the traffic</h2>
              <p>
                Track visits atomically, review 7-day trends and find links nobody has opened yet.
              </p>
            </article>
          </div>
        </section>
      </main>

      <footer className="wrap site-foot">
        <Brand />
        <Link href="/api-docs">API documentation</Link>
      </footer>
    </div>
  );
}
