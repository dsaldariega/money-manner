import { getLocalDatabase } from "../local-database";
import { assertCurrencyAmount, sumCurrencyAmounts } from "@/domain/currency";
import { localLedgerDate } from "@/domain/ledger-kind";
import { LocalRepository, timestamp, newId, assertValidTransactionDate } from "./base";
import { recordLocalActivity } from "./activity";

export type GoalInput = Omit<import("../local-database").GoalRecord, "id" | "createdAt" | "updatedAt" | "deletedAt"> & { id?: string } & Partial<Pick<import("../local-database").GoalRecord, "createdAt" | "updatedAt">>;
export function goalsRepository() { return new LocalRepository(getLocalDatabase().goals); }
export type GoalContributionInput = { goal_id: string; amount: number; contributed_at: string; note?: string | null };
export async function listLocalGoalContributions(goalId?: string) {
  const rows = await getLocalDatabase().goal_contributions.toArray();
  return rows.filter(row => !row.deletedAt && (!goalId || row.goal_id === goalId)).sort((a,b) => b.contributed_at.localeCompare(a.contributed_at));
}
export async function saveLocalGoalContribution(input: GoalContributionInput) {
  const db=getLocalDatabase();
  if (!Number.isFinite(input.amount) || input.amount <= 0) throw new Error("Contribution must be greater than zero.");
  assertValidTransactionDate(input.contributed_at,"contribution date");
  const contribution=await db.transaction("rw",db.goals,db.accounts,db.goal_contributions,db.transactions,async()=>{
  const goal=await db.goals.get(input.goal_id); if(!goal || goal.deletedAt || goal.status!=="active") throw new Error("Choose an active savings goal.");
  const account=await db.accounts.get(goal.account_id); if(!account || account.deletedAt || account.is_archived) throw new Error("The goal linked account is unavailable.");
  assertCurrencyAmount(input.amount,account.currency,"Contribution amount");
  const id=newId(), now=timestamp();
  const contribution={id,goal_id:goal.id,amount:input.amount,contributed_at:input.contributed_at,note:input.note?.trim()||null,createdAt:now,updatedAt:now};
  const transaction={id:"goal-contribution-"+id,account_id:goal.account_id,transaction_type:"expense" as const,amount:input.amount,category:"Savings",description:"Savings goal: "+goal.name,transaction_date:input.contributed_at,transfer_group_id:null,transfer_direction:null,createdAt:now,updatedAt:now};
  await db.goal_contributions.add(contribution);await db.transactions.add(transaction);
  const amounts=(await db.goal_contributions.where("goal_id").equals(goal.id).toArray()).filter(c=>!c.deletedAt&&c.contributed_at<=localLedgerDate()).map(c=>c.amount);
  if(sumCurrencyAmounts([goal.current_amount,...amounts],account.currency)>=goal.target_amount)await db.goals.put({...goal,status:"completed",updatedAt:now});
  return contribution;
  });
  await recordLocalActivity("goal.contribution_recorded","goal",input.goal_id,{amount:input.amount,contribution_id:contribution.id}); return contribution;
}
export async function removeLocalGoalContribution(goalId:string,contributionId:string) {
 const db=getLocalDatabase();
 const row=await db.transaction("rw",db.goal_contributions,db.transactions,db.goals,db.accounts,async()=>{
  const row=await db.goal_contributions.get(contributionId),goal=await db.goals.get(goalId);
  if(!row||row.deletedAt||row.goal_id!==goalId||!goal||goal.deletedAt)throw new Error("Goal contribution was not found.");
  const now=timestamp();await db.goal_contributions.put({...row,updatedAt:now,deletedAt:now});
  const linked=await db.transactions.get("goal-contribution-"+row.id);if(linked&&!linked.deletedAt)await db.transactions.put({...linked,updatedAt:now,deletedAt:now});
  const account=await db.accounts.get(goal.account_id),amounts=(await db.goal_contributions.where("goal_id").equals(goalId).toArray()).filter(c=>!c.deletedAt&&c.contributed_at<=localLedgerDate()).map(c=>c.amount);
  if(goal.status==="completed"&&account&&sumCurrencyAmounts([goal.current_amount,...amounts],account.currency)<goal.target_amount)await db.goals.put({...goal,status:"active",updatedAt:now});
  return row;
 });
 await recordLocalActivity("goal.contribution_deleted","goal",goalId,{contribution_id:contributionId,amount:row.amount});
}

