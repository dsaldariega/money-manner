"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "./classes";

/** Native modal dialog: browser focus trap, Escape, backdrop, and focus restoration. Mount only while open. */
export function Modal({ titleId, children, onClose, className, busy = false }: {
  titleId: string; children: ReactNode; onClose: () => void; className?: string; busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const previous = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
      className={cx("fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-mm-dialog border border-solid border-mm-border bg-mm-surface p-0 text-mm-text shadow-xl backdrop:bg-black/50", className)}>
      {children}
    </dialog>
  );
}
