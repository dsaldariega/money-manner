import { cx } from "./classes";
export type ProgressTone="primary"|"success"|"warning"|"error"|"income"|"expense"|"transfer";
export function Progress({value,label,tone="primary"}:{value:number;label:string;tone?:ProgressTone}) {
  const safe=Math.max(0,Math.min(100,Number.isFinite(value)?value:0));
  return <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(safe)} className="h-2 min-w-0 overflow-hidden rounded-full bg-mm-progress-track"><div className={cx("h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none",tone==="success"||tone==="income"?"bg-mm-income":tone==="warning"?"bg-mm-progress-warning":tone==="error"||tone==="expense"?"bg-mm-progress-expense":tone==="transfer"?"bg-mm-transfer":"bg-mm-primary")} style={{width:safe+"%"}}/></div>;
}
