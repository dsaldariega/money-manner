"use client";
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { cx } from "./classes";
import {ScrollRegion} from "./scroll-region";
export function FloatingPanel({anchor,host,children,className,id,onDismiss,minWidth=0,align="start"}:{anchor:RefObject<HTMLElement|null>;host:HTMLElement;children:ReactNode;className?:string;id?:string;onDismiss:()=>void;minWidth?:number;align?:"start"|"end"}){
 const panel=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const trigger=anchor.current,element=panel.current;if(!trigger||!element)return;
  const place=()=>{
   const rect=trigger.getBoundingClientRect(),view=window.visualViewport;
   const leftEdge=view?.offsetLeft??0,topEdge=view?.offsetTop??0,width=view?.width??window.innerWidth,height=view?.height??window.innerHeight;
   const w=Math.max(0,Math.min(Math.max(rect.width,minWidth),width-16)),below=topEdge+height-rect.bottom-12,above=rect.top-topEdge-12;
   element.style.width=w+"px";
   const desired=Math.min(element.scrollHeight,360);
   const upward=below<desired&&above>below,maxHeight=Math.max(0,Math.min(360,upward?above:below));
   element.style.maxHeight=maxHeight+"px";
   element.style.left=Math.max(leftEdge+8,Math.min(align==="end"?rect.right-w:rect.left,leftEdge+width-w-8))+"px";
   element.style.top=Math.max(topEdge+8,Math.min(upward?rect.top-8-Math.min(desired,maxHeight):rect.bottom+8,topEdge+height-8-Math.min(desired,maxHeight)))+"px";
   element.style.visibility="visible";
  };
  place();
  const observer=new ResizeObserver(place);observer.observe(element);observer.observe(trigger);
  const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!trigger.contains(event.target)&&!element.contains(event.target))onDismiss();};
  const escape=(event:KeyboardEvent)=>{if(event.key==="Escape"){event.preventDefault();event.stopPropagation();onDismiss();trigger.focus();}};
  const scroll=(event:Event)=>{if(event.target instanceof Node&&element.contains(event.target))return;place();};
  document.addEventListener("pointerdown",outside,true);document.addEventListener("keydown",escape,true);window.addEventListener("resize",place);window.addEventListener("scroll",scroll,true);window.visualViewport?.addEventListener("resize",place);window.visualViewport?.addEventListener("scroll",place);
  return()=>{observer.disconnect();document.removeEventListener("pointerdown",outside,true);document.removeEventListener("keydown",escape,true);window.removeEventListener("resize",place);window.removeEventListener("scroll",scroll,true);window.visualViewport?.removeEventListener("resize",place);window.visualViewport?.removeEventListener("scroll",place);};
 },[anchor,host,onDismiss,minWidth,align]);
 return createPortal(<ScrollRegion ref={panel} tabIndex={-1} role="presentation" id={id} className={cx("mm-popover fixed z-[1600] overflow-y-auto overscroll-contain rounded-mm-card border border-mm-border bg-mm-surface p-1.5 text-mm-text shadow-xl",className)} style={{visibility:"hidden",top:0,left:0}}>{children}</ScrollRegion>,host);
}
