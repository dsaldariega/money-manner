import type {ReactNode} from "react";
import {cx} from "@/components/ui/classes";
import {LoadingState} from "@/components/ui/loading-state";
import {EmptyState} from "@/components/ui/empty-state";
import {Alert} from "@/components/ui/alert";

/** Presentation only: the feature owns records, filtering, mutations and page selection. */
export function ResponsiveRecords({desktop,mobile,footer,loading=false,error,empty=false,emptyTitle="No matching records",emptyDescription,emptyAction,breakpoint="standard"}:{desktop:ReactNode;mobile:ReactNode;footer?:ReactNode;loading?:boolean;error?:ReactNode;empty?:boolean;emptyTitle?:string;emptyDescription?:string;emptyAction?:ReactNode;breakpoint?:"standard"|"wide"}){
 return <div className="flex min-w-0 flex-col gap-3" aria-busy={loading||undefined}>
  {error?<Alert tone="error">{error}</Alert>:loading?<LoadingState label="Loading records…"/>:empty?<EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction}/>:<>
   <div className={cx("min-w-0",breakpoint==="wide"?"@3xl:hidden":"@2xl:hidden")}>{mobile}</div>
   <div className={cx("hidden min-w-0",breakpoint==="wide"?"@3xl:block":"@2xl:block")}>{desktop}</div>
  </>}
  {!error&&!loading&&footer}
 </div>;
}
