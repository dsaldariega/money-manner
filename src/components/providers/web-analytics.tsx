"use client";
import {isDemoMode} from "@/lib/workspace-mode";
import {Analytics,type BeforeSendEvent} from "@vercel/analytics/next";
import {analyticsOptedOut,browserPrivacySignal,redactAnalyticsUrl} from "@/lib/analytics-privacy";
function beforeSend(event:BeforeSendEvent):BeforeSendEvent|null {
 if(isDemoMode()||event.type!=="pageview"||analyticsOptedOut()||browserPrivacySignal())return null;
 const url=redactAnalyticsUrl(event.url,window.location.origin);
 return url?{...event,url}:null;
}
export function WebAnalytics(){return <Analytics beforeSend={beforeSend} debug={false}/>;}
