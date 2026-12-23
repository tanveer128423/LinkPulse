"use client";

import { ArrowUpDown, Search, X } from "lucide-react";
import { CATEGORY_LABELS } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { LinkCategory, LinkQueryFilters } from "@/types";

interface LinksToolbarProps {
  searchInput: string;
  onSearchChange: (val: string) => void;
  filters: LinkQueryFilters;
  onUpdateFilters: (patch: Partial<LinkQueryFilters>) => void;
  onResetFilters: () => void;
}

const SORT_OPTIONS: Array<{
  label: string;
  sortBy: LinkQueryFilters["sortBy"];
  sortOrder: LinkQueryFilters["sortOrder"];
}> = [
  { label: "Newest first", sortBy: "createdAt", sortOrder: "desc" },
  { label: "Oldest first", sortBy: "createdAt", sortOrder: "asc" },
  { label: "Most visited", sortBy: "visitCount", sortOrder: "desc" },
  { label: "Expiring soonest", sortBy: "expiresAt", sortOrder: "asc" },
];

export function LinksToolbar({
  searchInput,
  onSearchChange,
  filters,
  onUpdateFilters,
  onResetFilters,
}: LinksToolbarProps) {
  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    filters.status !== "all" ||
    filters.expiringSoon ||
    filters.neverOpened ||
    filters.category !== "all";

  const currentSortKey = `${filters.sortBy}:${filters.sortOrder}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Search */}
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search URL, short code, or title…"
            aria-label="Search URLs"
            className="h-9.5 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          {searchInput ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        {/* Status segmented toggle + Category + Sort */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter by status"
            className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5"
          >
            {(["all", "active", "expired"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() =>
                  onUpdateFilters({
                    status,
                    expiringSoon: status === "expired" ? false : filters.expiringSoon,
                    page: 1,
                  })
                }
                className={cn(
                  "cursor-pointer rounded-md px-3 py-1 text-xs font-medium capitalize transition-all",
                  filters.status === status
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900",
                )}
              >
                {status}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) =>
              onUpdateFilters({
                category: e.target.value as "all" | LinkCategory,
                page: 1,
              })
            }
            className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="all">All categories</option>
            {(Object.entries(CATEGORY_LABELS) as Array<[LinkCategory, string]>).map(
              ([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ),
            )}
          </select>

          <div className="relative inline-flex items-center">
            <ArrowUpDown className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
            <select
              aria-label="Sort links"
              value={currentSortKey}
              onChange={(e) => {
                const [sortBy, sortOrder] = e.target.value.split(":") as [
                  LinkQueryFilters["sortBy"],
                  LinkQueryFilters["sortOrder"],
                ];
                onUpdateFilters({ sortBy, sortOrder, page: 1 });
              }}
              className="h-8.5 rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={`${opt.sortBy}:${opt.sortOrder}`} value={`${opt.sortBy}:${opt.sortOrder}`}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Removable active filter chips */}
      {hasActiveFilters ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">Active filters:</span>
          {searchInput.trim() ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-medium text-indigo-700 hover:bg-indigo-100"
            >
              Search: &ldquo;{searchInput.trim()}&rdquo;
              <X className="h-3 w-3" />
            </button>
          ) : null}
          {filters.status !== "all" ? (
            <button
              type="button"
              onClick={() => onUpdateFilters({ status: "all", page: 1 })}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-medium capitalize text-slate-700 hover:bg-slate-200"
            >
              Status: {filters.status}
              <X className="h-3 w-3" />
            </button>
          ) : null}
          {filters.expiringSoon ? (
            <button
              type="button"
              onClick={() => onUpdateFilters({ expiringSoon: false, page: 1 })}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-medium text-amber-800 hover:bg-amber-100"
            >
              Expiring ≤ 7 days
              <X className="h-3 w-3" />
            </button>
          ) : null}
          {filters.neverOpened ? (
            <button
              type="button"
              onClick={() => onUpdateFilters({ neverOpened: false, page: 1 })}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700 hover:bg-slate-200"
            >
              0 visits only
              <X className="h-3 w-3" />
            </button>
          ) : null}
          {filters.category !== "all" ? (
            <button
              type="button"
              onClick={() => onUpdateFilters({ category: "all", page: 1 })}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700 hover:bg-slate-200"
            >
              Category: {CATEGORY_LABELS[filters.category]}
              <X className="h-3 w-3" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={onResetFilters}
            className="cursor-pointer font-medium text-indigo-600 hover:text-indigo-800"
          >
            Clear all
          </button>
        </div>
      ) : null}
    </div>
  );
}
