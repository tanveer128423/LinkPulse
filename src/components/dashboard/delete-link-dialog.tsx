"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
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

  if (!link) return null;

  async function handleConfirm() {
    if (!link || deleteLink.isPending) return;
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
    <Modal titleId="delete-dialog-title" busy={deleteLink.isPending} onClose={onClose}>
      <div
        className="w-full rounded-2xl border border-black/8 bg-white p-6 shadow-[0_12px_32px_rgba(0,0,0,0.14)]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="delete-dialog-title" className="text-base font-medium text-[#0b3048]">
          Delete link
        </h2>
        <p className="mt-2 break-words text-sm leading-relaxed text-[#525252]">
          <span className="font-mono text-xs font-medium text-[#0b3048]">/r/{link.shortCode}</span>
          {link.title ? ` (${link.title})` : ""} will stop redirecting immediately. Its{" "}
          <span className="font-mono text-xs font-medium text-[#0b3048] tabular-nums">
            {formatNumber(link.visitCount)}
          </span>{" "}
          recorded visits will be removed permanently.
        </p>

        <div className="mt-6 flex items-center justify-end gap-2">
          <Button
            data-initial-focus
            variant="secondary"
            onClick={onClose}
            disabled={deleteLink.isPending}
          >
            Cancel
          </Button>
          <Button variant="danger" onClick={handleConfirm} loading={deleteLink.isPending}>
            Delete
          </Button>
        </div>
      </div>
    </Modal>
  );
}
