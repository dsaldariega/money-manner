/** Format a date-only ledger key in local time, without UTC shifts or changing persisted values. */
export function formatLedgerDate(value:string|null|undefined):string{
 if(!value)return "—";
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return value;
 const date=new Date(value+"T12:00:00");
 return Number.isFinite(date.getTime())?date.toLocaleDateString("en-PH",{year:"numeric",month:"short",day:"numeric"}):value;
}
