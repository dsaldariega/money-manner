import type {ReactNode} from "react";
import {cx} from "@/components/ui/classes";
export function SectionHeader({title,description,actions,as:Heading="h2",className}:{title:ReactNode;description?:ReactNode;actions?:ReactNode;as?:"h2"|"h3";className?:string}){
 return <div className={cx("flex min-w-0 flex-wrap items-start justify-between gap-3",className)}>
  <div className="min-w-0 flex-1"><Heading className={cx("m-0 break-words font-semibold tracking-tight",Heading==="h2"?"text-xl":"text-base")}>{title}</Heading>{description!=null&&<p className="mt-1 mb-0 text-sm leading-relaxed text-mm-muted">{description}</p>}</div>
  {actions!=null&&<div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div>}
 </div>;
}
