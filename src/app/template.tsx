import type { ReactNode } from "react";

// Next owns the route boundary and remounts the template for a new segment.
// Keep the shared shell mounted; loading.tsx supplies the route fallback.
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page-transition min-w-0">{children}</div>;
}
