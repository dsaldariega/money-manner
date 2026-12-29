"use client";
import { Button } from "./button";
import { Select } from "./select";
import {cx} from "./classes";

export const DEFAULT_PAGE_SIZE=25;
export const PAGE_SIZE_OPTIONS:readonly number[]=[25,50,100];
export function Pagination({count,page,rowsPerPage,onPageChange,onRowsPerPageChange,options=PAGE_SIZE_OPTIONS,label="Pagination",className,disabled=false}:{count:number;page:number;rowsPerPage:number;onPageChange:(page:number)=>void;onRowsPerPageChange?:(size:number)=>void;options?:readonly number[];label?:string;className?:string;disabled?:boolean}) {
 const size=Number.isFinite(rowsPerPage)&&rowsPerPage>0?Math.max(1,Math.floor(rowsPerPage)):DEFAULT_PAGE_SIZE;
 const total=Number.isFinite(count)?Math.max(0,Math.floor(count)):0;
 const last=Math.max(0,Math.ceil(total/size)-1),current=Math.min(Math.max(0,Number.isFinite(page)?Math.floor(page):0),last);
 // Keep an existing controlled size selectable until its feature adopts the new default.
 const sizes=Array.from(new Set([...options.filter(n=>Number.isInteger(n)&&n>0),size])).sort((a,b)=>a-b);
 return <nav aria-label={label} className={cx("flex flex-wrap items-end justify-between gap-3 rounded-mm-card border border-solid border-mm-border bg-mm-surface p-3",className)}>
  {onRowsPerPageChange&&<Select label="Rows per page" value={size} disabled={disabled} onValueChange={value=>onRowsPerPageChange(Number(value))}>{sizes.map(n=><option key={n} value={n}>{n}</option>)}</Select>}
  <div className="ml-auto flex flex-wrap items-center gap-2 text-sm"><span aria-live="polite" className="text-mm-muted tabular-nums">{total?current*size+1:0}–{Math.min((current+1)*size,total)} of {total}</span><Button variant="secondary" disabled={disabled||current===0} onClick={()=>onPageChange(current-1)}>Previous</Button><Button variant="secondary" disabled={disabled||current===last} onClick={()=>onPageChange(current+1)}>Next</Button></div>
 </nav>;
}
