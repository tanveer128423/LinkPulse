"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Navbar } from "@/components/layout/navbar";
import { DeleteLinkDialog } from "@/components/dashboard/delete-link-dialog";
import { InsightsPanel } from "@/components/dashboard/insights-panel";
import { LinkDrawer } from "@/components/dashboard/link-drawer";
import { LinksTable } from "@/components/dashboard/links-table";
import { LinksToolbar } from "@/components/dashboard/links-toolbar";
import { OverviewCards } from "@/components/dashboard/overview-cards";
import { useDebounce } from "@/hooks/use-debounce";
import { useCurrentUser, useInsights, useLinks, useOverview } from "@/hooks/use-links";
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
    search: sp.get("search") ?? "",
    status: status === "active" || status === "expired" ? status : "all",
    expiringSoon: sp.get("expiringSoon") === "true",
    neverOpened: sp.get("neverOpened") === "true",
    category:
      category &&
      ["CAMPAIGN", "DOCUMENTATION", "SOCIAL", "MARKETING", "OTHER"].includes(category)
        ? (category as LinkCategory)
        : "all",
    sortBy:
      sortBy === "visitCount" || sortBy === "expiresAt" || sortBy === "createdAt"
        ? sortBy
        : "createdAt",
    sortOrder: sortOrder === "asc" || sortOrder === "desc" ? sortOrder : "desc",
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    limit: [10, 20, 50].includes(limit) ? limit : 10,
  };
}

export function DashboardClient({ initialUser }: { initialUser: AuthUser }) {
  const router = useRouter();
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
    search: debouncedSearch.trim(),
  };

  const userQuery = useCurrentUser();
  const overviewQuery = useOverview();
  const insightsQuery = useInsights();
  const linksQuery = useLinks(effectiveFilters);

  // Sync filters to URL query string so filtered views survive refresh/sharing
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
    router.replace(qs ? `/dashboard?${qs}` : "/dashboard", { scroll: false });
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
    router,
  ]);

  // Reset to page 1 only when the debounced search query actually changes (preserves ?page=2 on refresh)
  const prevSearchRef = useRef(debouncedSearch);
  useEffect(() => {
    if (prevSearchRef.current !== debouncedSearch) {
      prevSearchRef.current = debouncedSearch;
      setFilters((prev) => (prev.page === 1 ? prev : { ...prev, page: 1 }));
    }
  }, [debouncedSearch]);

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
    <div className="min-h-screen bg-slate-50">
      <Navbar user={displayUser} onCreateClick={openCreateDrawer} />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Link Dashboard
            </h1>
            <p className="text-sm text-slate-500">
              Create, organize, expire, and monitor your shortened URLs in one workspace.
            </p>
          </div>
        </div>

        <OverviewCards
          data={overviewQuery.data}
          isLoading={overviewQuery.isLoading}
          isError={overviewQuery.isError}
          onRetry={() => overviewQuery.refetch()}
          onSelectStatus={(status) =>
            updateFilters({ status, expiringSoon: false, neverOpened: false, page: 1 })
          }
        />

        <InsightsPanel
          data={insightsQuery.data}
          isLoading={insightsQuery.isLoading}
          isError={insightsQuery.isError}
          onRetry={() => insightsQuery.refetch()}
          onApplyAction={applyInsightAction}
        />

        <section
          id="links-section"
          aria-label="Shortened URLs"
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">All Links</h2>
            {linksQuery.data ? (
              <span className="text-xs text-slate-500 tabular-nums">
                {linksQuery.data.meta.totalItems}{" "}
                {linksQuery.data.meta.totalItems === 1 ? "result" : "results"}
              </span>
            ) : null}
          </div>

          <LinksToolbar
            searchInput={searchInput}
            onSearchChange={setSearchInput}
            filters={effectiveFilters}
            onUpdateFilters={updateFilters}
            onResetFilters={resetFilters}
          />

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
