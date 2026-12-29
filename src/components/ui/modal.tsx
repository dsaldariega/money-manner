"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "./classes";

/** Fully styled modal surface with browser top-layer focus and accessibility semantics. */
export function Modal({ titleId, children, onClose, className, busy = false, drawer = false, wide = false }: {
  titleId: string; children: ReactNode; onClose: () => void; className?: string; busy?: boolean; drawer?: boolean; wide?: boolean;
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
    <dialog ref={ref} data-drawer={drawer} aria-labelledby={titleId} aria-busy={busy||undefined} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
      onClick={event => { if (event.target === event.currentTarget && !busy) { const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose(); } }}
      className={cx("fixed overscroll-contain overflow-y-auto border border-solid border-mm-border bg-mm-surface p-0 text-mm-text shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-[2px]", drawer ? "inset-y-0 right-auto left-0 m-0 h-dvh max-h-dvh w-[min(280px,calc(100vw-40px))] max-w-none rounded-none" : "inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] sm:max-h-[calc(100dvh-3rem)] sm:w-[calc(100%-3rem)] rounded-mm-dialog", !drawer && (wide ? "max-w-3xl" : "max-w-lg"), className)}>
      {children}
    </dialog>
  );
}
