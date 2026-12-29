"use client";
import {useEffect,useRef,type ComponentPropsWithoutRef} from "react";
import {cx} from "./classes";

/** Keep the native scroll interaction and reveal the thumb only during scrolling.
 * An attribute avoids re-rendering the contents for every scroll event.
 */
export function ScrollRegion({className,onScroll,tabIndex=0,role="region",...props}:ComponentPropsWithoutRef<"div">){
 const hideTimer=useRef<number|null>(null);
 useEffect(()=>()=>{if(hideTimer.current!==null)window.clearTimeout(hideTimer.current);},[]);
 return <div {...props} tabIndex={tabIndex} role={role} className={cx("mm-focus mm-scroll-region",className)} onScroll={event=>{
  const viewport=event.currentTarget;
  viewport.setAttribute("data-scrolling","true");
  if(hideTimer.current!==null)window.clearTimeout(hideTimer.current);
  hideTimer.current=window.setTimeout(()=>{
   viewport.removeAttribute("data-scrolling");
   hideTimer.current=null;
  },800);
  onScroll?.(event);
 }}/>;
}
