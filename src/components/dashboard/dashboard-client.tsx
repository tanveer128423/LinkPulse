"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarClock, RefreshCw } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { DeleteLinkDialog } from "@/components/dashboard/delete-link-dialog";
import { InsightsPanel } from "@/components/dashboard/insights-panel";
import { LinkDrawer } from "@/components/dashboard/link-drawer";
import { LinksTable } from "@/components/dashboard/links-table";
import { LinksToolbar } from "@/components/dashboard/links-toolbar";
import { OverviewCards } from "@/components/dashboard/overview-cards";
import { Navbar } from "@/components/layout/navbar";
import { useDebounce } from "@/hooks/use-debounce";
import { useCurrentUser, useInsights, useLinks, useOverview } from "@/hooks/use-links";
import { MAX_URL_LENGTH } from "@/lib/validators";
import type {
  AuthUser,
  InsightActionQuery,
  LinkCategory,
  LinkDto,
  LinkQueryFilters,
} from "@/types";

const DEFAULT_FILTERS: LinkQueryFilters = {
  search: "",
  status: "all",
  expiringSoon: false,
  neverOpened: false,
  category: "all",
  sortBy: "createdAt",
  sortOrder: "desc",
  page: 1,
  limit: 10,
};

function parseInitialFilters(sp: URLSearchParams): LinkQueryFilters {
  const status = sp.get("status");
  const sortBy = sp.get("sortBy");
  const sortOrder = sp.get("sortOrder");
  const category = sp.get("category");
  const page = Number(sp.get("page"));
  const limit = Number(sp.get("limit"));

  return {
    search: (sp.get("search") ?? "").slice(0, MAX_URL_LENGTH),
    status: status === "active" || status === "expired" ? status : "all",
    expiringSoon: status !== "expired" && sp.get("expiringSoon") === "true",
    neverOpened: sp.get("neverOpened") === "true",
    category:
      category && ["CAMPAIGN", "DOCUMENTATION", "SOCIAL", "MARKETING", "OTHER"].includes(category)
        ? (category as LinkCategory)
        : "all",
    sortBy:
      sortBy === "visitCount" || sortBy === "expiresAt" || sortBy === "createdAt"
        ? sortBy
        : "createdAt",
    sortOrder: sortOrder === "asc" || sortOrder === "desc" ? sortOrder : "desc",
    page: Number.isInteger(page) && page >= 1 && page <= 1_000_000 ? page : 1,
    limit: [10, 20, 50].includes(limit) ? limit : 10,
  };
}

