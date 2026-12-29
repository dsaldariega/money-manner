import type { ComponentPropsWithRef, ReactNode } from "react";
import { cx } from "./classes";
import {ScrollRegion} from "./scroll-region";

export type CardProps=ComponentPropsWithRef<"div">&{padding?:"default"|"compact"|"spacious"|"none";tone?:"default"|"selected"};
export function Card({ className, padding="default",tone="default", ...props }: CardProps) {
  return <div {...props} className={cx("w-full min-w-0 max-w-full rounded-mm-card border border-solid border-mm-border text-mm-text shadow-mm-card",tone==="selected"?"bg-mm-selected":"bg-mm-surface",padding==="default"?"p-mm-card":padding==="compact"?"p-3":padding==="spacious"?"p-5 @lg:p-6":undefined,className)} />;
}

/** Opt-in scrollable content for list cards; headings and actions remain outside. */
export function CardScrollBody({children,label,className}:{children:ReactNode;label:string;className?:string}){
 return <ScrollRegion aria-label={label} className={cx("mm-card-scroll-body min-h-0 w-full min-w-0 flex-1",className)}>{children}</ScrollRegion>;
}
