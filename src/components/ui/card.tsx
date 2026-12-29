import type { ComponentPropsWithRef } from "react";
import { cx } from "./classes";

export function Card({ className, ...props }: ComponentPropsWithRef<"div">) {
  return <div {...props} className={cx("min-w-0 rounded-mm-card border border-solid border-mm-border bg-mm-surface p-4 text-mm-text sm:p-5", className)} />;
}
