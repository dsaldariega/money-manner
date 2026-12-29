import { LoadingState } from "@/components/ui/loading-state";

/** Lightweight loading state constrained to the page content area. */
export function PageContentSkeleton({label}:{label?:string}={}) {
  return <LoadingState label={label} />;
}
