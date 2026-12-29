import type {ReactNode} from "react";
import {cx} from "./classes";

export type MetricTone="neutral"|"income"|"expense"|"transfer";
export function MetricCard({title,icon,values,detail,featured=false,className,layout="stacked",tone="neutral"}:{title:string;icon?:ReactNode;values:readonly ReactNode[];detail?:ReactNode;featured?:boolean;className?:string;layout?:"stacked"|"inline";tone?:MetricTone}) {
 const iconBox=icon!=null?<div aria-hidden="true" className={cx("grid size-11 shrink-0 place-items-center rounded-mm-control",featured?"bg-white/10 text-mm-hero-text":"bg-mm-selected text-mm-primary")}>{icon}</div>:null;
 const label=<p className={cx("m-0 text-sm font-medium",featured?"text-mm-hero-muted":"text-mm-muted")}>{title}</p>;
 const figures=<div className="flex min-w-0 flex-col gap-1">{values.map((value,i)=><strong key={i} className={cx("mm-financial-figure min-w-0 tracking-tight",featured?"text-mm-hero font-bold":"text-mm-figure font-semibold",!featured&&(tone==="income"?"text-mm-income-text":tone==="expense"?"text-mm-expense-text":tone==="transfer"?"text-mm-transfer-text":undefined))}>{value}</strong>)}</div>;
 const note=detail!=null?<p className={cx("m-0 mt-auto text-xs leading-relaxed",featured?"text-mm-hero-muted":"text-mm-muted")}>{detail}</p>:null;
 return <section className={cx("relative isolate flex min-w-0 flex-col gap-3 overflow-hidden rounded-mm-card border p-mm-card @lg:p-mm-card-wide",featured?"min-h-[176px] border-mm-brand bg-mm-brand text-mm-hero-text @lg:col-span-2 @3xl:col-span-3":"border-mm-border bg-mm-surface text-mm-text shadow-mm-card",className)}>
  {layout==="inline"?<div className="flex min-w-0 items-center gap-3">{iconBox}<div className="flex min-w-0 flex-1 flex-col gap-1">{label}{figures}{note}</div></div>:<><div className="flex items-center justify-between gap-3">{label}{iconBox}</div>{figures}{note}</>}
 </section>;
}
