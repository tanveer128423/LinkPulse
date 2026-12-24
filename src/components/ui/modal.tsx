"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface ModalProps {
  children: ReactNode;
  titleId: string;
  busy: boolean;
  drawer?: boolean;
  onClose: () => void;
}

// Native modal dialog traps focus, marks background inert, and restores focus cleanly on close.
export function Modal({ children, titleId, busy, drawer, onClose }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const previous = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    element.showModal();
    element.querySelector<HTMLElement>("[data-initial-focus]")?.focus();

    return () => {
      element.close();
      document.body.style.overflow = prevOverflow;
      if (previous instanceof HTMLElement && previous.isConnected) {
        previous.focus();
      } else {
        document.getElementById("workspace-title")?.focus();
      }
    };
  }, []);

  function dismiss() {
    if (!busy) onClose();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-busy={busy}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
      className={
        "lp-modal " + (drawer ? "side-panel animate-drawer-in" : "confirm-panel animate-fade-in")
      }
    >
      {children}
    </dialog>
  );
}
