"use client";
import { Button } from "./button";
import { Select } from "./select";
export function Pagination({count,page,rowsPerPage,onPageChange,onRowsPerPageChange,options=[50,100,250]}:{count:number;page:number;rowsPerPage:number;onPageChange:(page:number)=>void;onRowsPerPageChange?:(size:number)=>void;options?:number[]}) {
 const last=Math.max(0,Math.ceil(count/rowsPerPage)-1),current=Math.min(Math.max(0,page),last);
 return <div className="flex flex-wrap items-end justify-between gap-3 rounded-mm-card border border-solid border-mm-border bg-mm-surface p-3">{onRowsPerPageChange&&<Select label="Rows per page" value={rowsPerPage} onChange={e=>onRowsPerPageChange(Number(e.target.value))}>{options.map(n=><option key={n} value={n}>{n}</option>)}</Select>}<div className="ml-auto flex flex-wrap items-center gap-2 text-sm"><span className="text-mm-muted">{count?current*rowsPerPage+1:0}–{Math.min((current+1)*rowsPerPage,count)} of {count}</span><Button variant="secondary" disabled={current===0} onClick={()=>onPageChange(current-1)}>Previous</Button><Button variant="secondary" disabled={current===last} onClick={()=>onPageChange(current+1)}>Next</Button></div></div>;
}
