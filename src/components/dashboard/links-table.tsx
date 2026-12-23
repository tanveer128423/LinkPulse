"use client";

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
import { Badge } from "@/components/ui/badge";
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
  if (link.status === "EXPIRED") {
    return (
      <Badge tone="rose">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
        Expired
      </Badge>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <Badge tone="emerald">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Active
      </Badge>
      {link.isExpiringSoon && link.expiresAt ? (
        <span className="text-[11px] font-medium text-amber-700">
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

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 px-6 py-12 text-center">
        <AlertCircle className="h-8 w-8 text-rose-500" />
        <h3 className="mt-3 text-sm font-semibold text-rose-900">
          Couldn&apos;t load your links
        </h3>
        <p className="mt-1 text-xs text-rose-700">
          Please check your connection and try again.
        </p>
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-4">
          Try again
        </Button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-3 py-2">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 p-4"
          >
            <div className="w-1/3 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-5 w-16 rounded-full" />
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
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-6 py-14 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <SearchX className="h-5 w-5" />
          </div>
          <h3 className="mt-3.5 text-sm font-semibold text-slate-900">
            No matching URLs found
          </h3>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            Try adjusting your search query, status filter, or category selection.
          </p>
          <Button variant="secondary" size="sm" onClick={onResetFilters} className="mt-4">
            Reset filters
          </Button>
        </div>
      );
    }

    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-6 py-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <Link2 className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-slate-900">
          Create your first shortened link
        </h3>
        <p className="mt-1.5 max-w-md text-sm text-slate-500">
          Shorten campaign, documentation, or social URLs, set optional expiration dates, and
          track every visit in one place.
        </p>
        <Button onClick={onCreateClick} className="mt-5">
          <Plus className="h-4 w-4" />
          Create Link
        </Button>
      </div>
    );
  }

  const rangeStart = meta ? (meta.page - 1) * meta.limit + 1 : 0;
  const rangeEnd = meta ? Math.min(meta.totalItems, meta.page * meta.limit) : 0;

  return (
    <div className={`transition-opacity ${isFetching ? "opacity-70" : "opacity-100"}`}>
      {/* Desktop Table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-medium uppercase tracking-wider text-slate-500">
              <th className="py-3 pl-4 pr-3">Original URL</th>
              <th className="px-3 py-3">Short URL</th>
              <th className="px-3 py-3">Status</th>
              <th className="px-3 py-3 text-right">Visits</th>
              <th className="px-3 py-3">Created</th>
              <th className="px-3 py-3">Expires</th>
              <th className="py-3 pl-3 pr-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {links.map((link) => {
              const isCopied = copiedKey === link.id;
              return (
                <tr key={link.id} className="group transition-colors hover:bg-slate-50/80">
                  <td className="max-w-[280px] py-3.5 pl-4 pr-3">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-2">
                        {link.title ? (
                          <span className="truncate font-medium text-slate-900">
                            {link.title}
                          </span>
                        ) : null}
                        {link.category ? (
                          <Badge tone="indigo" className="px-2 py-0 text-[10px]">
                            {CATEGORY_LABELS[link.category]}
                          </Badge>
                        ) : null}
                      </div>
                      <a
                        href={link.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={link.originalUrl}
                        className="inline-flex max-w-full items-center gap-1 truncate text-xs text-slate-500 hover:text-indigo-600"
                      >
                        <span className="truncate">{truncateUrl(link.originalUrl, 44)}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                      </a>
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-3 py-3.5">
                    <div className="inline-flex items-center gap-1.5">
                      <a
                        href={link.shortUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-xs font-medium text-indigo-700 hover:text-indigo-900 hover:underline"
                        title={link.shortUrl}
                      >
                        /r/{link.shortCode}
                      </a>
                      <button
                        type="button"
                        onClick={() => copy(link.shortUrl, link.id)}
                        className="cursor-pointer rounded p-1 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
                        aria-label={`Copy short URL for ${link.title ?? link.shortCode}`}
                        title="Copy short URL"
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-3 py-3.5">
                    <StatusCell link={link} />
                  </td>

                  <td className="whitespace-nowrap px-3 py-3.5 text-right font-semibold text-slate-900 tabular-nums">
                    {formatNumber(link.visitCount)}
                  </td>

                  <td
                    className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-500"
                    title={formatDateTime(link.createdAt)}
                  >
                    {formatShortDate(link.createdAt)}
                  </td>

                  <td
                    className="whitespace-nowrap px-3 py-3.5 text-xs text-slate-500"
                    title={link.expiresAt ? formatDateTime(link.expiresAt) : "Never expires"}
                  >
                    {link.expiresAt ? (
                      <span className={link.status === "EXPIRED" ? "text-rose-600" : ""}>
                        {formatShortDate(link.expiresAt)}
                      </span>
                    ) : (
                      <span className="text-slate-400">Never</span>
                    )}
                  </td>

                  <td className="whitespace-nowrap py-3.5 pl-3 pr-4 text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => copy(link.shortUrl, link.id)}
                        aria-label={`Copy ${link.shortCode}`}
                        title="Copy short URL"
                      >
                        {isCopied ? (
                          <Check className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onEditClick(link)}
                        aria-label={`Edit ${link.title ?? link.shortCode}`}
                        title="Edit link"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onDeleteClick(link)}
                        aria-label={`Delete ${link.title ?? link.shortCode}`}
                        title="Delete link"
                        className="hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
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
      <div className="space-y-3 md:hidden">
        {links.map((link) => {
          const isCopied = copiedKey === link.id;
          return (
            <div
              key={link.id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={link.shortUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-sm font-semibold text-indigo-700"
                    >
                      /r/{link.shortCode}
                    </a>
                    {link.category ? (
                      <Badge tone="indigo" className="px-2 py-0 text-[10px]">
                        {CATEGORY_LABELS[link.category]}
                      </Badge>
                    ) : null}
                  </div>
                  {link.title ? (
                    <p className="mt-0.5 truncate text-sm font-medium text-slate-900">
                      {link.title}
                    </p>
                  ) : null}
                </div>
                <StatusCell link={link} />
              </div>

              <a
                href={link.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 block truncate text-xs text-slate-500"
              >
                {truncateUrl(link.originalUrl, 52)}
              </a>

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>
                  <strong className="font-semibold text-slate-900 tabular-nums">
                    {formatNumber(link.visitCount)}
                  </strong>{" "}
                  visits
                </span>
                <span>Created {formatShortDate(link.createdAt)}</span>
                <span>
                  {link.expiresAt ? `Expires ${formatShortDate(link.expiresAt)}` : "Never expires"}
                </span>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => copy(link.shortUrl, link.id)}
                  className="flex-1"
                >
                  {isCopied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {isCopied ? "Copied" : "Copy"}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onEditClick(link)}
                  className="flex-1"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onDeleteClick(link)}
                  aria-label={`Delete ${link.shortCode}`}
                  className="text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination Footer */}
      {meta ? (
        <div className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500 sm:flex-row">
          <div className="flex items-center gap-3">
            <span>
              Showing <strong className="font-medium text-slate-800">{rangeStart}–{rangeEnd}</strong>{" "}
              of <strong className="font-medium text-slate-800">{meta.totalItems}</strong> links
            </span>
            <select
              aria-label="Rows per page"
              value={meta.limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              {[10, 20, 50].map((size) => (
                <option key={size} value={size}>
                  {size} / page
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              disabled={meta.page <= 1}
              onClick={() => onPageChange(meta.page - 1)}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </Button>
            <span className="px-2 tabular-nums">
              Page {meta.page} of {meta.totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={meta.page >= meta.totalPages}
              onClick={() => onPageChange(meta.page + 1)}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
