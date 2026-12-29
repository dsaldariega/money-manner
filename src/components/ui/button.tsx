import type { ComponentPropsWithRef } from "react";
import { LoaderCircle } from "lucide-react";
import { cx } from "./classes";

const variants = {
  primary: "border-transparent bg-mm-primary text-mm-on-primary hover:opacity-90",
  secondary: "border-mm-control-border bg-mm-surface text-mm-text hover:bg-mm-hover",
  ghost: "border-transparent bg-transparent text-mm-text hover:bg-mm-hover",
  danger: "border-transparent bg-mm-danger-surface text-mm-danger-text hover:opacity-90",
};

export type ButtonProps = ComponentPropsWithRef<"button"> & {
  variant?: keyof typeof variants;
  busy?: boolean;
  iconOnly?: boolean;
};

export function Button({ variant = "primary", type = "button", busy = false, iconOnly = false, disabled, className, children, ...props }: ButtonProps) {
  return (
    <button {...props} type={type} disabled={disabled || busy} aria-busy={busy || undefined}
      className={cx("mm-icon-action mm-focus inline-flex min-h-mm-control max-w-full cursor-pointer items-center justify-center gap-2 rounded-mm-control border border-solid font-sans text-sm font-semibold leading-5 transition-[background-color,color,opacity,transform] duration-120 motion-safe:enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none", iconOnly ? "size-11 shrink-0 p-0" : "px-4 py-2.5", variants[variant], className)}>
      <span className="relative inline-flex min-w-0 items-center justify-center gap-2"><span className={cx("mm-button-content inline-flex min-w-0 max-w-full flex-wrap items-center justify-center gap-2 break-words [&>svg]:shrink-0",busy&&"opacity-0")}>{children}</span>{busy&&<LoaderCircle aria-hidden="true" className="absolute size-4 animate-spin motion-reduce:animate-none"/>}</span>
    </button>
  );
}