export async function listLocalGoals(includeDeleted = false) {
  return new LocalRepository(getLocalDatabase().goals).list(includeDeleted);
}
export async function saveLocalGoal(input: GoalInput) {
  const db=getLocalDatabase(), account=await db.accounts.get(input.account_id);
  if(!account || account.deletedAt || account.is_archived) throw new Error("Choose an active account.");
  if(!input.name.trim() || !Number.isFinite(input.target_amount) || input.target_amount<=0 || !Number.isFinite(input.current_amount) || input.current_amount<0 || input.current_amount>input.target_amount) throw new Error("Enter valid savings goal amounts.");
  assertCurrencyAmount(input.target_amount,account.currency,"Goal target");assertCurrencyAmount(input.current_amount,account.currency,"Starting savings",true);if(input.target_date)assertValidTransactionDate(input.target_date,"target date");
  if(!["active","paused","completed"].includes(input.status))throw new Error("Invalid savings goal status.");
  const { id, ...rest } = input;
  const row = await new LocalRepository(getLocalDatabase().goals).put({ id: id || newId(), ...rest });
  await recordLocalActivity("goal.created", "goal", row.id, { name: row.name });
  return row;
}
export async function updateLocalGoal(id: string, patch: Partial<Omit<import("../local-database").GoalRecord, "id" | "createdAt" | "updatedAt">>) {
  const db=getLocalDatabase();
  const row=await db.transaction("rw",db.accounts,db.goals,db.goal_contributions,async()=>{
  const existing=await db.goals.get(id);if(!existing||existing.deletedAt)throw new Error("Goal not found.");
  const next={...existing,...patch},account=await db.accounts.get(next.account_id);if(!account||account.deletedAt||(account.is_archived&&next.account_id!==existing.account_id))throw new Error("Choose an active account.");
  if(next.status==="active"&&existing.status!=="active"&&account.is_archived)throw new Error("Restore the linked account before resuming this goal.");
  if(!next.name.trim()||next.current_amount>next.target_amount||!["active","paused","completed"].includes(next.status))throw new Error("Enter valid savings goal details.");
  assertCurrencyAmount(next.target_amount,account.currency,"Goal target");assertCurrencyAmount(next.current_amount,account.currency,"Starting savings",true);if(next.target_date)assertValidTransactionDate(next.target_date,"target date");
  if(next.account_id!==existing.account_id&&(await db.goal_contributions.where("goal_id").equals(id).toArray()).some(p=>!p.deletedAt))throw new Error("The linked account cannot be changed after contributions have been recorded.");
  return new LocalRepository(db.goals).update(id, patch);
  });
  await recordLocalActivity(patch.status ? "goal.status_updated" : "goal.updated", "goal", row.id, { name: row.name, status: row.status });
  return row;
}
export async function removeLocalGoal(id: string) {
  const db=getLocalDatabase(), row=await db.goals.get(id);
  if(!row || row.deletedAt) return;
  const now=timestamp(), contributions=await db.goal_contributions.where("goal_id").equals(id).toArray();
  await db.transaction("rw",db.goals,db.goal_contributions,db.transactions,async()=>{
    await db.goals.put({...row,updatedAt:now,deletedAt:now});
    for(const item of contributions){
      if(!item.deletedAt) await db.goal_contributions.put({...item,updatedAt:now,deletedAt:now});
      const linked=await db.transactions.get("goal-contribution-"+item.id);
      if(linked && !linked.deletedAt) await db.transactions.put({...linked,updatedAt:now,deletedAt:now});
    }
  });
  await recordLocalActivity("goal.deleted","goal",id,{name:row.name,contributions:contributions.length});
}
