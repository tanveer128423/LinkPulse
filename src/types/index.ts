export type LinkStatus = "ACTIVE" | "EXPIRED";

export type LinkCategory =
  | "CAMPAIGN"
  | "DOCUMENTATION"
  | "SOCIAL"
  | "MARKETING"
  | "OTHER";

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  createdAt?: string;
}

export interface LinkDto {
  id: string;
  shortCode: string;
  shortUrl: string;
  originalUrl: string;
  title: string | null;
  category: LinkCategory | null;
  status: LinkStatus;
  visitCount: number;
  lastVisitedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  isExpiringSoon: boolean;
}

export interface PaginatedLinksResponse {
  data: LinkDto[];
  meta: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface OverviewStats {
  totalUrls: number;
  activeUrls: number;
  expiredUrls: number;
  expiringWithin7Days: number;
  totalVisits: number;
  nextExpiry: string | null;
}

export type InsightType = "traffic" | "expiration" | "highlight" | "cleanup";
export type InsightSeverity = "info" | "warning" | "positive" | "neutral";

export interface InsightActionQuery {
  status?: "all" | "active" | "expired";
  expiringSoon?: boolean;
  neverOpened?: boolean;
  sortBy?: "createdAt" | "visitCount" | "expiresAt";
  sortOrder?: "asc" | "desc";
}

export interface InsightItem {
  id: string;
  type: InsightType;
  severity: InsightSeverity;
  metric: string;
  title: string;
  message: string;
  actionLabel: string | null;
  actionQuery: InsightActionQuery | null;
}

export interface TrafficSegment {
  links: number;
  visitedLinks: number;
  visits: number;
  total: number;
  minimum: number;
}

export interface InsightsResponse {
  generatedAt: string;
  source: "analytics" | "analytics+ai";
  summary: string | null;
  dailyVisits: number[];
  linkCount: number;
  expiringCount: number;
  unusedCount: number;
  segment: TrafficSegment | null;
  canGenerateBrief: boolean;
  items: InsightItem[];
}

export interface LinkQueryFilters {
  search: string;
  status: "all" | "active" | "expired";
  expiringSoon: boolean;
  neverOpened: boolean;
  category: LinkCategory | "all";
  sortBy: "createdAt" | "visitCount" | "expiresAt";
  sortOrder: "asc" | "desc";
  page: number;
  limit: number;
}
