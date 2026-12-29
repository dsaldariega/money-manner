import "fake-indexeddb/auto";import test from "node:test";import assert from "node:assert/strict";import Dexie from "dexie";import {getLocalDatabase,closeLocalDatabase} from "../local-database";import {importLocalTransactionBatch} from "../csv-import";import type {TransactionCsvRow} from "@/backup/csv/transaction-csv";
test("CSV import rolls back invalid rows and skips repeated IDs",async()=>{Object.defineProperty(globalThis,"window",{value:{dispatchEvent(){}},configurable:true});await closeLocalDatabase();await Dexie.delete("BudgetNest");const db=getLocalDatabase(),now=new Date().toISOString();await db.accounts.put({id:"cash",name:"Cash",currency:"PHP",account_type:"cash",opening_balance:0,is_archived:false,createdAt:now,updatedAt:now});const row:TransactionCsvRow={id:"entry",account_id:"cash",transaction_type:"expense",amount:10,category:"Food",description:null,transaction_date:"2026-12-01",transfer_group_id:null,transfer_direction:null};try{await assert.rejects(importLocalTransactionBatch([row,{...row,id:"bad",amount:1.001}]));assert.equal(await db.transactions.count(),0);assert.deepEqual(await importLocalTransactionBatch([row]),{imported:1,skipped:0});assert.deepEqual(await importLocalTransactionBatch([row]),{imported:0,skipped:1});}finally{await closeLocalDatabase();await Dexie.delete("BudgetNest");}});

test("CSV distinguishes reviewed matches from repeated IDs, including tombstones",async()=>{
 Object.defineProperty(globalThis,"window",{value:{dispatchEvent(){}},configurable:true});await closeLocalDatabase();await Dexie.delete("BudgetNest");
 const db=getLocalDatabase(),now=new Date().toISOString();
 await db.accounts.put({id:"cash",name:"Cash",currency:"PHP",account_type:"cash",opening_balance:0,is_archived:false,createdAt:now,updatedAt:now});
 const row:TransactionCsvRow={id:"one",account_id:"cash",transaction_type:"expense",amount:10,category:"Food",description:"Lunch",transaction_date:"2026-12-01",transfer_group_id:null,transfer_direction:null};
 try{
  const {previewLocalTransactionBatch}=await import("../csv-import");
  await importLocalTransactionBatch([row]);
  const second={...row,id:"two"};
  const plan=await previewLocalTransactionBatch([row,second]);
  assert.equal(plan.exactDuplicates,1);assert.equal(plan.units[0].potentialDuplicate,true);
  assert.deepEqual(await importLocalTransactionBatch([second]),{imported:0,skipped:1});
  assert.deepEqual(await importLocalTransactionBatch([second],["row:two"]),{imported:1,skipped:0});
  await db.transactions.update("one",{deletedAt:now});
  assert.deepEqual(await importLocalTransactionBatch([row],["row:one"]),{imported:0,skipped:1});
  const demo={...row,id:"demo-csv-test"};
  assert.equal((await previewLocalTransactionBatch([demo])).invalidRows,1);
  await assert.rejects(importLocalTransactionBatch([demo]),/Demo Space/);
 }finally{await closeLocalDatabase();await Dexie.delete("BudgetNest");}
});
