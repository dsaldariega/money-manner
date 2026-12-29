import { LoaderCircle } from "lucide-react";
import { cx } from "./classes";

export function LoadingState({ label = "Loading…", className }: { label?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true"
      className={cx("flex min-h-[240px] w-full flex-col items-center justify-center gap-3 font-sans text-sm text-mm-muted @lg:min-h-[300px]", className)}>
      <LoaderCircle aria-hidden="true" className="size-[30px] animate-spin text-mm-primary motion-reduce:animate-none" strokeWidth={2.2} />
      <span>{label}</span>
    </div>
  );
}
