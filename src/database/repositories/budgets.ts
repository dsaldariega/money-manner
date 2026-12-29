import { getLocalDatabase } from "../local-database";
import { assertCurrencyAmount } from "@/domain/currency";
import { LocalRepository, newId, assertValidTransactionDate } from "./base";
import { recordLocalActivity } from "./activity";

export type BudgetInput = Omit<import("../local-database").BudgetRecord, "id" | "createdAt" | "updatedAt" | "deletedAt"> & { id?: string } & Partial<Pick<import("../local-database").BudgetRecord, "createdAt" | "updatedAt">>;
export function budgetsRepository() { return new LocalRepository(getLocalDatabase().budgets); }
export async function listLocalBudgets(includeDeleted = false) {
  return new LocalRepository(getLocalDatabase().budgets).list(includeDeleted);
}
export async function saveLocalBudget(input: BudgetInput) {
  const db=getLocalDatabase(), account=await db.accounts.get(input.account_id);
  if(!account || account.deletedAt || account.is_archived) throw new Error("Choose an active account.");
  if(!input.name.trim() || !input.category.trim() || !Number.isFinite(input.amount) || input.amount<=0) throw new Error("Enter a valid budget name, category, and amount.");
  assertCurrencyAmount(input.amount,account.currency,"Budget amount");
  assertValidTransactionDate(input.start_date,"budget start date");if(input.end_date)assertValidTransactionDate(input.end_date,"budget end date");
  if(!["weekly","monthly","yearly","custom"].includes(input.period)||(input.end_date&&input.end_date<input.start_date)||(input.period==="custom"&&!input.end_date))throw new Error("Enter a valid budget date range.");
  const { id, ...rest } = input;
  const row = await new LocalRepository(getLocalDatabase().budgets).put({ id: id || newId(), ...rest });
  await recordLocalActivity("budget.created", "budget", row.id, { name: row.name });
  return row;
}
export async function updateLocalBudget(id: string, patch: Partial<Omit<import("../local-database").BudgetRecord, "id" | "createdAt" | "updatedAt">>) {
  const db=getLocalDatabase(),existing=await db.budgets.get(id);if(!existing||existing.deletedAt)throw new Error("Budget not found.");
  const next={...existing,...patch},account=await db.accounts.get(next.account_id);
  if(!account||account.deletedAt||(account.is_archived&&next.account_id!==existing.account_id))throw new Error("Choose an active account.");
  if(!next.name.trim()||!next.category.trim())throw new Error("Enter a valid budget name and category.");assertCurrencyAmount(next.amount,account.currency,"Budget amount");
  assertValidTransactionDate(next.start_date,"budget start date");if(next.end_date)assertValidTransactionDate(next.end_date,"budget end date");
  if(!["weekly","monthly","yearly","custom"].includes(next.period)||(next.end_date&&next.end_date<next.start_date)||(next.period==="custom"&&!next.end_date))throw new Error("Enter a valid budget date range.");
  const row = await new LocalRepository(db.budgets).update(id, patch);
  await recordLocalActivity("budget.updated", "budget", row.id, { name: row.name });
  return row;
}
export async function removeLocalBudget(id: string) {
  const row = await getLocalDatabase().budgets.get(id);
  await new LocalRepository(getLocalDatabase().budgets).remove(id);
  if (row && !row.deletedAt) await recordLocalActivity("budget.deleted", "budget", id, { name: row.name });
}
