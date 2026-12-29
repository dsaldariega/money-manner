import {Accordion} from "@/components/ui/accordion";
import {ScrollRegion} from "@/components/ui/scroll-region";
import {formatCurrency} from "@/domain/currency";
import {cx} from "@/components/ui/classes";
export type CashFlowRow={label:string;income:number;expense:number};
/** Render supplied totals only; the feature owns dates, exclusions and currency grouping. */
export function IncomeExpenseChart({rows,currency}:{rows:readonly CashFlowRow[];currency:string}){
 const max=Math.max(1,...rows.flatMap(row=>[row.income,row.expense]));
 if(!rows.length)return <p className="m-0 py-6 text-center text-sm text-mm-muted">No monthly activity available.</p>;
 return <div className="flex w-full min-w-0 max-w-full flex-col gap-2.5">
  <div className="flex flex-wrap gap-4 text-xs text-mm-muted"><span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-3 rounded-sm bg-mm-income"/>Income</span><span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-3 rounded-sm bg-mm-expense"/>Expenses</span><span>{currency}</span></div>
  <ScrollRegion aria-label={"Scrollable income and expense chart ("+currency+")"} className="mm-chart-scroll"><div className="grid w-full gap-2 @lg:gap-3" style={{gridTemplateColumns:"repeat("+rows.length+",minmax(2.75rem,1fr))"}}>
   {rows.map((row,i)=><div key={i} className="flex min-w-0 flex-col items-center gap-2"><div className="flex h-[160px] w-full items-end justify-center gap-1 border-b border-mm-border @lg:h-[220px]" role="img" aria-label={row.label+": Income "+formatCurrency(row.income,currency)+", expenses "+formatCurrency(row.expense,currency)}>{([{value:row.income,tone:"income"},{value:row.expense,tone:"expense"}] as const).map(bar=><div key={bar.tone} title={bar.tone+": "+formatCurrency(bar.value,currency)} className={cx("w-[35%] max-w-12 rounded-t-md transition-[height] duration-300 motion-reduce:transition-none",bar.tone==="income"?"bg-mm-income":"bg-mm-expense")} style={{height:Math.max(0,bar.value/max*100)+"%"}}/>)}</div><span className="text-center text-xs text-mm-muted">{row.label}</span></div>)}
  </div></ScrollRegion>
  <Accordion title="View chart values"><div className="mt-2 flex flex-col gap-2 text-sm">{rows.map((row,i)=><div key={i} className="flex flex-wrap justify-between gap-2 border-b border-mm-border pb-2 last:border-0"><strong>{row.label}</strong><span className="min-w-0 break-words tabular-nums">Income {formatCurrency(row.income,currency)} · Expenses {formatCurrency(row.expense,currency)}</span></div>)}</div></Accordion>
 </div>;
}
