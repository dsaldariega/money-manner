import { getLocalDatabase, type TransactionRecord } from "./local-database";
import {DEMO_DATABASE_NAME} from "@/lib/workspace-mode";
import { assertCurrencyAmount } from "@/domain/currency";
import { isManagedLedgerEntry } from "@/domain/ledger-kind";
import type { TransactionCsvRow } from "@/backup/csv/transaction-csv";
const signature=(row:TransactionCsvRow)=>JSON.stringify([row.account_id,row.transaction_type,row.amount,row.category??"",row.description??"",row.transaction_date,row.transfer_direction??""]);
type ImportAccount={id:string;currency:string;is_archived:boolean;deletedAt?:string};
export type CsvReviewUnit={key:string;rows:TransactionCsvRow[];potentialDuplicate:boolean};
export type CsvImportPlan={units:CsvReviewUnit[];exactDuplicates:number;invalidRows:number;errors:string[];transferGroups:number};
export function planCsvImport(rows:readonly TransactionCsvRow[],accountRows:readonly ImportAccount[],existing:readonly TransactionRecord[],allowDemoSample=false):CsvImportPlan {
 const accounts=new Map(accountRows.filter(a=>!a.deletedAt&&!a.is_archived).map(a=>[a.id,a]));
 const ids=new Set(existing.map(t=>t.id)),signatures=new Set(existing.filter(t=>!t.deletedAt).map(signature));
 const groupIds=new Set(existing.map(t=>t.transfer_group_id).filter(Boolean));
 const groups=new Map<string,TransactionCsvRow[]>(),units:TransactionCsvRow[][]=[];
 for(const row of rows){if(row.transaction_type==="transfer"&&row.transfer_group_id){const group=groups.get(row.transfer_group_id);if(group)group.push(row);else groups.set(row.transfer_group_id,[row]);}else units.push([row]);}
 units.push(...groups.values());
 const plan:CsvImportPlan={units:[],exactDuplicates:0,invalidRows:0,errors:[],transferGroups:0};
 for(const unit of units){
  const first=unit[0],group=first.transfer_group_id;
  if(unit.some(t=>ids.has(t.id))||(group&&groupIds.has(group))){plan.exactDuplicates+=unit.length;continue;}
  try {
   for(const row of unit){
    if(row.id.startsWith("demo-csv-")&&!allowDemoSample)throw new Error("Demo sample CSV entries can only be imported into Demo Space.");
    if(!row.id.trim()||isManagedLedgerEntry(row))throw new Error("Linked system records cannot be imported as ordinary transactions.");
    const account=accounts.get(row.account_id);if(!account)throw new Error("Import account is unavailable: "+row.account_id);
    assertCurrencyAmount(row.amount,account.currency,"CSV amount");
    if(!/^\d{4}-\d{2}-\d{2}$/.test(row.transaction_date)||!Number.isFinite(Date.parse(row.transaction_date+"T00:00:00Z"))||new Date(row.transaction_date+"T00:00:00Z").toISOString().slice(0,10)!==row.transaction_date)throw new Error("Invalid CSV date.");
    if(row.transaction_type!=="transfer"&&(!["income","expense"].includes(row.transaction_type)||!row.category?.trim()||row.transfer_group_id||row.transfer_direction))throw new Error("Invalid ordinary CSV transaction.");
   }
   if(first.transaction_type==="transfer"){
    const out=unit.find(t=>t.transfer_direction==="out"),inc=unit.find(t=>t.transfer_direction==="in");
    if(!group||unit.length!==2||!out||!inc||out.id===inc.id||out.account_id===inc.account_id||out.amount!==inc.amount||out.transaction_date!==inc.transaction_date||accounts.get(out.account_id)?.currency!==accounts.get(inc.account_id)?.currency||unit.some(t=>t.category))throw new Error("Invalid CSV transfer pair.");
   }
  }catch(error){plan.invalidRows+=unit.length;plan.errors.push(first.id+": "+(error instanceof Error?error.message:"Invalid CSV row."));continue;}
  const potentialDuplicate=unit.some(t=>signatures.has(signature(t)));
  plan.units.push({key:group?"transfer:"+group:"row:"+first.id,rows:unit,potentialDuplicate});
  if(group){groupIds.add(group);plan.transferGroups++;}
  for(const row of unit){ids.add(row.id);signatures.add(signature(row));}
 }
 return plan;
}
export async function previewLocalTransactionBatch(rows:readonly TransactionCsvRow[]){
 const db=getLocalDatabase();
 return db.transaction("r",db.accounts,db.transactions,async()=>planCsvImport(rows,await db.accounts.toArray(),await db.transactions.toArray(),db.name===DEMO_DATABASE_NAME));
}
export async function importLocalTransactionBatch(rows:readonly TransactionCsvRow[],reviewedKeys:readonly string[]=[]){
 const db=getLocalDatabase();
 return db.transaction("rw",[db.accounts,db.transactions,db.activity],async()=>{
  const plan=planCsvImport(rows,await db.accounts.toArray(),await db.transactions.toArray(),db.name===DEMO_DATABASE_NAME);
  if(plan.invalidRows)throw new Error(plan.errors.join("; "));
  const reviewed=new Set(reviewedKeys),now=new Date().toISOString(),pending:TransactionRecord[]=[];
  let skipped=plan.exactDuplicates;
  for(const unit of plan.units){
   if(unit.potentialDuplicate&&!reviewed.has(unit.key)){skipped+=unit.rows.length;continue;}
   for(const row of unit.rows)pending.push({...row,createdAt:now,updatedAt:now});
  }
  if(pending.length){
   await db.transactions.bulkAdd(pending);
   await db.activity.add({id:crypto.randomUUID(),action:"data.transactions_imported",entity_type:"transaction",entity_id:"csv-import",details:{imported_count:pending.length,skipped_count:skipped,source:"CSV"},created_at:now,createdAt:now,updatedAt:now});
  }
  return {imported:pending.length,skipped};
 }).then(result=>{if(typeof window!=="undefined")window.dispatchEvent(new Event("budgetnest:data-changed"));return result;});
}
