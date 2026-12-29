import type {ReactNode} from "react";
import {cx} from "@/components/ui/classes";
export function FilterToolbar({children,actions,className,fieldsClassName,label="Filters",embedded=false}:{children:ReactNode;actions?:ReactNode;className?:string;fieldsClassName?:string;label?:string;embedded?:boolean}){
 return <section aria-label={label} className={cx("flex min-w-0 flex-col gap-3",!embedded&&"mm-filter-bar",className)}>
  <div className={cx("grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] items-end gap-3",fieldsClassName)}>{children}</div>
  {actions!=null&&<div className="flex flex-wrap items-center justify-end gap-2">{actions}</div>}
 </section>;
}
