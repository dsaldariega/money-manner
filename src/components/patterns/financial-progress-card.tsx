import type {ReactNode} from "react";
import {Progress,type ProgressTone} from "@/components/ui/progress";
import {RecordCard,type RecordCardProps} from "./record-card";

export function FinancialProgressCard({figureLabel,figure,detail,progressLabel,progress,progressTone="primary",progressDetail,children,...record}:Omit<RecordCardProps,"children">&{figureLabel:string;figure:ReactNode;detail?:ReactNode;progressLabel:string;progress:number;progressTone?:ProgressTone;progressDetail?:ReactNode;children?:ReactNode}){
 return <RecordCard {...record}>
  <div className="min-w-0 border-t border-mm-border pt-3"><p className="m-0 text-xs text-mm-muted">{figureLabel}</p><div className="mm-financial-figure mt-1 text-mm-figure font-semibold tracking-tight">{figure}</div>{detail!=null&&<div className="mt-1 break-words text-sm text-mm-muted">{detail}</div>}</div>
  <Progress label={progressLabel} value={progress} tone={progressTone}/>
  {progressDetail!=null&&<div className="flex flex-wrap items-center justify-between gap-2 text-xs text-mm-muted">{progressDetail}</div>}
  {children}
 </RecordCard>;
}
