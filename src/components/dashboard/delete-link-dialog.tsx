"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useDeleteLink } from "@/hooks/use-links";
import { ApiClientError } from "@/lib/api-client";
import { formatNumber } from "@/lib/formatters";
import type { LinkDto } from "@/types";

interface DeleteLinkDialogProps {
  link: LinkDto | null;
  onClose: () => void;
  onDeleted: () => void;
}

export function DeleteLinkDialog({ link, onClose, onDeleted }: DeleteLinkDialogProps) {
  const deleteLink = useDeleteLink();

  useEffect(() => {
    if (!link) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [link, onClose]);

  if (!link) return null;

  async function handleConfirm() {
    if (!link) return;
    try {
      await deleteLink.mutateAsync(link.id);
      toast.success(`Deleted /r/${link.shortCode}`);
      onDeleted();
      onClose();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Unable to delete link");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-dialog-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-black/8 bg-white p-6 shadow-[0_12px_32px_rgba(0,0,0,0.12)]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="delete-dialog-title" className="text-base font-medium text-[#171717]">
          Delete link
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#525252]">
          <span className="font-mono text-xs font-medium text-[#171717]">
            /r/{link.shortCode}
          </span>
          {link.title ? ` (${link.title})` : ""} will stop redirecting immediately. Its{" "}
          <span className="font-mono text-xs font-medium text-[#171717] tabular-nums">
            {formatNumber(link.visitCount)}
          </span>{" "}
          recorded visits will be removed permanently.
        </p>

        <div className="mt-6 flex items-center justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={deleteLink.isPending}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleConfirm} loading={deleteLink.isPending}>
            Delete
          </Button>
        </div>
      </div>
    </div>
  );
}
