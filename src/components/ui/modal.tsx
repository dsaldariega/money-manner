"use client";

import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { cx } from "./classes";

const ModalCloseContext=createContext<(()=>void)|null>(null);
export function useModalClose(){return useContext(ModalCloseContext);}

/** Fully styled modal surface with browser top-layer focus and accessibility semantics. */
export function Modal({ titleId, children, onClose, className, busy = false, drawer = false, wide = false, size, structured=false, canClose }: {
  titleId: string; children: ReactNode; onClose: () => void; className?: string; busy?: boolean; drawer?: boolean; wide?: boolean; size?:"small"|"standard"|"wide"; structured?:boolean; canClose?:()=>boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const closing = useRef<Animation|null>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const previous = document.activeElement;
    dialog.showModal();
    return () => {
      closing.current?.cancel();
      closing.current=null;
      dialog.inert=false;
      dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);
  function requestClose() {
    const dialog=ref.current;
    if(busy||closing.current||canClose?.()===false)return;
    if(!dialog||typeof dialog.animate!=="function"||window.matchMedia("(prefers-reduced-motion: reduce)").matches){onClose();return;}
    dialog.inert=true;
    const animation=dialog.animate(drawer?[{opacity:1,translate:"0 0"},{opacity:0,translate:"-12px 0"}]:[{opacity:1},{opacity:0}],{duration:160,easing:"ease-in",fill:"forwards"});
    closing.current=animation;
    void animation.finished.then(()=>{if(closing.current!==animation)return;closing.current=null;dialog.inert=false;animation.cancel();onClose();},()=>{if(closing.current===animation){closing.current=null;dialog.inert=false;}});
  }
  return (
    <dialog ref={ref} data-drawer={drawer} aria-labelledby={titleId} aria-busy={busy||undefined} onCancel={event => { event.preventDefault(); if (!busy) requestClose(); }}
      onClick={event => { if (event.target === event.currentTarget && !busy) { const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) requestClose(); } }}
      className={cx("fixed overscroll-contain border border-solid border-mm-border bg-mm-surface p-0 text-mm-text shadow-xl backdrop:bg-black/50 backdrop:backdrop-blur-[2px]", drawer ? "inset-y-0 right-auto left-0 m-0 h-dvh max-h-dvh w-[min(280px,calc(100vw-40px))] max-w-none rounded-none" : "inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] sm:max-h-[calc(100dvh-3rem)] sm:w-[calc(100%-3rem)] rounded-mm-dialog", !drawer && ((size??(wide?"wide":"standard"))==="wide"?"max-w-3xl":size==="small"?"max-w-sm":"max-w-lg"), structured&&!drawer?"overflow-visible":"overflow-y-auto", className)}>
      <ModalCloseContext.Provider value={requestClose}>{children}</ModalCloseContext.Provider>
    </dialog>
  );
}
