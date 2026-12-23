"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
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
      toast.error(err instanceof ApiClientError ? err.message : "Failed to delete link.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-dialog-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div>
            <h2 id="delete-dialog-title" className="text-base font-semibold text-slate-900">
              Delete this short link?
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
              <span className="font-mono text-xs font-medium text-slate-800">
                /r/{link.shortCode}
              </span>
              {link.title ? ` (${link.title})` : ""} will stop redirecting immediately, and its{" "}
              <strong className="font-medium text-slate-700">
                {formatNumber(link.visitCount)} recorded visits
              </strong>{" "}
              will be permanently removed.
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <Button variant="secondary" onClick={onClose} disabled={deleteLink.isPending}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleConfirm} loading={deleteLink.isPending}>
            Delete Link
          </Button>
        </div>
      </div>
    </div>
  );
}
