import type { ComponentPropsWithRef, ReactNode } from "react";
import { ArrowDown,ArrowUp,ArrowUpDown } from "lucide-react";
import { cx } from "./classes";
import {LoadingState} from "./loading-state";
import {Alert} from "./alert";
import {ScrollRegion} from "./scroll-region";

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
 /** Opt into a viewport-aware vertical cap for long main lists. */
 bounded?:boolean;
};
const alignClass=(align:TableAlignment="start")=>align==="end"?"text-right":align==="center"?"text-center":"text-left";

export function TableCell({align="start",numeric=false,className,...props}:Omit<ComponentPropsWithRef<"td">,"align">&{align?:TableAlignment;numeric?:boolean}){
 return <td {...props} className={cx(alignClass(align),numeric&&"tabular-nums whitespace-nowrap",className)}/>;
}

/** One rectangular table frame with an integrated toolbar, rows and footer. */
export function TablePanel({children,toolbar,className}: {children:ReactNode;toolbar?:ReactNode;className?:string}){
 return <section className={cx("mm-table-frame w-full min-w-0 max-w-full",className)}>
  {toolbar!=null&&<div className="w-full min-w-0 border-b border-mm-border p-3 @lg:p-4">{toolbar}</div>}
  {children}
 </section>;
}

export function DataTable({headers,columns,children,label="Scrollable data table",className,density="comfortable",minWidth=560,loading=false,empty=false,emptyMessage="No matching records.",error,footer,embedded=false,bounded=false}:DataTableProps) {
 const cols:readonly DataTableColumn[]=columns??(headers??[]).map((header,i)=>({id:String(i),header}));
 const hasState=loading||Boolean(error)||empty;
 const content=<ScrollRegion aria-label={label} aria-busy={loading||undefined} className={cx("mm-table-scroll w-full min-w-0 max-w-full overflow-auto",embedded||footer!=null?undefined:"mm-table-frame",bounded&&"mm-table-scroll-bounded",className)}>
  <table aria-label={label} style={{minWidth}} className="mm-data-table" data-density={density}>
   {columns&&<colgroup>{cols.map(column=><col key={column.id} style={column.width!==undefined?{width:column.width}:undefined}/>)}</colgroup>}
   <thead className="mm-table-head"><tr>{cols.map(column=><th key={column.id} scope="col" aria-sort={column.sort?.direction} className={cx("whitespace-nowrap",alignClass(column.align))}>
    {column.sort?<button type="button" onClick={column.sort.onToggle} className={cx("mm-focus inline-flex min-h-11 items-center gap-1.5 rounded-mm-control text-inherit",column.align==="end"&&"flex-row-reverse")}>{column.header}{column.sort.direction==="ascending"?<ArrowUp aria-hidden="true" className="size-3.5"/>:column.sort.direction==="descending"?<ArrowDown aria-hidden="true" className="size-3.5"/>:<ArrowUpDown aria-hidden="true" className="size-3.5"/>}</button>:column.header}
   </th>)}</tr></thead>
   <tbody className="mm-table-body">
    {hasState?<tr><td colSpan={Math.max(1,cols.length)}>{loading?<LoadingState label="Loading records…"/>:error?<Alert tone="error">{error}</Alert>:<p role="status" className="m-0 py-8 text-center text-sm text-mm-muted">{emptyMessage}</p>}</td></tr>:children}
   </tbody>
  </table>
 </ScrollRegion>;
 return footer!=null?(embedded?<>{content}{footer}</>:<TablePanel>{content}{footer}</TablePanel>):content;
}
