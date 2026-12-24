import { Navbar } from "@/components/layout/navbar";
import { Badge } from "@/components/ui/badge";
import { getSessionFromCookies } from "@/lib/auth";
import { OPENAPI_SPEC } from "@/lib/openapi";

export const dynamic = "force-dynamic";

const METHOD_TONE: Record<string, "emerald" | "teal" | "amber" | "rose"> = {
  GET: "emerald",
  POST: "teal",
  PATCH: "amber",
  DELETE: "rose",
};

interface OpenApiOperation {
  tags: readonly string[];
  summary: string;
  parameters?: ReadonlyArray<{ name: string; in: string }>;
  requestBody?: {
    content?: {
      "application/json"?: {
        schema?: {
          properties?: Record<string, unknown>;
          required?: readonly string[];
        };
      };
    };
  };
  responses: Record<string, { description: string }>;
}

export default async function ApiDocsPage() {
  const session = await getSessionFromCookies();

  const entries = Object.entries(OPENAPI_SPEC.paths).flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, spec]) => ({
      path: `/api/v1${path}`,
      method: method.toUpperCase(),
      spec: spec as unknown as OpenApiOperation,
    })),
  );

  return (
    <div className="workspace min-h-screen bg-[#f2f0e9]">
      <Navbar
        user={
          session
            ? {
                id: session.userId,
                email: session.email,
                name: session.name,
              }
            : null
        }
      />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8 animate-content-enter">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h1 className="text-[24px] font-medium tracking-[-0.015em] text-[#171717]">
              API reference
            </h1>
            <p className="mt-1 text-sm text-[#525252]">{OPENAPI_SPEC.info.description}</p>
          </div>
          <a
            href="/api/v1/openapi"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-black/10 bg-white px-3 py-1.5 font-mono text-xs font-medium text-[#0b3048] hover:bg-[#fafafa]"
          >
            OpenAPI 3.1 JSON
          </a>
        </div>

        <div className="rounded-2xl border border-black/8 bg-white p-5">
          <h2 className="text-sm font-medium text-[#171717]">Public redirect</h2>
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-black/8 bg-[#fafafa] px-4 py-3 text-sm">
            <Badge tone="emerald">GET / HEAD</Badge>
            <code className="font-mono text-xs font-medium text-[#0b3048]">/r/:shortCode</code>
            <span className="text-xs text-[#525252]">
              Returns <code className="font-mono">302</code> with{" "}
              <code className="font-mono">Cache-Control: no-store</code>, tracks visits on{" "}
              <code className="font-mono">GET</code> only, and returns{" "}
              <code className="font-mono">404</code> / <code className="font-mono">410</code> for
              missing or expired links.
            </span>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-black/8 bg-white divide-y divide-black/8">
          {entries.map(({ path, method, spec }) => {
            const bodySchema = spec.requestBody?.content?.["application/json"]?.schema;
            const bodyFields = bodySchema?.properties
              ? Object.keys(bodySchema.properties).map((key) =>
                  bodySchema.required?.includes(key) ? `${key}*` : key,
                )
              : null;

            return (
              <div key={`${method}-${path}`} className="p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <Badge tone={METHOD_TONE[method] ?? "neutral"}>{method}</Badge>
                  <code className="font-mono text-[13px] font-medium text-[#171717]">{path}</code>
                  <span className="ml-auto font-mono text-xs text-[#737373]">
                    {spec.tags.join(", ")}
                  </span>
                </div>
                <p className="mt-2 text-[13px] text-[#525252]">{spec.summary}</p>

                {spec.parameters && spec.parameters.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {spec.parameters.map((param) => (
                      <code
                        key={`${param.in}-${param.name}`}
                        className="rounded-md bg-[#f4f4f5] px-2 py-0.5 font-mono text-[11px] text-[#525252]"
                      >
                        {param.name} ({param.in})
                      </code>
                    ))}
                  </div>
                ) : null}

                {bodyFields && bodyFields.length > 0 ? (
                  <p className="mt-3 rounded-lg bg-[#fafafa] px-3 py-2 font-mono text-xs text-[#525252] ring-1 ring-inset ring-black/6">
                    {`{ ${bodyFields.join(", ")} }`}
                  </p>
                ) : null}

                <div className="mt-3 flex flex-wrap gap-2 text-xs text-[#525252]">
                  {Object.entries(spec.responses).map(([code, resp]) => (
                    <span
                      key={code}
                      className="rounded-md border border-black/8 bg-white px-2 py-0.5"
                    >
                      <strong className="font-mono font-medium text-[#171717]">{code}</strong>{" "}
                      {resp.description}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
