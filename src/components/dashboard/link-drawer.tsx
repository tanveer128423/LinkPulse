"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Check, Copy, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { useCreateLink, useUpdateLink } from "@/hooks/use-links";
import { ApiClientError } from "@/lib/api-client";
import {
  CATEGORY_LABELS,
  localDateTimeInputToIso,
  toLocalDateTimeInput,
} from "@/lib/formatters";
import { isSafeHttpUrl } from "@/lib/validators";
import type { LinkCategory, LinkDto } from "@/types";

interface LinkDrawerProps {
  open: boolean;
  editingLink: LinkDto | null;
  onClose: () => void;
}

const EXPIRY_PRESETS = [
  { label: "Never", hours: null },
  { label: "24 hours", hours: 24 },
  { label: "7 days", hours: 24 * 7 },
  { label: "30 days", hours: 24 * 30 },
] as const;

export function LinkDrawer({ open, editingLink, onClose }: LinkDrawerProps) {
  const isEditing = Boolean(editingLink);
  const createLink = useCreateLink();
  const updateLink = useUpdateLink();
  const { copiedKey, copy } = useCopyToClipboard();

  const [originalUrl, setOriginalUrl] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<LinkCategory | "">("");
  const [expiresAtInput, setExpiresAtInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [urlError, setUrlError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setUrlError(null);
    if (editingLink) {
      setOriginalUrl(editingLink.originalUrl);
      setTitle(editingLink.title ?? "");
      setCategory(editingLink.category ?? "");
      setExpiresAtInput(toLocalDateTimeInput(editingLink.expiresAt));
    } else {
      setOriginalUrl("");
      setTitle("");
      setCategory("");
      setExpiresAtInput("");
    }
  }, [open, editingLink]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isPending = createLink.isPending || updateLink.isPending;

  function applyPreset(hours: number | null) {
    if (hours === null) {
      setExpiresAtInput("");
      return;
    }
    const target = new Date(Date.now() + hours * 60 * 60 * 1000);
    setExpiresAtInput(toLocalDateTimeInput(target.toISOString()));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    setUrlError(null);

    const urlCheck = isSafeHttpUrl(originalUrl);
    if (!urlCheck.valid) {
      setUrlError(urlCheck.reason ?? "Enter a valid URL starting with http:// or https://.");
      return;
    }

    const expiresIso = localDateTimeInputToIso(expiresAtInput);
    if (expiresAtInput.trim() && !expiresIso) {
      setFormError("Enter a valid expiration date and time, or clear the field.");
      return;
    }

    const originalExpiryUnchanged =
      editingLink &&
      expiresAtInput === toLocalDateTimeInput(editingLink.expiresAt);

    if (expiresIso && !originalExpiryUnchanged && new Date(expiresIso).getTime() <= Date.now()) {
      setFormError("Expiration date must be in the future (or clear it to never expire).");
      return;
    }

    try {
      if (editingLink) {
        await updateLink.mutateAsync({
          id: editingLink.id,
          payload: {
            originalUrl: urlCheck.normalized ?? originalUrl.trim(),
            title: title.trim() || null,
            category: category ? category : null,
            ...(originalExpiryUnchanged ? {} : { expiresAt: expiresIso }),
          },
        });
        toast.success("Link updated successfully");
      } else {
        const created = await createLink.mutateAsync({
          originalUrl: urlCheck.normalized ?? originalUrl.trim(),
          title: title.trim() || null,
          category: category ? category : null,
          expiresAt: expiresIso,
        });
        toast.success(`Short link /r/${created.shortCode} created`, {
          action: {
            label: "Copy",
            onClick: () => copy(created.shortUrl, created.id),
          },
        });
      }
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFormError(err.message);
      } else {
        setFormError("Failed to save link. Please try again.");
      }
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="link-drawer-title"
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl animate-drawer-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="link-drawer-title" className="text-base font-semibold text-slate-900">
              {isEditing ? "Edit Link" : "Create Short Link"}
            </h2>
            <p className="text-xs text-slate-500">
              {isEditing
                ? "Update destination URL, label, or expiration date."
                : "Shorten a URL and optionally schedule expiration."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-y-auto px-6 py-5">
          <div className="space-y-5">
            {formError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            ) : null}

            {editingLink ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Short URL (immutable)
                </span>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-xs font-medium text-indigo-700">
                    {editingLink.shortUrl}
                  </span>
                  <button
                    type="button"
                    onClick={() => copy(editingLink.shortUrl, `drawer-${editingLink.id}`)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900"
                  >
                    {copiedKey === `drawer-${editingLink.id}` ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor="original-url" className="block text-sm font-medium text-slate-700">
                Destination URL <span className="text-rose-500">*</span>
              </label>
              <Input
                id="original-url"
                type="url"
                placeholder="https://example.com/campaign-page"
                value={originalUrl}
                onChange={(e) => {
                  setOriginalUrl(e.target.value);
                  if (urlError) setUrlError(null);
                }}
                hasError={Boolean(urlError)}
                autoFocus
                required
              />
              {urlError ? (
                <p className="text-xs text-rose-600">{urlError}</p>
              ) : (
                <p className="text-xs text-slate-400">Must start with http:// or https://</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="link-title" className="block text-sm font-medium text-slate-700">
                Title <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <Input
                id="link-title"
                type="text"
                maxLength={120}
                placeholder="e.g., Q1 Product Launch"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="link-category" className="block text-sm font-medium text-slate-700">
                Category <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <select
                id="link-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as LinkCategory | "")}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="">No category</option>
                {(Object.entries(CATEGORY_LABELS) as Array<[LinkCategory, string]>).map(
                  ([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div className="space-y-2">
              <label htmlFor="link-expiry" className="block text-sm font-medium text-slate-700">
                Expiration Date <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {EXPIRY_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset.hours)}
                    className="cursor-pointer rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <Input
                id="link-expiry"
                type="datetime-local"
                value={expiresAtInput}
                onChange={(e) => setExpiresAtInput(e.target.value)}
              />
              <p className="text-xs text-slate-400">
                Leave empty for a permanent link. Times are saved in UTC automatically.
              </p>
            </div>
          </div>

          <div className="mt-auto flex items-center justify-end gap-2.5 border-t border-slate-200 pt-5">
            <Button type="button" variant="secondary" onClick={onClose} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={isPending}>
              {isEditing ? "Save Changes" : "Create Link"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
