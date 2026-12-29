"use client";
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { cx } from "./classes";
export function FloatingPanel({anchor,children,className,id,onDismiss,minWidth=0}:{anchor:RefObject<HTMLElement|null>;children:ReactNode;className?:string;id?:string;onDismiss:()=>void;minWidth?:number}){
 const panel=useRef<HTMLDivElement>(null);
 const [position,setPosition]=useState<{left:number;top:number;width:number;maxHeight:number}|null>(null);
 const host=anchor.current?.closest("dialog")??(typeof document!=="undefined"?document.body:null);
 useLayoutEffect(()=>{
  const trigger=anchor.current,element=panel.current;if(!trigger||!element)return;
  const place=()=>{
   const rect=trigger.getBoundingClientRect(),view=window.visualViewport;
   const leftEdge=view?.offsetLeft??0,topEdge=view?.offsetTop??0,width=view?.width??window.innerWidth,height=view?.height??window.innerHeight;
   const w=Math.min(Math.max(rect.width,minWidth),width-16),below=topEdge+height-rect.bottom-12,above=rect.top-topEdge-12;
   const upward=below<Math.min(element.scrollHeight,280)&&above>below,maxHeight=Math.max(60,Math.min(360,upward?above:below));
   setPosition({left:Math.max(leftEdge+8,Math.min(rect.left,leftEdge+width-w-8)),top:upward?Math.max(topEdge+8,rect.top-8-Math.min(element.scrollHeight,maxHeight)):rect.bottom+8,width:w,maxHeight});
  };
  place();
  const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!trigger.contains(event.target)&&!element.contains(event.target))onDismiss();};
  const escape=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();event.stopPropagation();onDismiss();trigger.focus();}};
  const scroll=(event:Event)=>{if(event.target instanceof Node&&element.contains(event.target))return;place();};
  document.addEventListener("pointerdown",outside,true);document.addEventListener("keydown",escape,true);window.addEventListener("resize",place);window.addEventListener("scroll",scroll,true);window.visualViewport?.addEventListener("resize",place);
  return()=>{document.removeEventListener("pointerdown",outside,true);document.removeEventListener("keydown",escape,true);window.removeEventListener("resize",place);window.removeEventListener("scroll",scroll,true);window.visualViewport?.removeEventListener("resize",place);};
 },[anchor,onDismiss,minWidth]);
 return host?createPortal(<div ref={panel} id={id} className={cx("mm-popover fixed z-[1600] overflow-y-auto overscroll-contain rounded-mm-card border border-mm-border bg-mm-surface p-1.5 text-mm-text shadow-xl",className)} style={position??{visibility:"hidden",top:0,left:0}}>{children}</div>,host):null;
}
