import { getLocalDatabase, type TransactionRecord } from "./local-database";
import { assertCurrencyAmount } from "@/domain/currency";
import type { TransactionCsvRow } from "@/sync/transaction-csv";
const signature=(row:TransactionCsvRow)=>JSON.stringify([row.account_id,row.transaction_type,row.amount,row.category??"",row.description??"",row.transaction_date,row.transfer_direction??""]);
const linked=(id:string)=>["loan-","subscription-payment-","goal-contribution-","recurring-"].some(prefix=>id.startsWith(prefix));
export async function importLocalTransactionBatch(rows:readonly TransactionCsvRow[]){
 const db=getLocalDatabase();
 return db.transaction("rw",[db.accounts,db.transactions,db.activity],async()=>{
  const accounts=new Map((await db.accounts.toArray()).filter(a=>!a.deletedAt&&!a.is_archived).map(a=>[a.id,a]));
  const existing=await db.transactions.toArray(),ids=new Set(existing.map(t=>t.id)),signatures=new Set(existing.filter(t=>!t.deletedAt).map(signature));
  const groupIds=new Set(existing.map(t=>t.transfer_group_id).filter(Boolean));
  const groups=new Map<string,TransactionCsvRow[]>(),units:TransactionCsvRow[][]=[];
  for(const row of rows){if(row.transaction_type==="transfer"){const group=row.transfer_group_id;if(!group)throw new Error("Transfer group is missing.");const pair=groups.get(group);if(pair)pair.push(row);else groups.set(group,[row]);}else units.push([row]);}
  units.push(...groups.values());
  const now=new Date().toISOString(),pending:TransactionRecord[]=[];
  let skipped=0;
  for(const unit of units){
   const first=unit[0];
   for(const row of unit){
    if(!row.id.trim()||linked(row.id))throw new Error("Linked system records cannot be imported as ordinary transactions.");
    const account=accounts.get(row.account_id);if(!account)throw new Error("Import account is unavailable: "+row.account_id);
    assertCurrencyAmount(row.amount,account.currency,"CSV amount");
    if(!/^\d{4}-\d{2}-\d{2}$/.test(row.transaction_date)||!Number.isFinite(Date.parse(row.transaction_date+"T00:00:00Z"))||new Date(row.transaction_date+"T00:00:00Z").toISOString().slice(0,10)!==row.transaction_date)throw new Error("Invalid CSV date.");
    if(row.transaction_type!=="transfer"&&(!["income","expense"].includes(row.transaction_type)||!row.category?.trim()||row.transfer_group_id||row.transfer_direction))throw new Error("Invalid ordinary CSV transaction.");
   }
   if(first.transaction_type==="transfer"){
    const out=unit.find(t=>t.transfer_direction==="out"),inc=unit.find(t=>t.transfer_direction==="in");
    if(unit.length!==2||!out||!inc||out.id===inc.id||out.account_id===inc.account_id||out.amount!==inc.amount||out.transaction_date!==inc.transaction_date||accounts.get(out.account_id)?.currency!==accounts.get(inc.account_id)?.currency||unit.some(t=>t.category))throw new Error("Invalid CSV transfer pair.");
   }
   if(unit.some(t=>ids.has(t.id)||signatures.has(signature(t)))||(first.transfer_group_id&&groupIds.has(first.transfer_group_id))){skipped+=unit.length;continue;}
   for(const row of unit){pending.push({...row,createdAt:now,updatedAt:now});ids.add(row.id);signatures.add(signature(row));}
   if(first.transfer_group_id)groupIds.add(first.transfer_group_id);
  }
  if(pending.length){
   await db.transactions.bulkAdd(pending);
   await db.activity.add({id:crypto.randomUUID(),action:"data.transactions_imported",entity_type:"transaction",entity_id:"csv-import",details:{imported_count:pending.length,skipped_count:skipped,source:"CSV"},created_at:now,createdAt:now,updatedAt:now});
  }
  return {imported:pending.length,skipped};
 }).then(result=>{if(typeof window!=="undefined")window.dispatchEvent(new Event("budgetnest:data-changed"));return result;});
}
