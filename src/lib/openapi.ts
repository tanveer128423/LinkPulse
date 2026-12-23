export const OPENAPI_SPEC = {
  openapi: "3.1.0",
  info: {
    title: "LinkPulse API",
    version: "1.0.0",
    description:
      "Lightweight link management platform REST API for shortening URLs, configuring expirations, tracking visits, and computing insights.",
  },
  servers: [{ url: "/api/v1" }],
  tags: [
    { name: "Auth", description: "User authentication via HttpOnly JWT cookie" },
    { name: "Links", description: "Shortened URL CRUD, search, filtering, and KPIs" },
    { name: "Insights", description: "Data-backed link analytics summaries" },
    { name: "Redirect", description: "Public short-link resolution (302 / 404 / 410)" },
    { name: "Health", description: "Operational readiness endpoint" },
  ],
  paths: {
    "/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Register a new user account",
        requestBody: "application/json: { email, password (min 8), name? }",
        responses: {
          "201": "Created user + HttpOnly cookie",
          "400": "Validation error",
          "409": "Email in use",
        },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Sign in with email and password",
        requestBody: "application/json: { email, password }",
        responses: {
          "200": "Authenticated user + HttpOnly cookie",
          "401": "Invalid credentials",
          "429": "Rate limited",
        },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "Clear session cookie",
        responses: { "200": "{ ok: true }" },
      },
    },
    "/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Fetch current authenticated user profile",
        responses: { "200": "{ user }", "401": "Unauthorized" },
      },
    },
    "/links": {
      get: {
        tags: ["Links"],
        summary: "List links with search, filters, sorting, and pagination",
        parameters: [
          "search",
          "status (all|active|expired)",
          "expiringSoon",
          "neverOpened",
          "category",
          "sortBy",
          "sortOrder",
          "page",
          "limit (1-100)",
        ],
        responses: { "200": "{ data: LinkDto[], meta }", "401": "Unauthorized" },
      },
      post: {
        tags: ["Links"],
        summary: "Create a shortened URL",
        requestBody: "application/json: { originalUrl, title?, category?, expiresAt? }",
        responses: {
          "201": "LinkDto",
          "400": "Invalid URL or past expiration",
          "401": "Unauthorized",
        },
      },
    },
    "/links/overview": {
      get: {
        tags: ["Links"],
        summary: "Aggregate dashboard KPI counters",
        responses: {
          "200": "{ totalUrls, activeUrls, expiredUrls, expiringWithin7Days, totalVisits }",
          "401": "Unauthorized",
        },
      },
    },
    "/links/{id}": {
      get: {
        tags: ["Links"],
        summary: "Get a single link owned by current user",
        responses: { "200": "LinkDto", "400": "Invalid UUID", "404": "Not found" },
      },
      patch: {
        tags: ["Links"],
        summary: "Update destination URL, title, category, or expiration (pass null to clear)",
        requestBody: "application/json: Partial<{ originalUrl, title, category, expiresAt | null }>",
        responses: { "200": "Updated LinkDto", "400": "Validation error", "404": "Not found" },
      },
      delete: {
        tags: ["Links"],
        summary: "Delete a link and cascade its visit history",
        responses: { "200": "{ ok: true, id }", "404": "Not found" },
      },
    },
    "/insights": {
      get: {
        tags: ["Insights"],
        summary:
          "Compute data-backed insights (weekly concentration, expiring soon, top link, unused %)",
        responses: { "200": "InsightsResponse", "401": "Unauthorized" },
      },
    },
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Check API and PostgreSQL database connectivity",
        responses: {
          "200": "{ status: 'ok', database: 'connected' }",
          "503": "Database unreachable",
        },
      },
    },
  },
};
