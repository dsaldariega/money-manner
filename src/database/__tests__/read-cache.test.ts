import "fake-indexeddb/auto";
import Dexie from "dexie";
import {afterEach,test} from "node:test";
import assert from "node:assert/strict";
import {closeLocalDatabase,getLocalDatabase} from "../local-database";
import {invalidateWorkspaceQueries,readWorkspaceQuery} from "../read-cache";
import {listLocalAccounts} from "../view-queries";
import {saveLocalAccount,updateLocalAccount} from "../repository";
import {DEMO_DATABASE_NAME,PERSONAL_DATABASE_NAME} from "../../lib/workspace-mode";

let demo=false;
const browser=Object.assign(new EventTarget(),{sessionStorage:{getItem:()=>demo?"1":null}});
const doc=Object.assign(new EventTarget(),{visibilityState:"visible"});
Object.defineProperty(globalThis,"window",{configurable:true,value:browser});
Object.defineProperty(globalThis,"document",{configurable:true,value:doc});
afterEach(async()=>{
 invalidateWorkspaceQueries();
 await closeLocalDatabase();
 demo=false;
 await Dexie.delete(PERSONAL_DATABASE_NAME);
 await Dexie.delete(DEMO_DATABASE_NAME);
});
function deferred<T>(){
 let resolve!:(value:T)=>void;
 const promise=new Promise<T>(done=>{resolve=done;});
 return {promise,resolve};
}

test("concurrent and repeated queries share one read and return independent copies",async()=>{
 await getLocalDatabase().open();
 let calls=0;
 const pending=deferred<{amount:number}[]>();
 const read=()=>{calls++;return pending.promise;};
 const a=readWorkspaceQuery("shared",read),b=readWorkspaceQuery("shared",read);
 pending.resolve([{amount:100}]);
 const [first,second]=await Promise.all([a,b]);
 assert.equal(calls,1);
 first[0].amount=999;
 assert.equal(second[0].amount,100);
 assert.deepEqual(await readWorkspaceQuery("shared",read),[{amount:100}]);
 assert.equal(calls,1);
});

test("a rejected query is not retained",async()=>{
 await getLocalDatabase().open();
 let calls=0;
 const read=async()=>{if(++calls===1)throw new Error("Read failed");return 42;};
 await assert.rejects(readWorkspaceQuery("failure",read),/Read failed/);
 assert.equal(await readWorkspaceQuery("failure",read),42);
 assert.equal(calls,2);
});

test("invalidation while a read is pending discards its stale result",async()=>{
 await getLocalDatabase().open();
 let calls=0;
 const started=deferred<void>(),first=deferred<number>();
 const read=()=>{calls++;if(calls===1){started.resolve(undefined);return first.promise;}return Promise.resolve(200);};
 const result=readWorkspaceQuery("race",read);
 await started.promise;
 invalidateWorkspaceQueries();
 first.resolve(100);
 assert.equal(await result,200);
 assert.equal(calls,2);
});

test("committed direct database writes invalidate display queries",async()=>{
 const db=getLocalDatabase();
 await db.open();
 await saveLocalAccount({id:"cash",name:"Cash",account_type:"cash",currency:"PHP",opening_balance:100,is_archived:false},false);
 assert.equal((await listLocalAccounts())[0].opening_balance,100);
 await db.accounts.update("cash",{opening_balance:250});
 assert.equal((await listLocalAccounts())[0].opening_balance,250);
 await updateLocalAccount("cash",{opening_balance:300});
 assert.equal((await listLocalAccounts())[0].opening_balance,300);
});

test("explicit refresh and returning to a visible tab invalidate cached reads",async()=>{
 await getLocalDatabase().open();
 let calls=0;
 const read=async()=>++calls;
 assert.equal(await readWorkspaceQuery("refresh",read),1);
 assert.equal(await readWorkspaceQuery("refresh",read),1);
 browser.dispatchEvent(new Event("budgetnest:data-changed"));
 assert.equal(await readWorkspaceQuery("refresh",read),2);
 browser.dispatchEvent(new Event("focus"));
 assert.equal(await readWorkspaceQuery("refresh",read),3);
 doc.dispatchEvent(new Event("visibilitychange"));
 assert.equal(await readWorkspaceQuery("refresh",read),4);
});

test("closing and reopening the database keeps personal and demo reads isolated",async()=>{
 await getLocalDatabase().open();
 await saveLocalAccount({id:"same",name:"Personal",account_type:"cash",currency:"PHP",opening_balance:100,is_archived:false},false);
 assert.equal((await listLocalAccounts())[0].name,"Personal");
 await closeLocalDatabase();
 demo=true;
 await getLocalDatabase().open();
 await saveLocalAccount({id:"same",name:"Demo",account_type:"cash",currency:"PHP",opening_balance:999,is_archived:false},false);
 assert.equal((await listLocalAccounts())[0].name,"Demo");
 await closeLocalDatabase();
 demo=false;
 assert.equal((await listLocalAccounts())[0].name,"Personal");
});

test("a pending query cannot resolve into a different workspace",async()=>{
 await getLocalDatabase().open();
 const started=deferred<void>(),pending=deferred<number>();
 const result=readWorkspaceQuery("switch",()=>{started.resolve(undefined);return pending.promise;});
 await started.promise;
 demo=true;
 pending.resolve(100);
 await assert.rejects(result,/Workspace changed/);
});
