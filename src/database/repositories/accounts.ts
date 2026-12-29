import { getLocalDatabase } from "../local-database";
import type { AccountRecord } from "../local-database";
import { assertCurrencyAmount } from "@/domain/currency";
import { LocalRepository, newId } from "./base";
import { recordLocalActivity } from "./activity";

export type AccountInput = Omit<AccountRecord, "id" | "createdAt" | "updatedAt" | "deletedAt"> & { id?: string } & Partial<Pick<AccountRecord, "createdAt" | "updatedAt">>;
export function accountsRepository() { return new LocalRepository(getLocalDatabase().accounts); }
export async function listLocalAccounts(includeDeleted = false) { return new LocalRepository(getLocalDatabase().accounts).list(includeDeleted); }
export async function saveLocalAccount(input: AccountInput, recordActivity = true) { if(!input.name.trim())throw new Error("Enter an account name.");assertCurrencyAmount(input.opening_balance,input.currency,"Opening balance",true,true); const { id, ...rest } = input; const row = await new LocalRepository(getLocalDatabase().accounts).put({ id: id || newId(), ...rest }); if (recordActivity) await recordLocalActivity("account.created", "account", row.id, { name: row.name }); return row; }
export async function updateLocalAccount(id:string,patch:Partial<Omit<AccountRecord,"id"|"createdAt"|"updatedAt">>){
 const db=getLocalDatabase();
 const row=await db.transaction("rw",[db.accounts,db.goals,db.loans,db.subscriptions,db.recurring_rules],async()=>{
  const current=await db.accounts.get(id);
  if(!current||current.deletedAt)throw new Error("Account not found.");
  if(patch.currency!==undefined&&patch.currency!==current.currency)throw new Error("Create a separate account to use another currency.");
  if(patch.name!==undefined&&!patch.name.trim())throw new Error("Enter an account name.");
  if(patch.opening_balance!==undefined)assertCurrencyAmount(patch.opening_balance,current.currency,"Opening balance",true,true);
  if(patch.is_archived===true&&!current.is_archived){
   const [goals,loans,subscriptions,rules]=await Promise.all([db.goals.where("account_id").equals(id).toArray(),db.loans.where("account_id").equals(id).toArray(),db.subscriptions.where("account_id").equals(id).toArray(),db.recurring_rules.where("account_id").equals(id).toArray()]);
   const blockers=[...loans.filter(v=>!v.deletedAt&&v.status!=="paid").map(v=>"loan: "+v.name),...goals.filter(v=>!v.deletedAt&&v.status==="active").map(v=>"goal: "+v.name),...subscriptions.filter(v=>!v.deletedAt&&v.is_active).map(v=>"subscription: "+v.name),...rules.filter(v=>!v.deletedAt&&v.is_active).map(v=>"schedule: "+v.name)];
   if(blockers.length)throw new Error("Resolve active commitments before archiving this account: "+blockers.join("; ")+".");
  }
  return new LocalRepository(db.accounts).update(id,patch);
 });
 await recordLocalActivity(patch.is_archived!==undefined?"account.archived":"account.updated","account",row.id,{name:row.name,is_archived:row.is_archived});return row;
}
export async function removeLocalAccount(id: string) { const row = await getLocalDatabase().accounts.get(id); await new LocalRepository(getLocalDatabase().accounts).remove(id); if (row && !row.deletedAt) await recordLocalActivity("account.deleted", "account", id, { name: row.name }); }
