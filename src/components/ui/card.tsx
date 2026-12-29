import type { ComponentPropsWithRef } from "react";
import { cx } from "./classes";

export type CardProps=ComponentPropsWithRef<"div">&{padding?:"default"|"compact"|"none";tone?:"default"|"selected"};
export function Card({ className, padding="default",tone="default", ...props }: CardProps) {
  return <div {...props} className={cx("min-w-0 rounded-mm-card border border-solid border-mm-border text-mm-text shadow-mm-card",tone==="selected"?"bg-mm-selected":"bg-mm-surface",padding==="default"?"p-mm-card @2xl:p-mm-card-wide":padding==="compact"?"p-3 @lg:p-4":undefined,className)} />;
}
