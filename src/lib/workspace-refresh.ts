import {workspaceDatabaseName} from "./workspace-mode";
export function connectWorkspaceRefresh(){
 const event="budgetnest:data-changed",key="moneymanner:workspace-revision:"+workspaceDatabaseName();
 let remote=false,timer:number|undefined;
 const refresh=()=>{remote=true;try{window.dispatchEvent(new Event(event));}finally{remote=false;}};
 const publish=()=>{if(remote)return;try{window.localStorage.setItem(key,Date.now()+":"+Math.random());}catch{/* storage may be unavailable */}};
 const onStorage=(e:StorageEvent)=>{if(e.key!==key||!e.newValue)return;window.clearTimeout(timer);timer=window.setTimeout(refresh,80);};
 const onVisibility=()=>{if(document.visibilityState==="visible")refresh();};
 window.addEventListener(event,publish);window.addEventListener("storage",onStorage);document.addEventListener("visibilitychange",onVisibility);
 return()=>{window.clearTimeout(timer);window.removeEventListener(event,publish);window.removeEventListener("storage",onStorage);document.removeEventListener("visibilitychange",onVisibility);};
}
