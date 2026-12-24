"use client";

import { useEffect, useReducer } from "react";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Link2,
  Pencil,
  Plus,
  SearchX,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import {
  CATEGORY_LABELS,
  formatDateTime,
  formatNumber,
  formatRelativeCountdown,
  formatShortDate,
  truncateUrl,
} from "@/lib/formatters";
import type { LinkDto, PaginatedLinksResponse } from "@/types";

interface LinksTableProps {
  data?: PaginatedLinksResponse;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  hasActiveFilters: boolean;
  onRetry: () => void;
  onResetFilters: () => void;
  onCreateClick: () => void;
  onEditClick: (link: LinkDto) => void;
  onDeleteClick: (link: LinkDto) => void;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}

function StatusCell({ link }: { link: LinkDto }) {
  if (link.status === "EXPIRED" || (link.expiresAt && Date.parse(link.expiresAt) <= Date.now())) {
    return (
      <span className="inline-flex items-center gap-2 text-sm font-medium text-[#b91c1c]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#b91c1c]" />
        Expired
      </span>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="inline-flex items-center gap-2 text-sm font-medium text-[#246137]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#246137]" />
        Active
      </span>
      {link.isExpiringSoon && link.expiresAt ? (
        <span className="pl-3.5 font-mono text-xs text-[#b45309]">
          {formatRelativeCountdown(link.expiresAt)}
        </span>
      ) : null}
    </div>
  );
}

export function LinksTable({
  data,
  isLoading,
  isFetching,
  isError,
  hasActiveFilters,
  onRetry,
  onResetFilters,
  onCreateClick,
  onEditClick,
  onDeleteClick,
  onPageChange,
  onLimitChange,
}: LinksTableProps) {
  const { copiedKey, copy } = useCopyToClipboard();

  // Keep relative expiration countdowns fresh every minute
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const hasCountdown = data?.data.some((link) => link.isExpiringSoon);
  useEffect(() => {
    if (!hasCountdown) return;
    const timer = setInterval(tick, 60_000);
    return () => clearInterval(timer);
  }, [hasCountdown]);

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-[#b91c1c]/20 bg-[#fef2f2] px-6 py-12 text-center">
        <AlertCircle className="h-6 w-6 text-[#b91c1c]" strokeWidth={1.5} />
        <h3 className="mt-3 text-sm font-medium text-[#0b3048]">Unable to load links</h3>
        <p className="mt-1 text-xs text-[#525252]">Check your connection and try again.</p>
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-4">
          Retry
        </Button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="divide-y divide-black/6 border-t border-black/8">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="flex h-16 items-center justify-between gap-4 px-2">
            <div className="w-1/3 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-8 w-24" />
          </div>
        ))}
      </div>
    );
  }

  const links = data?.data ?? [];
  const meta = data?.meta;

  if (links.length === 0) {
    if (hasActiveFilters) {
      return (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-black/12 bg-[#fafafa] px-6 py-12 text-center">
          <SearchX className="h-6 w-6 text-[#737373]" strokeWidth={1.5} />
          <h3 className="mt-3 text-sm font-medium text-[#0b3048]">No matching links</h3>
          <p className="mt-1 max-w-sm text-xs text-[#737373]">
            Adjust the search term, status, or category filter to see results.
          </p>
          <Button variant="secondary" size="sm" onClick={onResetFilters} className="mt-4">
            Reset filters
          </Button>
        </div>
      );
    }

    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-black/12 bg-[#fafafa] px-6 py-16 text-center">
        <Link2 className="h-6 w-6 text-[#737373]" strokeWidth={1.5} />
        <h3 className="mt-3 text-sm font-medium text-[#0b3048]">No links yet</h3>
        <p className="mt-1 max-w-sm text-xs text-[#737373]">
          Create a short URL to configure optional expiration and track visits.
        </p>
        <Button onClick={onCreateClick} size="sm" className="mt-4">
          <Plus className="h-4 w-4" strokeWidth={1.75} />
          Create link
        </Button>
      </div>
    );
  }

  const rangeStart = meta ? (meta.page - 1) * meta.limit + 1 : 0;
  const rangeEnd = meta ? Math.min(meta.totalItems, meta.page * meta.limit) : 0;

  return (
    <div className={`transition-opacity duration-150 ${isFetching ? "opacity-60" : "opacity-100"}`}>
      {/* Desktop Table */}
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-y border-black/8 text-xs font-medium text-[#737373]">
              <th className="py-3 pl-2 pr-4 font-medium">Original URL</th>
              <th className="px-4 py-3 font-medium">Short URL</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Visits</th>
              <th className="px-4 py-3 font-medium">Created</th>
              <th className="px-4 py-3 font-medium">Expires</th>
              <th className="py-3 pl-4 pr-2 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/6 text-sm">
            {links.map((link) => {
              const isCopied = copiedKey === link.id;
              return (
                <tr
                  key={link.id}
                  className="group transition-colors duration-150 hover:bg-[#fafafa]"
                >
                  <td className="max-w-[300px] py-3 pl-2 pr-4">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        {link.title ? (
                          <span className="truncate font-medium text-[#0b3048]">{link.title}</span>
                        ) : null}
                        {link.category ? (
                          <span className="shrink-0 font-mono text-xs text-[#737373]">
                            {CATEGORY_LABELS[link.category]}
                          </span>
                        ) : null}
                      </div>
                      <a
                        href={link.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={link.originalUrl}
                        className="inline-flex max-w-full items-center gap-1 truncate text-xs text-[#737373] transition-colors duration-150 hover:text-[#0b3048]"
                      >
                        <span className="truncate">{truncateUrl(link.originalUrl, 44)}</span>
                        <ExternalLink
                          className="h-3 w-3 shrink-0 opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                          strokeWidth={1.5}
                        />
                      </a>
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    <a
                      href={link.shortUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-sm font-medium text-[#0b3048] hover:underline"
                      title={link.shortUrl}
                    >
                      /r/{link.shortCode}
                    </a>
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    <StatusCell link={link} />
                  </td>

                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-sm font-medium text-[#0b3048] tabular-nums">
                    {formatNumber(link.visitCount)}
                  </td>

                  <td
                    className="whitespace-nowrap px-4 py-3 text-sm text-[#525252]"
                    title={formatDateTime(link.createdAt)}
                  >
                    {formatShortDate(link.createdAt)}
                  </td>

                  <td
                    className="whitespace-nowrap px-4 py-3 text-sm text-[#525252]"
                    title={link.expiresAt ? formatDateTime(link.expiresAt) : "Never expires"}
                  >
                    {link.expiresAt ? (
                      <span className={link.status === "EXPIRED" ? "text-[#b91c1c]" : ""}>
                        {formatShortDate(link.expiresAt)}
                      </span>
                    ) : (
                      <span className="text-[#737373]">Never</span>
                    )}
                  </td>

                  <td className="whitespace-nowrap py-3 pl-4 pr-2 text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => copy(link.shortUrl, link.id)}
                        aria-label={`Copy ${link.shortCode}`}
                        title="Copy short URL"
                      >
                        {isCopied ? (
                          <Check className="h-4 w-4 text-[#246137]" strokeWidth={1.75} />
                        ) : (
                          <Copy className="h-4 w-4" strokeWidth={1.5} />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onEditClick(link)}
                        aria-label={`Edit ${link.title ?? link.shortCode}`}
                        title="Edit link"
                      >
                        <Pencil className="h-4 w-4" strokeWidth={1.5} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onDeleteClick(link)}
                        aria-label={`Delete ${link.title ?? link.shortCode}`}
                        title="Delete link"
                        className="hover:bg-[#fef2f2] hover:text-[#b91c1c]"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="divide-y divide-black/8 border-t border-black/8 lg:hidden">
        {links.map((link) => {
          const isCopied = copiedKey === link.id;
          return (
            <div key={link.id} className="space-y-3 py-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={link.shortUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-sm font-medium text-[#0b3048]"
                    >
                      /r/{link.shortCode}
                    </a>
                    {link.category ? (
                      <span className="font-mono text-xs text-[#737373]">
                        {CATEGORY_LABELS[link.category]}
                      </span>
                    ) : null}
                  </div>
                  {link.title ? (
                    <p className="mt-1 truncate text-sm font-medium text-[#0b3048]">{link.title}</p>
                  ) : null}
                </div>
                <StatusCell link={link} />
              </div>

              <a
                href={link.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block truncate text-sm text-[#737373]"
              >
                {truncateUrl(link.originalUrl, 52)}
              </a>
              {link.originalUrl.length > 42 ? (
                <details className="text-sm text-[#0b3048]">
                  <summary className="cursor-pointer">Full destination</summary>
                  <p className="mt-1 break-all select-all font-mono text-xs text-[#525252]">
                    {link.originalUrl}
                  </p>
                </details>
              ) : null}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#525252]">
                <span className="tabular-nums">
                  <strong className="font-medium text-[#0b3048]">
                    {formatNumber(link.visitCount)}
                  </strong>{" "}
                  visits
                </span>
                <span>Created {formatShortDate(link.createdAt)}</span>
                <span>
                  {link.expiresAt ? `Expires ${formatDateTime(link.expiresAt)}` : "No expiry"}
                </span>
              </div>

              <div className="mobile-actions flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => copy(link.shortUrl, link.id)}
                  className="flex-1"
                >
                  {isCopied ? (
                    <Check className="h-3.5 w-3.5 text-[#246137]" strokeWidth={1.75} />
                  ) : (
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                  )}
                  {isCopied ? "Copied" : "Copy"}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onEditClick(link)}
                  className="flex-1"
                >
                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onDeleteClick(link)}
                  aria-label={`Delete ${link.shortCode}`}
                  className="text-[#b91c1c] hover:bg-[#fef2f2]"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination Footer */}
      {meta ? (
        <div className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-black/8 pt-4 text-xs text-[#737373] sm:flex-row">
          <div className="flex items-center gap-3">
            <span className="font-mono tabular-nums">
              {rangeStart}–{rangeEnd} of {meta.totalItems}
            </span>
            <select
              aria-label="Rows per page"
              value={meta.limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              className="h-8 rounded-md border border-black/10 bg-white px-2 text-xs text-[#525252] focus:border-[#0b3048] focus:outline-none"
            >
              {[10, 20, 50].map((size) => (
                <option key={size} value={size}>
                  {size} per page
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={meta.page <= 1}
              onClick={() => onPageChange(meta.page - 1)}
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
              Prev
            </Button>
            <span className="px-2 font-mono tabular-nums">
              {meta.page} / {meta.totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={meta.page >= meta.totalPages}
              onClick={() => onPageChange(meta.page + 1)}
            >
              Next
              <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
