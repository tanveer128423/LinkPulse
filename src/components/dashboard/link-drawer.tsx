"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Check, Copy, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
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
  { label: "24h", hours: 24 },
  { label: "7d", hours: 24 * 7 },
  { label: "30d", hours: 24 * 30 },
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
    if (isPending) return;
    setFormError(null);
    setUrlError(null);

    const urlCheck = isSafeHttpUrl(originalUrl);
    if (!urlCheck.valid) {
      setUrlError(urlCheck.reason ?? "Enter a valid http:// or https:// URL");
      return;
    }

    const expiresIso = localDateTimeInputToIso(expiresAtInput);
    if (expiresAtInput.trim() && !expiresIso) {
      setFormError("Enter a valid expiration date and time, or clear the field");
      return;
    }

    const originalExpiryUnchanged =
      editingLink && expiresAtInput === toLocalDateTimeInput(editingLink.expiresAt);

    if (expiresIso && !originalExpiryUnchanged && new Date(expiresIso).getTime() <= Date.now()) {
      setFormError("Expiration date must be in the future");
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
        toast.success("Link updated");
      } else {
        const created = await createLink.mutateAsync({
          originalUrl: urlCheck.normalized ?? originalUrl.trim(),
          title: title.trim() || null,
          category: category ? category : null,
          expiresAt: expiresIso,
        });
        toast.success(`Created /r/${created.shortCode}`, {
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
        setFormError("Unable to save link");
      }
    }
  }

  return (
    <Modal drawer busy={isPending} titleId="link-drawer-title" onClose={onClose}>
      <div
        className="flex h-full w-full flex-col border-l border-black/8 bg-white shadow-[0_8px_32px_rgba(0,0,0,0.14)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-14 items-center justify-between border-b border-black/8 px-6">
          <h2 id="link-drawer-title" className="text-[15px] font-medium text-[#0b3048]">
            {isEditing ? "Edit link" : "Create link"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="cursor-pointer rounded-md p-1 text-[#737373] transition-colors duration-150 hover:bg-[#f4f4f5] hover:text-[#0b3048] disabled:opacity-50"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <form
          noValidate
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col overflow-y-auto px-6 py-6"
        >
          <div className="space-y-5 pb-6" inert={isPending}>
            {formError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#b91c1c]/20 bg-[#fef2f2] px-3 py-2 text-xs text-[#b91c1c]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>{formError}</span>
              </div>
            ) : null}

            {editingLink ? (
              <div className="rounded-lg border border-black/8 bg-[#fafafa] px-4 py-3">
                <span className="block text-xs text-[#737373]">Short URL</span>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-xs font-medium text-[#0b3048]">
                    {editingLink.shortUrl}
                  </span>
                  <button
                    type="button"
                    onClick={() => copy(editingLink.shortUrl, `drawer-${editingLink.id}`)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-black/10 bg-white px-2 py-1 text-xs font-medium text-[#525252] hover:text-[#0b3048]"
                  >
                    {copiedKey === `drawer-${editingLink.id}` ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#246137]" strokeWidth={1.75} />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : null}

            <div className="space-y-2">
              <label htmlFor="original-url" className="block text-sm font-medium text-[#0b3048]">
                Destination URL
              </label>
              <Input
                id="original-url"
                type="url"
                placeholder="https://example.com/page"
                value={originalUrl}
                onChange={(e) => {
                  setOriginalUrl(e.target.value);
                  if (urlError) setUrlError(null);
                }}
                hasError={Boolean(urlError)}
                data-initial-focus
                aria-invalid={Boolean(urlError)}
                aria-describedby={urlError ? "url-error" : undefined}
                required
              />
              {urlError ? (
                <p id="url-error" role="alert" className="text-sm text-[#b91c1c]">
                  {urlError}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <label htmlFor="link-title" className="block text-sm font-medium text-[#0b3048]">
                Title <span className="font-normal text-[#737373]">(optional)</span>
              </label>
              <Input
                id="link-title"
                type="text"
                maxLength={120}
                placeholder="Q1 product launch"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="link-category" className="block text-sm font-medium text-[#0b3048]">
                Category <span className="font-normal text-[#737373]">(optional)</span>
              </label>
              <select
                id="link-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as LinkCategory | "")}
                className="h-10 w-full rounded-lg border border-black/10 bg-white px-3 text-sm text-[#0b3048] transition-colors duration-150 focus:border-[#0b3048] focus:outline-none focus:ring-2 focus:ring-[#0b3048]/15"
              >
                <option value="">None</option>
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
              <label htmlFor="link-expiry" className="block text-sm font-medium text-[#0b3048]">
                Expiration <span className="font-normal text-[#737373]">(optional)</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {EXPIRY_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset.hours)}
                    className="h-9 cursor-pointer rounded-md border border-black/10 bg-[#fafafa] px-2.5 font-mono text-xs text-[#525252] transition-colors duration-150 hover:border-[#0b3048]/40 hover:bg-[#e9e8f8] hover:text-[#0b3048]"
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
              <p className="text-xs text-[#737373]">
                Local time ({Intl.DateTimeFormat().resolvedOptions().timeZone}). Leave blank for no
                expiry.
              </p>
            </div>
          </div>

          <div className="mt-auto flex items-center justify-end gap-2 border-t border-black/8 pt-5">
            <Button type="button" variant="secondary" onClick={onClose} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" loading={isPending}>
              {isEditing ? "Save changes" : "Create link"}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
