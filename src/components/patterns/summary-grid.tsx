import type {ComponentPropsWithRef} from "react";
import {cx} from "@/components/ui/classes";
/** Auto-fit avoids reserving empty columns when there are only one or two metrics. */
export function SummaryGrid({className,...props}:ComponentPropsWithRef<"div">){
 return <div {...props} className={cx("grid w-full min-w-0 max-w-full grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] items-stretch gap-mm-grid",className)}/>;
}
