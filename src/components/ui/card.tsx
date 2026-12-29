import type { ComponentPropsWithRef } from "react";
import { cx } from "./classes";

export function Card({ className, ...props }: ComponentPropsWithRef<"div">) {
  return <div {...props} className={cx("min-w-0 rounded-mm-card border border-solid border-mm-border bg-mm-surface p-mm-card text-mm-text shadow-mm-card @2xl:p-mm-card-wide", className)} />;
}
