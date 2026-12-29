"use client";
import {useSyncExternalStore,useState} from "react";
import {CheckControl} from "@/components/ui/check-control";
import {ANALYTICS_DISABLED_KEY,ANALYTICS_PREFERENCE_EVENT,analyticsOptedOut,browserPrivacySignal} from "@/lib/analytics-privacy";
function subscribe(callback:()=>void){
 window.addEventListener("storage",callback);window.addEventListener(ANALYTICS_PREFERENCE_EVENT,callback);
 return()=>{window.removeEventListener("storage",callback);window.removeEventListener(ANALYTICS_PREFERENCE_EVENT,callback);};
}
export function AnalyticsPreference(){
 const optedOut=useSyncExternalStore(subscribe,analyticsOptedOut,()=>false);
 const privacySignal=useSyncExternalStore(subscribe,browserPrivacySignal,()=>false);
 const [error,setError]=useState("");
 function change(enabled:boolean){
  try{window.localStorage.setItem(ANALYTICS_DISABLED_KEY,enabled?"0":"1");setError("");window.dispatchEvent(new Event(ANALYTICS_PREFERENCE_EVENT));}
  catch{setError("Browser storage is unavailable. Analytics will not collect page-view events if the preference cannot be read.");}
 }
 return <div className="flex flex-col gap-2"><CheckControl toggle checked={!optedOut&&!privacySignal} disabled={privacySignal} onChange={change} label="Allow anonymous usage analytics"/><p className="m-0 text-xs leading-5 text-mm-muted">Applies to this browser. Production page views only; no financial data or custom interaction events. Your browser’s Do Not Track or Global Privacy Control signal takes priority. {privacySignal?"Your browser privacy signal is active.":""}</p>{error&&<p role="alert" className="text-sm text-mm-danger-text">{error}</p>}</div>;
}
