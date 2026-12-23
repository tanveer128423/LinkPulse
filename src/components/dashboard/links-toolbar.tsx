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
  { label: "Newest", sortBy: "createdAt", sortOrder: "desc" },
  { label: "Oldest", sortBy: "createdAt", sortOrder: "asc" },
  { label: "Most visited", sortBy: "visitCount", sortOrder: "desc" },
  { label: "Expiring soon", sortBy: "expiresAt", sortOrder: "asc" },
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
        <div className="relative w-full lg:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373]"
            strokeWidth={1.5}
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search"
            aria-label="Search links"
            className="h-9 w-full rounded-lg border border-black/10 bg-[#fafafa] pl-9 pr-8 text-[13px] text-[#171717] placeholder:text-[#737373] transition-colors duration-150 focus:border-[#0f766e] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f766e]/15"
          />
          {searchInput ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-[#737373] hover:text-[#171717]"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          ) : null}
        </div>

        {/* Status segmented toggle + Category + Sort */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter by status"
            className="inline-flex h-9 items-center rounded-lg border border-black/8 bg-[#f4f4f5] p-1"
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
                  "h-7 cursor-pointer rounded-[6px] px-3 text-xs font-medium capitalize transition-[color,background-color,box-shadow] duration-150",
                  filters.status === status
                    ? "bg-white text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                    : "text-[#525252] hover:text-[#171717]",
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
            className="h-9 rounded-lg border border-black/10 bg-white px-3 text-xs font-medium text-[#525252] transition-colors duration-150 focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/15"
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
            <ArrowUpDown
              className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#737373]"
              strokeWidth={1.5}
            />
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
              className="h-9 rounded-lg border border-black/10 bg-white pl-8 pr-3 text-xs font-medium text-[#525252] transition-colors duration-150 focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/15"
            >
              {SORT_OPTIONS.map((opt) => (
                <option
                  key={`${opt.sortBy}:${opt.sortOrder}`}
                  value={`${opt.sortBy}:${opt.sortOrder}`}
                >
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
          <span className="text-[#737373]">Filters</span>
          {searchInput.trim() ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-black/10 bg-[#f4f4f5] px-2 font-medium text-[#171717] hover:bg-[#e4e4e7]"
            >
              {searchInput.trim()}
              <X className="h-3 w-3 text-[#737373]" strokeWidth={1.5} />
            </button>
          ) : null}
          {filters.status !== "all" ? (
            <button
              type="button"
              onClick={() => onUpdateFilters({ status: "all", page: 1 })}
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-black/10 bg-[#f4f4f5] px-2 font-medium capitalize text-[#171717] hover:bg-[#e4e4e7]"
            >
              {filters.status}
              <X className="h-3 w-3 text-[#737373]" strokeWidth={1.5} />
            </button>
          ) : null}
          {filters.expiringSoon ? (
            <button
              type="button"
              onClick={() => onUpdateFilters({ expiringSoon: false, page: 1 })}
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-[#b45309]/25 bg-[#fffbeb] px-2 font-medium text-[#b45309] hover:bg-[#fef3c7]"
            >
              Expiring in 7d
              <X className="h-3 w-3" strokeWidth={1.5} />
            </button>
          ) : null}
          {filters.neverOpened ? (
            <button
              type="button"
              onClick={() => onUpdateFilters({ neverOpened: false, page: 1 })}
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-black/10 bg-[#f4f4f5] px-2 font-medium text-[#171717] hover:bg-[#e4e4e7]"
            >
              0 visits
              <X className="h-3 w-3 text-[#737373]" strokeWidth={1.5} />
            </button>
          ) : null}
          {filters.category !== "all" ? (
            <button
              type="button"
              onClick={() => onUpdateFilters({ category: "all", page: 1 })}
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-black/10 bg-[#f4f4f5] px-2 font-medium text-[#171717] hover:bg-[#e4e4e7]"
            >
              {CATEGORY_LABELS[filters.category]}
              <X className="h-3 w-3 text-[#737373]" strokeWidth={1.5} />
            </button>
          ) : null}
          <button
            type="button"
            onClick={onResetFilters}
            className="cursor-pointer font-medium text-[#0f766e] hover:text-[#115e59]"
          >
            Reset
          </button>
        </div>
      ) : null}
    </div>
  );
}
