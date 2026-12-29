/** Format a date-only ledger key in local time, without UTC shifts or changing persisted values. */
export function formatLedgerDate(value:string|null|undefined):string{
 if(!value)return "—";
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return value;
 const date=new Date(value+"T12:00:00");
 const [year,month,day]=value.split("-").map(Number);
 if(!Number.isFinite(date.getTime())||date.getFullYear()!==year||date.getMonth()+1!==month||date.getDate()!==day)return value;
 return date.toLocaleDateString("en-PH",{year:"numeric",month:"short",day:"numeric"});
}
