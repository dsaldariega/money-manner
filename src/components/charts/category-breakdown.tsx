import {Progress} from "@/components/ui/progress";
import {FinancialAmount} from "@/components/patterns/financial-amount";
import {sumCurrencyAmounts} from "@/domain/currency";
export function CategoryBreakdown({rows,currency}:{rows:readonly {category:string;amount:number;transactionCount:number}[];currency:string}){
 const total=sumCurrencyAmounts(rows.map(row=>row.amount),currency);
 return <div className="flex w-full min-w-0 max-w-full flex-col gap-3">{rows.map(row=>{const percent=total>0?row.amount/total*100:0;return <div key={row.category} className="flex min-w-0 flex-col gap-1.5"><div className="flex flex-wrap items-baseline justify-between gap-2 text-sm"><strong className="min-w-0 break-words">{row.category}</strong><strong className="min-w-0"><FinancialAmount amount={row.amount} currency={currency}/></strong></div><Progress label={row.category+" ("+currency+")"} value={percent} tone="expense"/><div className="flex justify-between gap-2 text-xs text-mm-muted"><span>{row.transactionCount} transaction(s)</span><span>{percent.toFixed(1)}%</span></div></div>})}</div>;
}
