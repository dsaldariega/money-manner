"use client";
import {Select} from "@/components/ui/select";
import {financePeriodOptions,type FinancePeriod} from "@/domain/period";
export function ReportingPeriodSelect({value,onChange,disabled=false}:{value:FinancePeriod;onChange:(value:FinancePeriod)=>void;disabled?:boolean}){
 return <Select label="Reporting period" value={value} disabled={disabled} onValueChange={next=>{const option=financePeriodOptions.find(item=>item.value===next);if(option)onChange(option.value);}}>{financePeriodOptions.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</Select>;
}