export function DashboardClient({ initialUser }: { initialUser: AuthUser }) {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();

  const [filters, setFilters] = useState<LinkQueryFilters>(() =>
    parseInitialFilters(searchParams),
  );
  const [searchInput, setSearchInput] = useState(filters.search);
  const debouncedSearch = useDebounce(searchInput, 300);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<LinkDto | null>(null);
  const [deletingLink, setDeletingLink] = useState<LinkDto | null>(null);

  const effectiveFilters: LinkQueryFilters = {
    ...filters,
    search: searchInput ? debouncedSearch.trim() : "",
  };

  const userQuery = useCurrentUser();
  const overviewQuery = useOverview();
  const insightsQuery = useInsights();
  const linksQuery = useLinks(effectiveFilters);

  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["links"] });
    void queryClient.invalidateQueries({ queryKey: ["insights"] });
  }, [queryClient]);

  // Automatically refresh once the next scheduled expiration timestamp passes
  const nextExpiry = overviewQuery.data?.nextExpiry;
  useEffect(() => {
    if (!nextExpiry) return;
    const wait = Math.min(2_000_000_000, Math.max(1000, Date.parse(nextExpiry) - Date.now() + 150));
    const timer = setTimeout(refresh, wait);
    return () => clearTimeout(timer);
  }, [refresh, nextExpiry, overviewQuery.dataUpdatedAt]);

  // Reset to page 1 only when the debounced search query actually changes (preserves ?page=2 on refresh)
  const prevSearchRef = useRef(debouncedSearch);
  useEffect(() => {
    if (prevSearchRef.current !== debouncedSearch) {
      prevSearchRef.current = debouncedSearch;
      setFilters((prev) => (prev.page === 1 ? prev : { ...prev, page: 1 }));
    }
  }, [debouncedSearch]);

  // Sync filters to URL query string instantly without triggering Next.js router navigations
  useEffect(() => {
    const params = new URLSearchParams();
    if (effectiveFilters.search) params.set("search", effectiveFilters.search);
    if (effectiveFilters.status !== "all") params.set("status", effectiveFilters.status);
    if (effectiveFilters.expiringSoon) params.set("expiringSoon", "true");
    if (effectiveFilters.neverOpened) params.set("neverOpened", "true");
    if (effectiveFilters.category !== "all") params.set("category", effectiveFilters.category);
    if (effectiveFilters.sortBy !== "createdAt") params.set("sortBy", effectiveFilters.sortBy);
    if (effectiveFilters.sortOrder !== "desc") params.set("sortOrder", effectiveFilters.sortOrder);
    if (effectiveFilters.page !== 1) params.set("page", String(effectiveFilters.page));
    if (effectiveFilters.limit !== 10) params.set("limit", String(effectiveFilters.limit));

    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `/dashboard?${qs}` : "/dashboard");
  }, [
    effectiveFilters.search,
    effectiveFilters.status,
    effectiveFilters.expiringSoon,
    effectiveFilters.neverOpened,
    effectiveFilters.category,
    effectiveFilters.sortBy,
    effectiveFilters.sortOrder,
    effectiveFilters.page,
    effectiveFilters.limit,
  ]);

  const updateFilters = useCallback((patch: Partial<LinkQueryFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetFilters = useCallback(() => {
    setSearchInput("");
    setFilters(DEFAULT_FILTERS);
  }, []);

  const applyInsightAction = useCallback((query: InsightActionQuery) => {
    setSearchInput("");
    setFilters({
      ...DEFAULT_FILTERS,
      status: query.status ?? "all",
      expiringSoon: query.expiringSoon ?? false,
      neverOpened: query.neverOpened ?? false,
      sortBy: query.sortBy ?? "createdAt",
      sortOrder: query.sortOrder ?? "desc",
    });
    document.getElementById("links-section")?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const openCreateDrawer = useCallback(() => {
    setEditingLink(null);
    setDrawerOpen(true);
  }, []);

  const openEditDrawer = useCallback((link: LinkDto) => {
    setEditingLink(link);
    setDrawerOpen(true);
  }, []);

  const handleLinkDeleted = useCallback(() => {
    const currentItems = linksQuery.data?.data.length ?? 0;
    if (currentItems === 1 && filters.page > 1) {
      updateFilters({ page: filters.page - 1 });
    }
  }, [linksQuery.data?.data.length, filters.page, updateFilters]);

  const hasActiveFilters =
    effectiveFilters.search.length > 0 ||
    effectiveFilters.status !== "all" ||
    effectiveFilters.expiringSoon ||
    effectiveFilters.neverOpened ||
    effectiveFilters.category !== "all";

  const displayUser = userQuery.data ?? initialUser;

  return (
    <div className="workspace min-h-screen bg-[#f2f0e9]">
      <Navbar user={displayUser} onCreateClick={openCreateDrawer} />

      <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 animate-content-enter">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1
            tabIndex={-1}
            id="workspace-title"
            className="text-[28px] font-semibold tracking-tight text-[#0b3048]"
          >
            Links
          </h1>
          <div className="flex items-center gap-5 text-sm font-medium text-[#0b3048]">
            <a href="#insights" className="hover:underline underline-offset-4">
              Insights
            </a>
            <button
              type="button"
              onClick={refresh}
              disabled={overviewQuery.isFetching}
              className="inline-flex cursor-pointer items-center gap-2 py-2 hover:text-[#194b6b] disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                strokeWidth={1.75}
                className={overviewQuery.isFetching ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>
        </div>

        <OverviewCards
          data={overviewQuery.data}
          isLoading={overviewQuery.isLoading}
          isError={overviewQuery.isError}
          onRetry={() => overviewQuery.refetch()}
          onSelectStatus={(status) => applyInsightAction({ status })}
        />

        {!!overviewQuery.data?.expiringWithin7Days && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#e9e8f8] px-4 py-3 text-sm text-[#0b3048]">
            <CalendarClock size={17} strokeWidth={1.6} />
            <span>
              {overviewQuery.data.expiringWithin7Days}{" "}
              {overviewQuery.data.expiringWithin7Days === 1 ? "link expires" : "links expire"} in
              the next 7 days.
            </span>
            <button
              type="button"
              className="ml-auto cursor-pointer font-semibold underline underline-offset-4 hover:text-[#194b6b]"
              onClick={() =>
                applyInsightAction({
                  status: "active",
                  expiringSoon: true,
                  sortBy: "expiresAt",
                  sortOrder: "asc",
                })
              }
            >
              Review links
            </button>
          </div>
        )}

        <section
          id="links-section"
          aria-label="Shortened URLs"
          className="space-y-4 rounded-2xl border border-black/8 bg-white p-5 sm:p-6"
        >
          <LinksToolbar
            searchInput={searchInput}
            onSearchChange={setSearchInput}
            filters={effectiveFilters}
            onUpdateFilters={updateFilters}
            onResetFilters={resetFilters}
          />

          {hasActiveFilters ? (
            <p role="status" className="text-sm text-[#525252]">
              {linksQuery.isFetching
                ? "Filtering…"
                : linksQuery.data
                  ? linksQuery.data.meta.totalItems === 1
                    ? "1 matching link"
                    : `${linksQuery.data.meta.totalItems} matching links`
                  : ""}
            </p>
          ) : null}

          <LinksTable
            data={linksQuery.data}
            isLoading={linksQuery.isLoading}
            isFetching={linksQuery.isFetching}
            isError={linksQuery.isError}
            hasActiveFilters={hasActiveFilters}
            onRetry={() => linksQuery.refetch()}
            onResetFilters={resetFilters}
            onCreateClick={openCreateDrawer}
            onEditClick={openEditDrawer}
            onDeleteClick={setDeletingLink}
            onPageChange={(page) => updateFilters({ page })}
            onLimitChange={(limit) => updateFilters({ limit, page: 1 })}
          />
        </section>

        <InsightsPanel
          data={insightsQuery.data}
          isLoading={insightsQuery.isLoading}
          isError={insightsQuery.isError}
          onRetry={() => insightsQuery.refetch()}
          onApplyAction={applyInsightAction}
        />
      </main>

      <LinkDrawer
        open={drawerOpen}
        editingLink={editingLink}
        onClose={() => setDrawerOpen(false)}
      />

      <DeleteLinkDialog
        link={deletingLink}
        onClose={() => setDeletingLink(null)}
        onDeleted={handleLinkDeleted}
      />
    </div>
  );
}
