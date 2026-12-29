import type { ComponentPropsWithRef } from "react";
import { cx } from "./classes";

export type CardProps=ComponentPropsWithRef<"div">&{padding?:"default"|"compact"|"none";tone?:"default"|"selected"};
export function Card({ className, padding="default",tone="default", ...props }: CardProps) {
  return <div {...props} className={cx("w-full min-w-0 max-w-full rounded-mm-card border border-solid border-mm-border text-mm-text shadow-mm-card",tone==="selected"?"bg-mm-selected":"bg-mm-surface",padding==="default"?"p-mm-card":padding==="compact"?"p-3":undefined,className)} />;
}
