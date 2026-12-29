export type SubscriptionFrequency = "weekly" | "monthly" | "quarterly" | "yearly";
function parse(value:string):Date {
  const date=new Date(value+"T00:00:00Z");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)throw new Error("Enter a valid billing date.");
  return date;
}
/** 31 represents month-end; an explicitly selected non-month-end day stays fixed. */
export function subscriptionBillingAnchor(value:string):number {
  const date=parse(value);
  return date.getUTCDate()===new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate()?31:date.getUTCDate();
}
export function addSubscriptionBillingPeriod(value:string,frequency:SubscriptionFrequency,anchor=subscriptionBillingAnchor(value)):string {
  const date=parse(value);
  if(!Number.isInteger(anchor)||anchor<1||anchor>31)throw new Error("Invalid billing-day anchor.");
  if(frequency==="weekly")date.setUTCDate(date.getUTCDate()+7);
  else {
    const months=frequency==="monthly"?1:frequency==="quarterly"?3:frequency==="yearly"?12:0;
    if(!months)throw new Error("Invalid subscription frequency.");
    const target=date.getUTCMonth()+months;
    const lastDay=new Date(Date.UTC(date.getUTCFullYear(),target+1,0)).getUTCDate();
    date.setUTCDate(1);date.setUTCMonth(target);date.setUTCDate(Math.min(anchor,lastDay));
  }
  return date.toISOString().slice(0,10);
}
