import Dexie from "dexie";
import {getLocalDatabase} from "./local-database";
import {workspaceDatabaseName} from "@/lib/workspace-mode";
import {localLedgerDate} from "@/domain/ledger-kind";

type Entry={promise:Promise<unknown>;expires:number};
const MAX_AGE_MS=30_000;
const MAX_ENTRIES=24;
// Separate by actual database instance, not a route or a user-controlled cache key.
let caches=new WeakMap<object,Map<string,Entry>>();
let listening=false;
export function invalidateWorkspaceQueries(){caches=new WeakMap();}
function listen(){
 if(listening||typeof window==="undefined")return;
 listening=true;
 // Dexie reports committed writes, including direct table writes and other tabs.
 Dexie.on("storagemutated",invalidateWorkspaceQueries);
 window.addEventListener("budgetnest:data-changed",invalidateWorkspaceQueries);
 window.addEventListener("focus",invalidateWorkspaceQueries);
 window.addEventListener("pageshow",invalidateWorkspaceQueries);
 document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")invalidateWorkspaceQueries();});
}

/** UI-only read reuse. Never use for writes, financial validation, or backup snapshots. */
export async function readWorkspaceQuery<T>(key:string,read:()=>Promise<T>):Promise<T>{
 const db=getLocalDatabase();
 if(db.name!==workspaceDatabaseName())throw new Error("Workspace changed. Reopen the page.");
 if(Dexie.currentTransaction||typeof window==="undefined")return read();
 listen();
 const scopedKey=localLedgerDate()+":"+key;
 for(let attempt=0;attempt<2;attempt++){
  let cache=caches.get(db);
  if(!cache){cache=new Map();caches.set(db,cache);}
  let entry=cache.get(scopedKey);
  if(!entry||entry.expires<=Date.now()){
   if(cache.size>=MAX_ENTRIES){const first=cache.keys().next();if(!first.done)cache.delete(first.value);}
   const promise=Promise.resolve().then(read);
   entry={promise,expires:Date.now()+MAX_AGE_MS};
   cache.set(scopedKey,entry);
   const current=entry;
   void promise.catch(()=>{if(cache.get(scopedKey)===current)cache.delete(scopedKey);});
  }
  const result=await entry.promise as T;
  if(db!==getLocalDatabase()||db.name!==workspaceDatabaseName())throw new Error("Workspace changed. Reopen the page.");
  // Discard in-flight results invalidated by a committed write or workspace refresh.
  if(caches.get(db)===cache&&cache.get(scopedKey)===entry)return structuredClone(result);
 }
 // Heavy concurrent writes: fall back to a new authoritative read, without caching.
 const result=await read();
 if(db!==getLocalDatabase()||db.name!==workspaceDatabaseName())throw new Error("Workspace changed. Reopen the page.");
 return result;
}
