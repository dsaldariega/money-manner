import { getLocalDatabase } from "../local-database";
import { assertCurrencyAmount } from "@/domain/currency";
import { advanceRecurringDateFromAnchor, compareDateOnly, getDueRecurringDates, hasMatchingManualRecurringTransaction } from "@/domain/recurring";
import type { RecurringFrequency } from "@/domain/recurring";
import { LocalRepository, timestamp, newId } from "./base";
import { recordLocalActivity } from "./activity";
import { ensureRecurringCategory } from "./categories";

export type RecurringRuleInput = {
  id?: string; name: string; type: "income" | "expense"; amount: number;
  account_id: string; category_id: string; frequency: RecurringFrequency;
  interval_count: number; start_date: string; end_date?: string | null;
};
export async function listLocalRecurringRules(includeDeleted = false) {
  return new LocalRepository(getLocalDatabase().recurring_rules).list(includeDeleted);
}
export async function saveLocalRecurringRule(input: RecurringRuleInput) {
  const db = getLocalDatabase();
  const name = input.name.trim();
  if (!name) throw new Error("Enter a name for this recurring item.");
  if (!Number.isFinite(input.amount) || input.amount <= 0) throw new Error("Enter an amount greater than zero.");
  if (!Number.isInteger(input.interval_count) || input.interval_count < 1 || input.interval_count > 120) throw new Error("Repeat interval must be between 1 and 120.");
  compareDateOnly(input.start_date, input.start_date);
  if (input.end_date) {
    compareDateOnly(input.end_date, input.start_date);
    if (compareDateOnly(input.end_date, input.start_date) < 0) throw new Error("End date cannot be before the start date.");
  }
  const [account, existing] = await Promise.all([
    db.accounts.get(input.account_id),
    input.id ? db.recurring_rules.get(input.id) : Promise.resolve(undefined),
  ]);
  if (!account || account.deletedAt || account.is_archived) throw new Error("Choose an active account.");
  if (!input.category_id.trim()) throw new Error("Choose a category.");
  assertCurrencyAmount(input.amount,account.currency,"Recurring amount");
  if(!["daily","weekly","monthly","yearly"].includes(input.frequency))throw new Error("Invalid recurring frequency.");
  const category = await ensureRecurringCategory(input.category_id,input.type);
  if (existing?.deletedAt) throw new Error("Recurring schedule was deleted.");
  const hasGenerated = existing ? (await db.transactions.toArray()).some(transaction => transaction.recurring_rule_id === existing.id) : false;
  const nextDate = existing && hasGenerated ? existing.next_occurrence_date : input.start_date;
  if (compareDateOnly(nextDate, input.start_date) < 0) throw new Error("Start date cannot be after the next scheduled date (" + nextDate + ").");
  if (input.end_date && compareDateOnly(nextDate, input.end_date) > 0) throw new Error("The next scheduled date is after the selected end date.");
  const now = timestamp();
  const record = {
    id: input.id || newId(), name, type: input.type, amount: input.amount,
    account_id: input.account_id, category_id: category.id,
    frequency: input.frequency, interval_count: input.interval_count,
    start_date: input.start_date, next_occurrence_date: nextDate,
    end_date: input.end_date || null, is_active: existing?.is_active ?? true,
    notes: null, createdAt: existing?.createdAt ?? now, updatedAt: now,
  };
  await db.recurring_rules.put(record);
  await recordLocalActivity(existing ? "recurring.updated" : "recurring.created", "recurring", record.id, { name, type: input.type });
  return record;
}
export async function setLocalRecurringRuleActive(id: string, active: boolean) {
  const db = getLocalDatabase();
  const existing=await db.transaction("rw",db.accounts,db.recurring_rules,async()=>{
   const row=await db.recurring_rules.get(id);
   if(!row||row.deletedAt)throw new Error("Recurring schedule was not found.");
   if(active){const account=await db.accounts.get(row.account_id);if(!account||account.deletedAt||account.is_archived)throw new Error("Restore the linked account before resuming this schedule.");}
   await db.recurring_rules.put({...row,is_active:active,updatedAt:timestamp()});return row;
  });
  await recordLocalActivity(active ? "recurring.resumed" : "recurring.paused", "recurring", id, { name: existing.name });
}
export async function removeLocalRecurringRule(id: string) {
  const db = getLocalDatabase(), existing = await db.recurring_rules.get(id);
  if (!existing || existing.deletedAt) return;
  const now = timestamp();
  await db.recurring_rules.put({ ...existing, updatedAt: now, deletedAt: now });
  await recordLocalActivity("recurring.deleted", "recurring", id, { name: existing.name });
}
export async function generateLocalRecurringEntries(throughDate: string) {
  const db = getLocalDatabase();
  compareDateOnly(throughDate, throughDate);
  let generatedCount = 0, skippedCount = 0;
  await db.transaction("rw", db.recurring_rules, db.transactions, db.accounts, db.categories, async () => {
    const rules = (await db.recurring_rules.toArray()).filter(rule => !rule.deletedAt && rule.is_active)
      .sort((a, b) => a.next_occurrence_date.localeCompare(b.next_occurrence_date));
    const now = timestamp();
    const existingTransactions = await db.transactions.toArray();
    for (const rule of rules) {
      const dates = getDueRecurringDates({
        startDate: rule.start_date, nextOccurrenceDate: rule.next_occurrence_date,
        throughDate, frequency: rule.frequency as RecurringFrequency,
        intervalCount: rule.interval_count, endDate: rule.end_date, maxOccurrences: 500,
      });
      if (!dates.length) {
        if (rule.end_date && compareDateOnly(rule.next_occurrence_date, rule.end_date) > 0) {
          await db.recurring_rules.put({ ...rule, is_active: false, updatedAt: now });
        }
        continue;
      }
      const account = await db.accounts.get(rule.account_id);
      if (!account || account.deletedAt || account.is_archived) throw new Error("A recurring schedule uses an archived or missing account. Update the schedule before generating entries.");
      assertCurrencyAmount(rule.amount,account.currency,"Recurring amount");
      const category=await ensureRecurringCategory(rule.category_id,rule.type);
      for (const occurrenceDate of dates) {
        const id = "recurring-" + rule.id + "-" + occurrenceDate;
        const existing = await db.transactions.get(id);
        if (existing || existingTransactions.some(t=>!t.deletedAt&&t.recurring_rule_id===rule.id&&t.recurring_occurrence_date===occurrenceDate)) {skippedCount++;continue;}
        const manual=existingTransactions.find(t=>hasMatchingManualRecurringTransaction({...rule,category_id:category.name},occurrenceDate,[t]));
        if(manual){manual.recurring_rule_id=rule.id;manual.recurring_occurrence_date=occurrenceDate;manual.updatedAt=now;await db.transactions.put(manual);skippedCount++;continue;}
        await db.transactions.add({
          id, account_id: rule.account_id, transaction_type: rule.type,
          amount: rule.amount, category: category.name, description: rule.name,
          transaction_date: occurrenceDate, transfer_group_id: null, transfer_direction: null,
          recurring_rule_id: rule.id, recurring_occurrence_date: occurrenceDate,
          createdAt: now, updatedAt: now,
        });
        generatedCount++;
      }
      const lastDate = dates[dates.length - 1];
      let nextIndex = 0;
      while (compareDateOnly(advanceDateForRule(rule.start_date, nextIndex, rule.frequency as RecurringFrequency), lastDate) <= 0) nextIndex += rule.interval_count;
      const nextDate = advanceDateForRule(rule.start_date, nextIndex, rule.frequency as RecurringFrequency);
      const complete = Boolean(rule.end_date && compareDateOnly(nextDate, rule.end_date) > 0);
      await db.recurring_rules.put({ ...rule, category_id:category.id, next_occurrence_date: nextDate, is_active: !complete, updatedAt: now });
    }
  });
  if (generatedCount || skippedCount) await recordLocalActivity("recurring.entries_generated", "recurring", "batch", { generated: generatedCount, skipped: skippedCount, through_date: throughDate });
  return { generatedCount, skippedCount };
}
function advanceDateForRule(anchor: string, index: number, frequency: RecurringFrequency): string {
  return advanceRecurringDateFromAnchor(anchor, index, frequency);
}
