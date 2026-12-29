import { getLocalDatabase } from "../local-database";
import type { TransactionRecord } from "../local-database";
import { assertCurrencyAmount } from "@/domain/currency";
import { localLedgerDate } from "@/domain/ledger-kind";
import { budgetWindow } from "@/domain/budget";
import { LocalRepository, timestamp, newId, assertValidTransactionDate, assertPositiveTransactionAmount } from "./base";
import { recordLocalActivity } from "./activity";

export type TransactionInput = Omit<TransactionRecord, "id" | "createdAt" | "updatedAt" | "deletedAt"> & { id?: string } & Partial<Pick<TransactionRecord, "createdAt" | "updatedAt">>;
export function transactionsRepository() { return new LocalRepository(getLocalDatabase().transactions); }
export async function listLocalTransactions(includeDeleted = false) {
 const db=getLocalDatabase();
 const [rows,categories]=await Promise.all([new LocalRepository(db.transactions).list(includeDeleted),db.categories.toArray()]);
 const byId=new Map(categories.map(category=>[category.id,category]));
 return rows.map(row=>{
  // Read legacy recurring category IDs as names, without rewriting historical rows.
  const category=row.category&&(row.recurring_rule_id||row.id.startsWith("recurring-"))?byId.get(row.category):undefined;
  return category&&category.type===row.transaction_type?{...row,category:category.name}:row;
 });
}
/** Read only actual expenses inside active budget windows, using the existing date index. */
export async function listLocalBudgetExpenses(budgets:readonly {account_id:string;category:string;period:"weekly"|"monthly"|"yearly"|"custom";start_date:string;end_date:string|null}[],asOf=localLedgerDate()){
 const windows=budgets.map(b=>({budget:b,window:budgetWindow(b,asOf)})).filter(item=>item.window.state==="active");
 if(!windows.length)return [];
 const earliest=windows.reduce((start,item)=>item.window.start<start?item.window.start:start,asOf);
 const accountIds=new Set(windows.map(item=>item.budget.account_id));
 const db=getLocalDatabase();
 const [rows,categories]=await Promise.all([
  db.transactions.where("transaction_date").between(earliest,asOf,true,true).filter(row=>!row.deletedAt&&row.transaction_type==="expense"&&accountIds.has(row.account_id)).toArray(),
  db.categories.toArray()
 ]);
 const byId=new Map(categories.map(category=>[category.id,category]));
 return rows.map(row=>{const category=row.category&&(row.recurring_rule_id||row.id.startsWith("recurring-"))?byId.get(row.category):undefined;return category&&category.type===row.transaction_type?{...row,category:category.name}:row;});
}
export async function saveLocalTransaction(input: TransactionInput, recordActivity = true) {
  const db = getLocalDatabase();
  const row=await db.transaction("rw",db.accounts,db.transactions,async()=>{
  assertPositiveTransactionAmount(input.amount);
  assertValidTransactionDate(input.transaction_date);
  if (input.transaction_type === "transfer" || input.transfer_group_id || input.transfer_direction) {
    throw new Error("Use the transfer workflow to create transfer entries.");
  }
  const account = await db.accounts.get(input.account_id);
  if (!account || account.deletedAt || account.is_archived) throw new Error("Choose an active account.");
  if(input.transaction_type!=="income"&&input.transaction_type!=="expense")throw new Error("Choose a valid transaction type.");
  assertCurrencyAmount(input.amount,account.currency,"Transaction amount");
  if (!input.category?.trim()) throw new Error("Choose a transaction category.");
  const { id, ...rest } = input;
  const row = await new LocalRepository(db.transactions).put({ id: id || newId(), ...rest });
  return row;
  });
  if (recordActivity) await recordLocalActivity("transaction.created", "transaction", row.id, { amount: row.amount, transaction_type: row.transaction_type });
  return row;
}
export async function updateLocalTransaction(id: string, patch: Partial<Omit<TransactionRecord, "id" | "createdAt" | "updatedAt">>) {
  const db = getLocalDatabase();
  const row=await db.transaction("rw",db.accounts,db.transactions,async()=>{
  if (id.startsWith("loan-") || id.startsWith("loan-payment-") || id.startsWith("subscription-payment-") || id.startsWith("goal-contribution-") || id.startsWith("recurring-")) {
    throw new Error("Linked financial transactions must be changed from their source record.");
  }
  const existing = await db.transactions.get(id);
  if (!existing || existing.deletedAt) throw new Error("Transaction not found.");
  if(existing.recurring_rule_id)throw new Error("This entry fulfills a recurring schedule and must be reconciled before editing.");
  if (existing.transfer_group_id || existing.transaction_type === "transfer") throw new Error("Use the transfer workflow to edit transfer transactions.");
  const next = { ...existing, ...patch };
  assertPositiveTransactionAmount(next.amount);
  assertValidTransactionDate(next.transaction_date);
  if (next.transaction_type === "transfer" || next.transfer_group_id || next.transfer_direction) throw new Error("Use the transfer workflow to edit transfer transactions.");
  if (!next.category?.trim()) throw new Error("Choose a transaction category.");
  const account = await db.accounts.get(next.account_id);
  if (!account || account.deletedAt || account.is_archived) throw new Error("Choose an active account.");
  if(next.transaction_type!=="income"&&next.transaction_type!=="expense")throw new Error("Choose a valid transaction type.");
  assertCurrencyAmount(next.amount,account.currency,"Transaction amount");
  const row = await new LocalRepository(db.transactions).update(id, patch);
  return row;
  });
  await recordLocalActivity("transaction.updated", "transaction", row.id, { amount: row.amount, transaction_type: row.transaction_type });
  return row;
}
export async function unlinkLocalRecurringMatch(id:string,expectedRuleId:string){
 const db=getLocalDatabase();
 const row=await db.transaction("rw",db.transactions,db.recurring_rules,async()=>{
  const row=await db.transactions.get(id);
  if(!row||row.deletedAt||row.recurring_rule_id!==expectedRuleId||["loan-","subscription-payment-","goal-contribution-","recurring-"].some(prefix=>id.startsWith(prefix)))throw new Error("Only a matched manual transaction can be unlinked.");
  await db.transactions.put({...row,recurring_rule_id:null,recurring_occurrence_date:null,updatedAt:timestamp()});
  return row;
 });
 await recordLocalActivity("recurring.match_unlinked","transaction",id,{rule_id:row.recurring_rule_id});
}
export async function removeLocalTransaction(id:string){
 if(["loan-","subscription-payment-","goal-contribution-","recurring-"].some(prefix=>id.startsWith(prefix)))throw new Error("Linked financial transactions must be deleted from their source record.");
 const db=getLocalDatabase();
 const existing=await db.transaction("rw",db.transactions,async()=>{
  const row=await db.transactions.get(id);
  if(!row||row.deletedAt)return null;
  if(row.recurring_rule_id)throw new Error("Unlink the recurring match before deleting.");
  const now=timestamp();
  const rows=row.transfer_group_id?await db.transactions.where("transfer_group_id").equals(row.transfer_group_id).toArray():[row];
  await db.transactions.bulkPut(rows.filter(item=>!item.deletedAt).map(item=>({...item,updatedAt:now,deletedAt:now})));
  return row;
 });
 if(existing)await recordLocalActivity("transaction.deleted","transaction",id,existing.transfer_group_id?{transfer_group_id:existing.transfer_group_id}:{amount:existing.amount});
}
export async function saveLocalTransfer(input: Omit<TransactionInput, "id" | "transfer_direction" | "transfer_group_id"> & { destinationAccountId: string }, recordActivity = true) {
  const db = getLocalDatabase();
  const {source,destination,groupId}=await db.transaction("rw",db.accounts,db.transactions,async()=>{
  assertPositiveTransactionAmount(input.amount);
  assertValidTransactionDate(input.transaction_date);
  if (input.account_id === input.destinationAccountId) throw new Error("Source and destination accounts must be different.");
  const [sourceAccount, destinationAccount] = await Promise.all([
    db.accounts.get(input.account_id), db.accounts.get(input.destinationAccountId),
  ]);
  if (!sourceAccount || sourceAccount.deletedAt || sourceAccount.is_archived ||
      !destinationAccount || destinationAccount.deletedAt || destinationAccount.is_archived) {
    throw new Error("Choose two active accounts.");
  }
  if (sourceAccount.currency !== destinationAccount.currency) {
    throw new Error("Transfers between different currencies are not supported yet.");
  }
  if(input.transaction_type!=="transfer")throw new Error("Use a valid transfer type.");
  assertCurrencyAmount(input.amount,sourceAccount.currency,"Transfer amount");
  const groupId = newId();
  const now = timestamp();
  const { destinationAccountId, ...common } = input;
  const source: TransactionRecord = { ...common, id: newId(), createdAt: now, updatedAt: now, transfer_group_id: groupId, transfer_direction: "out" };
  const destination: TransactionRecord = { ...common, id: newId(), account_id: destinationAccountId, createdAt: now, updatedAt: now, transfer_group_id: groupId, transfer_direction: "in" };
  await db.transactions.bulkAdd([source,destination]);
  return {source,destination,groupId};
  });
  if (recordActivity) await recordLocalActivity("transaction.transfer_created", "transaction", groupId, { amount: source.amount, transfer_group_id: groupId });
  return { source, destination };
}
