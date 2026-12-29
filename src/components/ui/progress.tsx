import { cx } from "./classes";
export function Progress({value,label,tone="primary"}:{value:number;label:string;tone?:"primary"|"success"|"warning"|"error"}) {
  const safe=Math.max(0,Math.min(100,Number.isFinite(value)?value:0));
  return <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(safe)} className="h-3 min-w-0 overflow-hidden rounded-full bg-mm-hover"><div className={cx("h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none",tone==="success"?"bg-mm-income":tone==="warning"?"bg-mm-warning":tone==="error"?"bg-mm-expense":"bg-mm-primary")} style={{width:safe+"%"}}/></div>;
}
