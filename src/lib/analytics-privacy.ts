export const ANALYTICS_DISABLED_KEY="moneymanner-analytics-disabled";
export const ANALYTICS_PREFERENCE_EVENT="moneymanner:analytics-preference";
const allowedPaths=new Set(["/","/accounts","/transactions","/budgets","/reports","/goals","/loans","/subscriptions","/recurring","/activity","/settings","/about","/privacy"]);
/** Accept only known static routes on the current origin. Do not send query strings or fragments. */
export function redactAnalyticsUrl(raw:string,origin:string):string|null {
 try {
  const url=new URL(raw,origin);
  if(url.origin!==origin||!allowedPaths.has(url.pathname))return null;
  return origin+url.pathname;
 }catch{return null;}
}
export function analyticsOptedOut():boolean {
 try {return window.localStorage.getItem(ANALYTICS_DISABLED_KEY)==="1";} catch {return true;}
}
export function browserPrivacySignal():boolean {
 return navigator.doNotTrack==="1"||(navigator as Navigator & {globalPrivacyControl?:boolean}).globalPrivacyControl===true;
}
