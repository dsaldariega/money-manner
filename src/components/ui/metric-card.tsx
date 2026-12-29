import type {ReactNode} from "react";
import {cx} from "./classes";
export function MetricCard({title,icon,values,detail,featured=false,className}:{title:string;icon:ReactNode;values:string[];detail:string;featured?:boolean;className?:string}) {
 return <section className={cx("relative isolate flex min-w-0 flex-col gap-3 overflow-hidden rounded-mm-card border p-mm-card @lg:p-mm-card-wide",featured?"min-h-[176px] border-mm-brand bg-mm-brand text-mm-hero-text @lg:col-span-2 @3xl:col-span-3":"border-mm-border bg-mm-surface text-mm-text shadow-mm-card",className)}>
   
   <div className="flex items-center justify-between gap-3"><p className={cx("m-0 text-sm font-medium",featured?"text-mm-hero-muted":"text-mm-muted")}>{title}</p><div aria-hidden="true" className={cx("grid size-11 shrink-0 place-items-center rounded-mm-control",featured?"bg-white/10 text-mm-hero-text":"bg-mm-selected text-mm-primary")}>{icon}</div></div>
   <div className="flex flex-col gap-1">{values.map((value,i)=><strong key={i} className={cx("mm-financial-figure tracking-tight",featured?"text-mm-hero font-bold":"text-mm-figure font-semibold")}>{value}</strong>)}</div>
   <p className={cx("m-0 mt-auto text-xs leading-relaxed",featured?"text-mm-hero-muted":"text-mm-muted")}>{detail}</p>
 </section>;
}
