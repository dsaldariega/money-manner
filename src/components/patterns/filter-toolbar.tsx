import type {ReactNode} from "react";
import {cx} from "@/components/ui/classes";
export function FilterToolbar({children,actions,className,fieldsClassName,layout,label="Filters",embedded=false}:{children:ReactNode;actions?:ReactNode;className?:string;fieldsClassName?:string;layout?:"search-one"|"search-two"|"search-three";label?:string;embedded?:boolean}){
 return <section aria-label={label} className={cx("flex w-full min-w-0 flex-col gap-2",embedded&&actions!=null?"@4xl:flex-row @4xl:items-end":!embedded&&"mm-filter-bar",className)}>
  <div data-filter-layout={layout} className={cx("grid min-w-0 flex-1 items-end gap-2.5",layout?"mm-filter-fields":"grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))]",fieldsClassName)}>{children}</div>
  {actions!=null&&<div className="flex shrink-0 flex-wrap items-center justify-end gap-1">{actions}</div>}
 </section>;
}
