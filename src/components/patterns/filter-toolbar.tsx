import type {ReactNode} from "react";
import {cx} from "@/components/ui/classes";
export function FilterToolbar({children,actions,className,fieldsClassName,label="Filters"}:{children:ReactNode;actions?:ReactNode;className?:string;fieldsClassName?:string;label?:string}){
 return <section aria-label={label} className={cx("mm-filter-bar flex min-w-0 flex-col gap-3",className)}>
  <div className={cx("grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] items-end gap-3",fieldsClassName)}>{children}</div>
  {actions!=null&&<div className="flex flex-wrap items-center justify-end gap-2">{actions}</div>}
 </section>;
}
