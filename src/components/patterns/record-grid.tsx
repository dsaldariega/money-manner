import type {ComponentPropsWithoutRef} from "react";
import {cx} from "@/components/ui/classes";

/** Column density follows the page content container, not the device viewport. */
export function RecordGrid({layout,className,...props}:ComponentPropsWithoutRef<"div">&{layout:"accounts"|"progress"|"loans"|"schedules"}){
 return <div {...props} data-layout={layout} className={cx("mm-record-grid items-stretch",className)}/>;
}
