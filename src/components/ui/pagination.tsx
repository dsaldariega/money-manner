"use client";
import { Button } from "./button";
import { Select } from "./select";
import {ChevronLeft,ChevronRight} from "lucide-react";
import {cx} from "./classes";

import {DEFAULT_PAGE_SIZE,PAGE_SIZE_OPTIONS,paginationState} from "@/lib/pagination";
export {DEFAULT_PAGE_SIZE,PAGE_SIZE_OPTIONS};
export function Pagination({count,page,rowsPerPage,onPageChange,onRowsPerPageChange,options=PAGE_SIZE_OPTIONS,label="Pagination",className,disabled=false,embedded=false}:{count:number;page:number;rowsPerPage:number;onPageChange:(page:number)=>void;onRowsPerPageChange?:(size:number)=>void;options?:readonly number[];label?:string;className?:string;disabled?:boolean;embedded?:boolean}) {
 const {size,total,last,current,sizes,first,end}=paginationState(count,page,rowsPerPage,options);
 return <nav aria-label={label} className={cx("flex w-full min-w-0 max-w-full flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-sm",embedded?"mm-table-pagination":"border-t border-mm-border",className)}>
  {onRowsPerPageChange&&<Select label="Rows per page" layout="inline" value={String(size)} disabled={disabled} onValueChange={value=>onRowsPerPageChange(Number(value))}>{sizes.map(n=><option key={n} value={String(n)}>{n}</option>)}</Select>}
  <div className="ml-auto flex flex-wrap items-center gap-2 text-sm"><span aria-live="polite" className="text-mm-muted tabular-nums">{first}–{end} of {total}</span><Button variant="ghost" iconOnly aria-label="Previous page" title="Previous page" disabled={disabled||current===0} onClick={()=>onPageChange(current-1)}><ChevronLeft aria-hidden="true" className="size-5"/></Button><Button variant="ghost" iconOnly aria-label="Next page" title="Next page" disabled={disabled||current===last} onClick={()=>onPageChange(current+1)}><ChevronRight aria-hidden="true" className="size-5"/></Button></div>
 </nav>;
}
