import "fake-indexeddb/auto";
import Dexie from "dexie";
import {afterEach,test} from "node:test";
import assert from "node:assert/strict";
import {closeLocalDatabase,getLocalDatabase,assertPersonalWorkspace} from "../local-database";
import {buildDemoData,generateDemoData} from "../demo-data";
import {DEMO_DATABASE_NAME,PERSONAL_DATABASE_NAME} from "../../lib/workspace-mode";
import {createCompleteWebCanonicalSnapshot} from "@/backup/contract/complete-adapters";

let demo=false;
Object.defineProperty(globalThis,"window",{configurable:true,value:{sessionStorage:{getItem:()=>demo?"1":null},dispatchEvent:()=>true}});
afterEach(async()=>{await closeLocalDatabase();demo=false;await Dexie.delete(DEMO_DATABASE_NAME);await Dexie.delete(PERSONAL_DATABASE_NAME);});

test("demo fixtures include balanced transfers and linked financial histories",()=>{
 const data=buildDemoData(new Date(2026,11,29,12));
 assert.equal(data.accounts.length,4);
 assert.ok(data.transactions.length>500);
 const entries=new Map(data.transactions.map(row=>[row.id,row]));
 assert.equal(entries.size,data.transactions.length);
 for(const row of data.transactions)assert.ok(row.transaction_date<="2026-12-29");
 for(const row of data.transactions.filter(row=>row.transfer_direction==="out")){
  const other=entries.get(row.transfer_group_id+"-in");
  assert.equal(other?.amount,row.amount);assert.equal(other?.transfer_direction,"in");
 }
 for(const row of data.contributions)assert.equal(entries.get("goal-contribution-"+row.id)?.amount,row.amount);
 for(const row of data.subscriptionPayments)assert.equal(entries.get("subscription-payment-"+row.id)?.amount,row.amount);
 for(const row of data.loanPayments)assert.equal(entries.get("loan-principal-"+row.id)?.amount,row.principal_paid);
});

test("demo generation and reset never replace personal records; backup is guarded",async()=>{
 const personal=getLocalDatabase();
 const date="2026-12-29T12:00:00.000Z";
 await personal.accounts.add({id:"real-account",name:"Real savings",account_type:"bank",currency:"PHP",opening_balance:12345,is_archived:false,createdAt:date,updatedAt:date});
 const now=new Date(2026,11,29,12);
 const seeded=await generateDemoData(false,now);
 assert.equal(seeded.generated,true);
 assert.equal((await personal.accounts.toArray()).length,1);
 await closeLocalDatabase();
 demo=true;
 const sample=getLocalDatabase();
 assert.equal(sample.name,DEMO_DATABASE_NAME);
 assert.equal(await sample.accounts.count(),4);
 assert.equal(await sample.accounts.get("real-account"),undefined);
 assert.throws(()=>assertPersonalWorkspace(),/Demo Space/);
 await assert.rejects(()=>createCompleteWebCanonicalSnapshot("test"),/Demo Space/);
 await sample.accounts.update("demo-cash",{name:"Edited demo"});
 assert.equal((await generateDemoData(false,now)).generated,false);
 assert.equal((await sample.accounts.get("demo-cash"))?.name,"Edited demo");
 await generateDemoData(true,now);
 assert.equal((await sample.accounts.get("demo-cash"))?.name,"Cash Wallet");
 await closeLocalDatabase();
 demo=false;
 assert.equal(getLocalDatabase().name,PERSONAL_DATABASE_NAME);
 assert.equal((await getLocalDatabase().accounts.get("real-account"))?.opening_balance,12345);
 assert.equal(await getLocalDatabase().accounts.count(),1);
});

test("all approved demo sizes preserve exact ledger count and unique linked identifiers",()=>{
 for(const size of [750,2000,10000] as const){
  const data=buildDemoData(new Date(2026,11,29,12),size);
  assert.equal(data.transactions.length,size);
  const entries=new Map(data.transactions.map(row=>[row.id,row]));
  assert.equal(entries.size,size);
  for(const row of data.transactions.filter(row=>row.transfer_direction==="out")){
   assert.equal(entries.get(row.transfer_group_id+"-in")?.amount,row.amount);
  }
  for(const row of data.contributions)assert.equal(entries.get("goal-contribution-"+row.id)?.amount,row.amount);
 }
});
test("opening an existing demo with another size does not replace it",async()=>{
 const now=new Date(2026,11,29,12);
 assert.equal((await generateDemoData(false,now,750)).transactions,750);
 assert.deepEqual(await generateDemoData(false,now,2000),{generated:false,transactions:750});
 assert.equal((await generateDemoData(true,now,2000)).transactions,2000);
});
