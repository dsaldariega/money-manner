import {localLedgerDate} from "./ledger-kind";
export type FinancePeriod="month"|"lastMonth"|"90days"|"year"|"all";
export const financePeriodOptions:readonly {value:FinancePeriod;label:string}[]=[
 {value:"month",label:"This month"},{value:"lastMonth",label:"Last month"},{value:"90days",label:"Last 90 days"},{value:"year",label:"This year"},{value:"all",label:"All time"}
];
export function financeRange(period:FinancePeriod,now:Date){
 const end=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12);
 let start=new Date(end.getFullYear(),end.getMonth(),1,12);
 if(period==="lastMonth"){start=new Date(end.getFullYear(),end.getMonth()-1,1,12);end.setDate(0);}
 else if(period==="90days"){start=new Date(end);start.setDate(start.getDate()-89);}
 else if(period==="year")start=new Date(end.getFullYear(),0,1,12);
 else if(period==="all")return {start:"0001-01-01",end:localLedgerDate(end)};
 return {start:localLedgerDate(start),end:localLedgerDate(end)};
}
