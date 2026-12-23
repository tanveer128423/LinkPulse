import { Navbar } from "@/components/layout/navbar";
import { Badge } from "@/components/ui/badge";
import { getSessionFromCookies } from "@/lib/auth";
import { OPENAPI_SPEC } from "@/lib/openapi";

export const dynamic = "force-dynamic";

const METHOD_TONE: Record<string, "emerald" | "indigo" | "amber" | "rose"> = {
  GET: "emerald",
  POST: "indigo",
  PATCH: "amber",
  DELETE: "rose",
};

export default async function ApiDocsPage() {
  const session = await getSessionFromCookies();

  const entries = Object.entries(OPENAPI_SPEC.paths).flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, spec]) => ({
      path: `/api/v1${path}`,
      method: method.toUpperCase(),
      spec: spec as {
        tags: string[];
        summary: string;
        requestBody?: string;
        parameters?: string[];
        responses: Record<string, string>;
      },
    })),
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar
        user={
          session
            ? {
                id: session.userId,
                email: session.email,
                name: session.name,
                createdAt: "",
              }
            : null
        }
      />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              API Reference
            </h1>
            <p className="mt-1 text-sm text-slate-500">{OPENAPI_SPEC.info.description}</p>
          </div>
          <a
            href="/api/v1/openapi"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs font-medium text-indigo-700 shadow-sm hover:bg-slate-50"
          >
            View OpenAPI JSON →
          </a>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Public Redirect Endpoint</h2>
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
            <Badge tone="emerald">GET / HEAD</Badge>
            <code className="font-mono text-xs font-semibold text-slate-900">
              /r/:shortCode
            </code>
            <span className="text-xs text-slate-500">
              Returns <code className="font-mono">302 Found</code> with{" "}
              <code className="font-mono">Cache-Control: no-store</code>, atomically records visits
              on <code className="font-mono">GET</code> only, and returns{" "}
              <code className="font-mono">404</code> / <code className="font-mono">410</code> for
              missing or expired links.
            </span>
          </div>
        </div>

        <div className="space-y-3">
          {entries.map(({ path, method, spec }) => (
            <div
              key={`${method}-${path}`}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge tone={METHOD_TONE[method] ?? "slate"}>{method}</Badge>
                <code className="font-mono text-sm font-semibold text-slate-900">{path}</code>
                <span className="ml-auto text-xs font-medium text-slate-400">
                  {spec.tags.join(", ")}
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-600">{spec.summary}</p>

              {spec.parameters ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {spec.parameters.map((param) => (
                    <code
                      key={param}
                      className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700"
                    >
                      {param}
                    </code>
                  ))}
                </div>
              ) : null}

              {spec.requestBody ? (
                <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700">
                  Body: {spec.requestBody}
                </p>
              ) : null}

              <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
                {Object.entries(spec.responses).map(([code, desc]) => (
                  <span
                    key={code}
                    className="rounded-md border border-slate-200 bg-white px-2 py-0.5"
                  >
                    <strong className="font-mono text-slate-800">{code}</strong>: {desc}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
