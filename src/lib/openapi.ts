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
    { name: "Health", description: "Operational readiness endpoint" },
  ],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: "lp_session",
      },
    },
    schemas: {
      AuthUser: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          email: { type: "string", format: "email" },
          name: { type: ["string", "null"] },
          createdAt: { type: "string", format: "date-time" },
        },
        required: ["id", "email", "name", "createdAt"],
      },
      LinkDto: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          shortCode: { type: "string" },
          shortUrl: { type: "string", format: "uri" },
          originalUrl: { type: "string", format: "uri" },
          title: { type: ["string", "null"] },
          category: {
            type: ["string", "null"],
            enum: ["CAMPAIGN", "DOCUMENTATION", "SOCIAL", "MARKETING", "OTHER", null],
          },
          status: { type: "string", enum: ["ACTIVE", "EXPIRED"] },
          visitCount: { type: "integer", minimum: 0 },
          lastVisitedAt: { type: ["string", "null"], format: "date-time" },
          expiresAt: { type: ["string", "null"], format: "date-time" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
          isExpiringSoon: { type: "boolean" },
        },
        required: [
          "id",
          "shortCode",
          "shortUrl",
          "originalUrl",
          "status",
          "visitCount",
          "createdAt",
          "updatedAt",
          "isExpiringSoon",
        ],
      },
      OverviewStats: {
        type: "object",
        properties: {
          totalUrls: { type: "integer" },
          activeUrls: { type: "integer" },
          expiredUrls: { type: "integer" },
          expiringWithin7Days: { type: "integer" },
          totalVisits: { type: "integer" },
        },
        required: [
          "totalUrls",
          "activeUrls",
          "expiredUrls",
          "expiringWithin7Days",
          "totalVisits",
        ],
      },
      ErrorResponse: {
        type: "object",
        properties: {
          error: { type: "string" },
          code: { type: "string" },
          details: { type: "array", items: { type: "string" } },
          requestId: { type: "string" },
          timestamp: { type: "string", format: "date-time" },
        },
        required: ["error", "requestId", "timestamp"],
      },
    },
  },
  paths: {
    "/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Register a new user account",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "password"],
                properties: {
                  email: { type: "string", format: "email" },
                  password: { type: "string", minLength: 8, maxLength: 72 },
                  name: { type: "string", maxLength: 100 },
                },
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Created user and set HttpOnly session cookie",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { user: { $ref: "#/components/schemas/AuthUser" } },
                },
              },
            },
          },
          "400": { description: "Validation error" },
          "403": { description: "CSRF / origin rejected" },
          "409": { description: "Email already in use" },
          "429": { description: "Rate limit exceeded" },
        },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Sign in with email and password",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "password"],
                properties: {
                  email: { type: "string", format: "email" },
                  password: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Authenticated user and set HttpOnly session cookie",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { user: { $ref: "#/components/schemas/AuthUser" } },
                },
              },
            },
          },
          "401": { description: "Invalid email or password" },
          "429": { description: "Rate limit exceeded" },
        },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "Clear session cookie",
        responses: {
          "200": { description: "Signed out successfully" },
          "403": { description: "CSRF / origin rejected" },
        },
      },
    },
    "/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Fetch current authenticated user profile",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": {
            description: "Current user profile",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { user: { $ref: "#/components/schemas/AuthUser" } },
                },
              },
            },
          },
          "401": { description: "Unauthorized" },
        },
      },
      patch: {
        tags: ["Auth"],
        summary: "Update current user display name and refresh session cookie",
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name"],
                properties: {
                  name: { type: ["string", "null"], maxLength: 100 },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Updated user profile" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthorized" },
        },
      },
      delete: {
        tags: ["Auth"],
        summary: "Permanently delete current account and cascade links and clicks",
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["confirmation"],
                properties: {
                  confirmation: { type: "string", enum: ["DELETE"] },
                  password: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Account deleted and cookie cleared" },
          "400": { description: "Missing confirmation or password" },
          "401": { description: "Unauthorized or invalid password" },
        },
      },
    },
    "/auth/change-password": {
      post: {
        tags: ["Auth"],
        summary: "Change password for the signed-in account",
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["currentPassword", "newPassword"],
                properties: {
                  currentPassword: { type: "string" },
                  newPassword: { type: "string", minLength: 8, maxLength: 72 },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Password changed successfully" },
          "400": { description: "Validation error" },
          "401": { description: "Invalid current password" },
          "403": { description: "Restricted for demo workspaces" },
          "429": { description: "Rate limit exceeded" },
        },
      },
    },
    "/auth/demo": {
      post: {
        tags: ["Auth"],
        summary: "Create a private demo workspace populated with sample links",
        responses: {
          "201": { description: "Demo workspace created and cookie set" },
          "409": { description: "Already signed in" },
          "429": { description: "Rate limit exceeded" },
        },
      },
    },
    "/links": {
      get: {
        tags: ["Links"],
        summary: "List links with search, filters, sorting, and pagination",
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: "search", in: "query", schema: { type: "string", maxLength: 200 } },
          { name: "status", in: "query", schema: { type: "string", enum: ["all", "active", "expired"] } },
          { name: "expiringSoon", in: "query", schema: { type: "boolean" } },
          { name: "neverOpened", in: "query", schema: { type: "boolean" } },
          { name: "category", in: "query", schema: { type: "string" } },
          { name: "sortBy", in: "query", schema: { type: "string", enum: ["createdAt", "visitCount", "expiresAt"] } },
          { name: "sortOrder", in: "query", schema: { type: "string", enum: ["asc", "desc"] } },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
        ],
        responses: {
          "200": { description: "Paginated list of LinkDto items with meta" },
          "401": { description: "Unauthorized" },
        },
      },
      post: {
        tags: ["Links"],
        summary: "Create a shortened URL",
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["originalUrl"],
                properties: {
                  originalUrl: { type: "string", format: "uri" },
                  title: { type: ["string", "null"], maxLength: 120 },
                  category: { type: ["string", "null"] },
                  expiresAt: { type: ["string", "null"], format: "date-time" },
                },
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Created LinkDto",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/LinkDto" } },
            },
          },
          "400": { description: "Invalid URL or past expiration" },
          "401": { description: "Unauthorized" },
          "429": { description: "Rate limit exceeded" },
        },
      },
    },
    "/links/overview": {
      get: {
        tags: ["Links"],
        summary: "Aggregate dashboard KPI counters in a single atomic SQL snapshot",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": {
            description: "Overview KPI stats",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/OverviewStats" } },
            },
          },
          "401": { description: "Unauthorized" },
        },
      },
    },
    "/links/{id}": {
      get: {
        tags: ["Links"],
        summary: "Get a single link owned by current user",
        security: [{ cookieAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": {
            description: "LinkDto",
            content: {
              "application/json": { schema: { $ref: "#/components/schemas/LinkDto" } },
            },
          },
          "400": { description: "Invalid UUID" },
          "404": { description: "Link not found" },
        },
      },
      patch: {
        tags: ["Links"],
        summary: "Update destination URL, title, category, or expiration (pass null to clear)",
        security: [{ cookieAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  originalUrl: { type: "string", format: "uri" },
                  title: { type: ["string", "null"], maxLength: 120 },
                  category: { type: ["string", "null"] },
                  expiresAt: { type: ["string", "null"], format: "date-time" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Updated LinkDto" },
          "400": { description: "Validation error" },
          "404": { description: "Link not found" },
        },
      },
      delete: {
        tags: ["Links"],
        summary: "Delete a link and cascade its visit history",
        security: [{ cookieAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": { description: "Deleted link confirmation" },
          "404": { description: "Link not found" },
        },
      },
    },
    "/insights": {
      get: {
        tags: ["Insights"],
        summary:
          "Compute data-backed insights (weekly concentration, expiring soon, top link, unused %)",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": { description: "InsightsResponse" },
          "401": { description: "Unauthorized" },
        },
      },
    },
    "/insights/brief": {
      post: {
        tags: ["Insights"],
        summary:
          "Generate an on-demand AI summary via Groq using aggregate counts only (never URLs, titles, or account details)",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": {
            description: "Generated summary text and timestamp",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    text: { type: "string" },
                    generatedAt: { type: "string", format: "date-time" },
                  },
                  required: ["text", "generatedAt"],
                },
              },
            },
          },
          "401": { description: "Unauthorized" },
          "403": { description: "CSRF / origin rejected" },
          "429": { description: "Rate limit exceeded" },
          "503": { description: "AI summary unavailable (missing key, quota exhausted, or upstream error)" },
        },
      },
    },
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Check API and PostgreSQL database connectivity",
        responses: {
          "200": { description: "Service and database healthy" },
          "503": { description: "Database unreachable" },
        },
      },
    },
  },
} as const;
