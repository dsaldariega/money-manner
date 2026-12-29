import type { ComponentPropsWithRef, ReactNode } from "react";
import { ArrowDown,ArrowUp,ArrowUpDown } from "lucide-react";
import { cx } from "./classes";
import {LoadingState} from "./loading-state";
import {Alert} from "./alert";

export type TableAlignment="start"|"center"|"end";
export type TableDensity="comfortable"|"compact";
export type DataTableColumn={
 id:string;header:ReactNode;width?:string|number;align?:TableAlignment;
 sort?:{direction:"ascending"|"descending"|"none";onToggle:()=>void};
};
export type DataTableProps={
 /** Existing string headers remain supported. Use columns for width, alignment and controlled sorting. */
 headers?:readonly string[];columns?:readonly DataTableColumn[];children?:ReactNode;
 label?:string;className?:string;density?:TableDensity;minWidth?:string|number;
 loading?:boolean;empty?:boolean;emptyMessage?:ReactNode;error?:ReactNode;footer?:ReactNode;embedded?:boolean;
};
const alignClass=(align:TableAlignment="start")=>align==="end"?"text-right":align==="center"?"text-center":"text-left";

export function TableCell({align="start",numeric=false,className,...props}:Omit<ComponentPropsWithRef<"td">,"align">&{align?:TableAlignment;numeric?:boolean}){
 return <td {...props} className={cx(alignClass(align),numeric&&"tabular-nums whitespace-nowrap",className)}/>;
}

/** One surface for a table and its controls. Do not clip floating menus or focus outlines. */
export function TablePanel({children,className}: {children:ReactNode;className?:string}){
 return <section className={cx("min-w-0 rounded-mm-card border border-solid border-mm-border bg-mm-surface shadow-mm-card",className)}>{children}</section>;
}

export function DataTable({headers,columns,children,label="Scrollable data table",className,density="comfortable",minWidth=560,loading=false,empty=false,emptyMessage="No matching records.",error,footer,embedded=false}:DataTableProps) {
 const cols:readonly DataTableColumn[]=columns??(headers??[]).map((header,i)=>({id:String(i),header}));
 const hasState=loading||Boolean(error)||empty;
 const content=<div tabIndex={0} role="region" aria-label={label} aria-busy={loading||undefined} className={cx("mm-focus min-w-0 overscroll-x-contain overflow-auto bg-mm-surface",embedded||footer!=null?undefined:"rounded-mm-card border border-solid border-mm-border",className)}>
  <table style={{minWidth}} className="w-full border-separate border-spacing-0 text-left text-sm">
   {columns&&<colgroup>{cols.map(column=><col key={column.id} style={column.width!==undefined?{width:column.width}:undefined}/>)}</colgroup>}
   <thead className="sticky top-0 z-10 bg-mm-surface"><tr>{cols.map(column=><th key={column.id} scope="col" aria-sort={column.sort?.direction} className={cx("border-b border-solid border-mm-border bg-mm-hover px-4 text-xs font-semibold whitespace-nowrap text-mm-text",density==="compact"?"py-2.5":"py-3.5",alignClass(column.align))}>
    {column.sort?<button type="button" onClick={column.sort.onToggle} className={cx("mm-focus inline-flex min-h-11 items-center gap-1.5 rounded-mm-control text-inherit",column.align==="end"&&"flex-row-reverse")}>{column.header}{column.sort.direction==="ascending"?<ArrowUp aria-hidden="true" className="size-3.5"/>:column.sort.direction==="descending"?<ArrowDown aria-hidden="true" className="size-3.5"/>:<ArrowUpDown aria-hidden="true" className="size-3.5"/>}</button>:column.header}
   </th>)}</tr></thead>
   <tbody className={cx("[&_td]:border-b [&_td]:border-solid [&_td]:border-mm-border [&_td]:px-4 [&_td]:align-middle [&_td]:break-words [&_tr:last-child_td]:border-b-0 [&_tr:hover]:bg-mm-hover",density==="compact"?"[&_td]:py-2":"[&_td]:py-3")}>
    {hasState?<tr><td colSpan={Math.max(1,cols.length)}>{loading?<LoadingState label="Loading records…"/>:error?<Alert tone="error">{error}</Alert>:<p role="status" className="m-0 py-8 text-center text-sm text-mm-muted">{emptyMessage}</p>}</td></tr>:children}
   </tbody>
  </table>
 </div>;
 return footer!=null?(embedded?<>{content}{footer}</>:<TablePanel>{content}{footer}</TablePanel>):content;
}
