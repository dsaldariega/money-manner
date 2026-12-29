"use client";
import { Button } from "./button";
import { Select } from "./select";
import {cx} from "./classes";

import {DEFAULT_PAGE_SIZE,PAGE_SIZE_OPTIONS,paginationState} from "@/lib/pagination";
export {DEFAULT_PAGE_SIZE,PAGE_SIZE_OPTIONS};
export function Pagination({count,page,rowsPerPage,onPageChange,onRowsPerPageChange,options=PAGE_SIZE_OPTIONS,label="Pagination",className,disabled=false}:{count:number;page:number;rowsPerPage:number;onPageChange:(page:number)=>void;onRowsPerPageChange?:(size:number)=>void;options?:readonly number[];label?:string;className?:string;disabled?:boolean}) {
 const {size,total,last,current,sizes,first,end}=paginationState(count,page,rowsPerPage,options);
 return <nav aria-label={label} className={cx("flex flex-wrap items-end justify-between gap-3 rounded-mm-card border border-solid border-mm-border bg-mm-surface p-3",className)}>
  {onRowsPerPageChange&&<Select label="Rows per page" value={size} disabled={disabled} onValueChange={value=>onRowsPerPageChange(Number(value))}>{sizes.map(n=><option key={n} value={n}>{n}</option>)}</Select>}
  <div className="ml-auto flex flex-wrap items-center gap-2 text-sm"><span aria-live="polite" className="text-mm-muted tabular-nums">{first}–{end} of {total}</span><Button variant="secondary" disabled={disabled||current===0} onClick={()=>onPageChange(current-1)}>Previous</Button><Button variant="secondary" disabled={disabled||current===last} onClick={()=>onPageChange(current+1)}>Next</Button></div>
 </nav>;
}
