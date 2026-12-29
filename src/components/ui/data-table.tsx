import type { ReactNode } from "react";
import { cx } from "./classes";
export function DataTable({headers,children,className}:{headers:string[];children:ReactNode;className?:string}) {
 return <div tabIndex={0} role="region" aria-label="Scrollable data table" className={cx("mm-focus min-w-0 overscroll-contain overflow-auto rounded-mm-card border border-solid border-mm-border bg-mm-surface",className)}><table className="w-full min-w-[560px] border-separate border-spacing-0 text-left text-sm"><thead className="sticky top-0 z-10 bg-mm-surface"><tr>{headers.map((header,i)=><th key={i} scope="col" className="border-b border-solid border-mm-border bg-mm-selected/60 px-4 py-3.5 text-xs font-semibold text-mm-muted">{header}</th>)}</tr></thead><tbody className="[&_td]:border-b [&_td]:border-solid [&_td]:border-mm-border [&_td]:px-4 [&_td]:py-3 [&_td]:align-middle [&_td]:break-words [&_tr:last-child_td]:border-b-0 [&_tr:hover]:bg-mm-hover">{children}</tbody></table></div>;
}
