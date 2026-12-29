import type {ReactNode} from "react";
import {cx} from "@/components/ui/classes";
export function FilterToolbar({children,actions,className,fieldsClassName,label="Filters",embedded=false}:{children:ReactNode;actions?:ReactNode;className?:string;fieldsClassName?:string;label?:string;embedded?:boolean}){
 return <section aria-label={label} className={cx("flex w-full min-w-0 flex-col gap-2",embedded&&actions!=null?"@4xl:flex-row @4xl:items-end":!embedded&&"mm-filter-bar",className)}>
  <div className={cx("grid min-w-0 flex-1 grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] items-end gap-2.5",fieldsClassName)}>{children}</div>
  {actions!=null&&<div className="flex shrink-0 flex-wrap items-center justify-end gap-1">{actions}</div>}
 </section>;
}
