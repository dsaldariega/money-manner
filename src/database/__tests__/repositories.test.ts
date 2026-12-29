import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, test } from "node:test";
import { strict as assert } from "node:assert";
import {
  closeLocalDatabase,
  getLocalDatabase,
} from "../local-database";
import {
  listLocalActivity,
  queryLocalActivityPage,
  unlinkLocalRecurringMatch,
  listLocalRecurringRules,
  saveLocalRecurringRule,
  generateLocalRecurringEntries,
  setLocalRecurringRuleActive,
  removeLocalRecurringRule,
  listLocalGoalContributions,
  saveLocalGoalContribution,
  removeLocalGoalContribution,
  saveLocalBudget,
  updateLocalBudget,
  saveLocalGoal,
  saveLocalLoan,
  saveLocalLoanPayment,
  removeLocalLoanPayment,
  updateLocalLoan,
  saveLocalSubscription,
  saveLocalSubscriptionPayment,
  removeLocalSubscriptionPayment,
  removeLocalSubscription,
  saveLocalAccount,
  saveLocalTransaction,
  saveLocalTransfer,
} from "../repository";

Object.defineProperty(globalThis, "window", { value: { dispatchEvent: () => true }, configurable: true });

async function resetDatabase() {
  await closeLocalDatabase();
  await Dexie.delete("BudgetNest");
}
afterEach(resetDatabase);

test("v3 records survive the v4 snake_case index migration", async () => {
  const legacy = new Dexie("BudgetNest");
  legacy.version(3).stores({
    accounts: "&id, updatedAt, deletedAt",
    transactions: "&id, updatedAt, deletedAt, transaction_date, account_id, transfer_group_id",
    budgets: "&id, updatedAt, deletedAt, period",
    goals: "&id, updatedAt, deletedAt, status",
    loans: "&id, updatedAt, deletedAt, status, memberAccountId",
    loanPayments: "&id, updatedAt, deletedAt, loanId, paymentDate",
    subscriptions: "&id, updatedAt, deletedAt, status, nextBillingDate",
    subscriptionPayments: "&id, updatedAt, deletedAt, subscriptionId, paymentDate",
    activity: "&id, updatedAt, entityType, entityId",
    settings: "&id, &key, updatedAt",
    syncChanges: "&id, &changeId, entityType, entityId, operation, syncedAt, updatedAt",
    syncConflicts: "&id, &conflictId, entityType, entityId, status, updatedAt",
  });
  await legacy.open();
  const now = new Date().toISOString();
  await legacy.table("loans").put({
    id: "loan-1", user_id: "local", account_id: "account-1", category: "personal_cash", name: "Test loan",
    principal_amount: 1000, monthly_interest_rate: 0, interest_type: "reducing_balance",
    term_months: 12, start_date: "2026-01-01", due_date: "2027-01-01", notes: null,
    status: "active", createdAt: now, updatedAt: now,
  });
  await legacy.table("loanPayments").put({
    id: "loan-payment-1", user_id: "local", loan_id: "loan-1", amount: 100,
    principal_paid: 100, interest_paid: 0, payment_date: "2026-01-01",
    notes: null, allocation_method: "automatic", createdAt: now, updatedAt: now,
  });
  await legacy.table("subscriptions").put({
    id: "subscription-1", user_id: "local", account_id: "account-1", name: "Test",
    amount: 100, billing_frequency: "monthly", next_billing_date: "2026-02-01",
    category: null, notes: null, is_active: true, createdAt: now, updatedAt: now,
  });
  await legacy.table("subscriptionPayments").put({
    id: "subscription-payment-1", user_id: "local", subscription_id: "subscription-1",
    amount: 100, billing_date: "2026-01-01", paid_date: "2026-01-01",
    notes: null, createdAt: now, updatedAt: now,
  });
  legacy.close();

  const db = getLocalDatabase();
  await db.open();
  assert.equal((await db.loanPayments.where("loan_id").equals("loan-1").toArray()).length, 1);
  assert.equal((await db.subscriptionPayments.where("subscription_id").equals("subscription-1").toArray()).length, 1);
});

test("loan payment repository records an allocated payment and activity", async () => {
  await saveLocalAccount({id:"account-1",name:"Cash",account_type:"cash",currency:"PHP",opening_balance:0,is_archived:false},false);
  const loan = await saveLocalLoan({
    user_id: "local", account_id: "account-1", category: "personal_cash", name: "Test loan",
    principal_amount: 1000, monthly_interest_rate: 0, interest_type: "reducing_balance",
    term_months: 12, start_date: "2026-01-01", due_date: "2027-01-01",
    notes: null, status: "active",
  });
  const payment = await saveLocalLoanPayment(loan.id, {
    user_id: "local", amount: 100, payment_date: "2026-01-01", notes: null,
  });
  assert.equal(payment.principal_paid, 100);
  assert.equal(payment.interest_paid, 0);
  assert.ok((await listLocalActivity()).some(item => item.action === "loan.payment_recorded"));
});

test("loan payment repository rejects zero amounts and invalid dates", async () => {
  await saveLocalAccount({id:"account-1",name:"Cash",account_type:"cash",currency:"PHP",opening_balance:0,is_archived:false},false);
  const loan = await saveLocalLoan({
    user_id: "local", account_id: "account-1", category: "personal_cash", name: "Test loan",
    principal_amount: 1000, monthly_interest_rate: 0, interest_type: "reducing_balance",
    term_months: 12, start_date: "2026-01-01", due_date: "2027-01-01",
    notes: null, status: "active",
  });
  await assert.rejects(() => saveLocalLoanPayment(loan.id, {
    user_id: "local", amount: 0, payment_date: "2026-01-02", notes: null,
  }), /greater than zero/i);
  await assert.rejects(() => saveLocalLoanPayment(loan.id, {
    user_id: "local", amount: 100, payment_date: "2026-02-30", notes: null,
  }), /valid payment date/i);
  assert.equal((await getLocalDatabase().loanPayments.where("loan_id").equals(loan.id).toArray()).length, 0);
});

test("subscription payment creates a linked expense and deleting the latest payment reverses it", async () => {
  await saveLocalAccount({ id: "account-1", name: "Primary", account_type: "cash", currency: "PHP", opening_balance: 10000, is_archived: false }, false);
  const subscription = await saveLocalSubscription({
    user_id: "local", account_id: "account-1", name: "Monthly service", amount: 100,
    billing_frequency: "monthly", next_billing_date: "2026-01-31",
    category: null, notes: null, is_active: true,
  });
  const payment = await saveLocalSubscriptionPayment(subscription.id, {
    user_id: "local", amount: 100, paid_date: "2026-02-02", notes: null,
  });
  assert.equal((await getLocalDatabase().subscriptions.get(subscription.id))?.next_billing_date, "2026-02-28");
  const db = getLocalDatabase();
  const linked = await db.transactions.get("subscription-payment-" + payment.id);
  assert.equal(linked?.transaction_type, "expense");
  assert.equal(linked?.account_id, "account-1");
  assert.equal(linked?.amount, 100);
  assert.equal(linked?.transaction_date, "2026-02-02");
  assert.equal((await db.subscriptionPayments.get(payment.id))?.billing_date, "2026-01-31");
  assert.equal((await db.subscriptionPayments.get(payment.id))?.paid_date, "2026-02-02");
  await removeLocalSubscriptionPayment(subscription.id, payment.id);
  assert.equal((await db.subscriptions.get(subscription.id))?.next_billing_date, "2026-01-31");
  assert.ok((await db.transactions.get("subscription-payment-" + payment.id))?.deletedAt);
});

test("deleting a subscription tombstones its payment history and linked expense transactions", async () => {
  await saveLocalAccount({ id: "account-1", name: "Primary", account_type: "cash", currency: "PHP", opening_balance: 10000, is_archived: false }, false);
  const subscription = await saveLocalSubscription({ user_id: "local", account_id: "account-1", name: "Cloud storage", amount: 50, billing_frequency: "monthly", next_billing_date: "2026-01-01", category: "Cloud storage", notes: null, is_active: true });
  const payment = await saveLocalSubscriptionPayment(subscription.id, { user_id: "local", amount: 50, paid_date: "2026-01-01", notes: null });
  await removeLocalSubscription(subscription.id);
  const db = getLocalDatabase();
  assert.ok((await db.subscriptions.get(subscription.id))?.deletedAt);
  assert.ok((await db.subscriptionPayments.get(payment.id))?.deletedAt);
  assert.ok((await db.transactions.get("subscription-payment-" + payment.id))?.deletedAt);
});

test("budget and goal repositories persist records and append activity", async () => {
  await saveLocalAccount({ id: "account-1", name: "Primary", account_type: "cash", currency: "PHP", opening_balance: 10000, is_archived: false }, false);
  await saveLocalBudget({
    user_id: "local", account_id: "account-1", name: "Groceries", category: "Groceries",
    amount: 500, period: "monthly", start_date: "2026-01-01", end_date: null,
  });
  await saveLocalGoal({
    user_id: "local", account_id: "account-1", name: "Emergency fund",
    target_amount: 5000, current_amount: 1000, target_date: null, status: "active",
  });
  const actions = (await listLocalActivity()).map(item => item.action);
  assert.ok(actions.includes("budget.created"));
  assert.ok(actions.includes("goal.created"));
});



test("goal contributions create linked expenses, update progress, and reverse atomically when removed", async () => {
  const account = await saveLocalAccount({ name: "Savings wallet", account_type: "bank", currency: "PHP", opening_balance: 10000, is_archived: false }, false);
  const goal = await saveLocalGoal({ user_id: "local", account_id: account.id, name: "Emergency fund", target_amount: 50000, current_amount: 2000, target_date: null, status: "active" });
  const contribution = await saveLocalGoalContribution({ goal_id: goal.id, amount: 5000, contributed_at: "2026-12-02", note: "Monthly savings" });
  const db = getLocalDatabase();
  const linked = await db.transactions.get("goal-contribution-" + contribution.id);
  assert.equal(linked?.transaction_type, "expense");
  assert.equal(linked?.account_id, account.id);
  assert.equal(linked?.amount, 5000);
  assert.equal((await listLocalGoalContributions(goal.id)).length, 1);
  assert.ok((await listLocalActivity()).some(item => item.action === "goal.contribution_recorded"));
  await removeLocalGoalContribution(goal.id, contribution.id);
  assert.equal((await listLocalGoalContributions(goal.id)).length, 0);
  assert.ok((await db.goal_contributions.get(contribution.id))?.deletedAt);
  assert.ok((await db.transactions.get("goal-contribution-" + contribution.id))?.deletedAt);
  assert.ok((await listLocalActivity()).some(item => item.action === "goal.contribution_deleted"));
});

test("account deletion tombstones account-owned records and both sides of transfers", async () => {
  const account = await saveLocalAccount({
    name: "Primary wallet", account_type: "cash", currency: "PHP",
    opening_balance: 1000, is_archived: false,
  }, false);
  const other = await saveLocalAccount({
    name: "Savings", account_type: "bank", currency: "PHP",
    opening_balance: 0, is_archived: false,
  }, false);
  const transfer = await saveLocalTransfer({
    account_id: account.id, transaction_type: "transfer", amount: 250,
    category: null, description: "Move funds", transaction_date: "2026-12-02",
    destinationAccountId: other.id,
  });
  await saveLocalTransaction({
    account_id: account.id, transaction_type: "expense", amount: 50,
    category: "Food", description: "Lunch", transaction_date: "2026-12-02",
    transfer_group_id: null, transfer_direction: null,
  }, false);
  const db = getLocalDatabase();
  const now = new Date().toISOString();
  await db.budgets.put({ id: "budget-a", user_id: "local", account_id: account.id, name: "Food", category: "Food", amount: 100, period: "monthly", start_date: "2026-12-01", end_date: null, createdAt: now, updatedAt: now });
  await db.goals.put({ id: "goal-a", user_id: "local", account_id: account.id, name: "Emergency", target_amount: 1000, current_amount: 100, target_date: null, status: "active", createdAt: now, updatedAt: now });
  await db.goal_contributions.put({ id: "contribution-a", goal_id: "goal-a", amount: 100, contributed_at: now, note: null, createdAt: now, updatedAt: now });
  await db.loans.put({ id: "loan-a", user_id: "local", account_id: account.id, category: "personal_cash", name: "Loan", principal_amount: 1000, monthly_interest_rate: 0, interest_type: "flat_rate", term_months: 1, start_date: "2026-12-01", due_date: null, notes: null, status: "active", createdAt: now, updatedAt: now });
  await db.loanPayments.put({ id: "loan-payment-a", user_id: "local", loan_id: "loan-a", amount: 100, principal_paid: 100, interest_paid: 0, payment_date: "2026-12-02", notes: null, allocation_method: "automatic", createdAt: now, updatedAt: now });
  await db.subscriptions.put({ id: "subscription-a", user_id: "local", account_id: account.id, name: "Service", amount: 100, billing_frequency: "monthly", next_billing_date: "2027-01-01", category: null, notes: null, is_active: true, createdAt: now, updatedAt: now });
  await db.subscriptionPayments.put({ id: "subscription-payment-a", user_id: "local", subscription_id: "subscription-a", amount: 100, billing_date: "2026-12-01", paid_date: "2026-12-02", notes: null, createdAt: now, updatedAt: now });
  await db.recurring_rules.put({ id: "recurring-a", name: "Salary", type: "income", amount: 1000, account_id: account.id, category_id: "salary", frequency: "monthly", interval_count: 1, start_date: "2026-12-01", next_occurrence_date: "2027-01-01", end_date: null, is_active: true, notes: null, createdAt: now, updatedAt: now });

  const { deleteLocalAccount } = await import("../account-repository");
  const impact = await deleteLocalAccount(account.id);
  assert.deepEqual(impact, {
    transactions: 3, pairedTransfers: 1, otherAccounts: [other.name+" ("+other.currency+")"], budgets: 1, goals: 1, goalContributions: 1,
    loans: 1, loanPayments: 1, subscriptions: 1, subscriptionPayments: 1, recurringRules: 1,
  });
  assert.ok((await db.accounts.get(account.id))?.deletedAt);
  assert.ok((await db.transactions.get(transfer.source.id))?.deletedAt);
  assert.ok((await db.transactions.get(transfer.destination.id))?.deletedAt);
  assert.ok((await db.transactions.toArray()).find(row => row.account_id === account.id && row.transaction_type === "expense")?.deletedAt);
  assert.ok((await db.budgets.get("budget-a"))?.deletedAt);
  assert.ok((await db.goals.get("goal-a"))?.deletedAt);
  assert.ok((await db.goal_contributions.get("contribution-a"))?.deletedAt);
  assert.ok((await db.loans.get("loan-a"))?.deletedAt);
  assert.ok((await db.loanPayments.get("loan-payment-a"))?.deletedAt);
  assert.ok((await db.subscriptions.get("subscription-a"))?.deletedAt);
  assert.ok((await db.subscriptionPayments.get("subscription-payment-a"))?.deletedAt);
  assert.ok((await db.recurring_rules.get("recurring-a"))?.deletedAt);
  assert.ok(await db.accounts.get(other.id));
});

test("transaction create rejects invalid amount and unavailable account", async () => {
  const { saveLocalAccount } = await import("../repository");
  const account = await saveLocalAccount({ name: "Cash", account_type: "cash", currency: "PHP", opening_balance: 0, is_archived: true }, false);
  await assert.rejects(() => saveLocalTransaction({
    account_id: account.id, transaction_type: "expense", amount: 0,
    category: "Food", description: null, transaction_date: "2026-12-02",
    transfer_group_id: null, transfer_direction: null,
  }), /active account|amount/i);
});

test("recurring schedules require a matching active category", async () => {
  const account = await saveLocalAccount({ name: "Primary", account_type: "bank", currency: "PHP", opening_balance: 0, is_archived: false }, false);
  const db = getLocalDatabase();
  await db.categories.put({ id: "salary", name: "Salary", type: "income", icon: null, color: null, source_name: null, is_system: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  await assert.rejects(
    saveLocalRecurringRule({
      name: "Monthly salary", type: "income", amount: 25000, account_id: account.id,
      category_id: "missing-category", frequency: "monthly", interval_count: 1,
      start_date: "2026-01-31", end_date: null,
    }),
    /valid category/,
  );
  await assert.rejects(
    saveLocalRecurringRule({
      name: "Monthly salary", type: "expense", amount: 25000, account_id: account.id,
      category_id: "salary", frequency: "monthly", interval_count: 1,
      start_date: "2026-01-31", end_date: null,
    }),
    /valid category/,
  );
  await assert.doesNotReject(
    saveLocalRecurringRule({
      name: "Monthly salary", type: "income", amount: 25000, account_id: account.id,
      category_id: "salary", frequency: "monthly", interval_count: 1,
      start_date: "2026-01-31", end_date: null,
    }),
  );
});

test("recurring generation creates local transactions once and advances the anchored schedule", async () => {
  const account = await saveLocalAccount({ name: "Primary", account_type: "bank", currency: "PHP", opening_balance: 0, is_archived: false }, false);
  const rule = await saveLocalRecurringRule({
    name: "Monthly salary", type: "income", amount: 25000, account_id: account.id,
    category_id: "Salary", frequency: "monthly", interval_count: 1,
    start_date: "2026-01-31", end_date: null,
  });
  const first = await generateLocalRecurringEntries("2026-02-28");
  assert.deepEqual(first, { generatedCount: 2, skippedCount: 0 });
  const db = getLocalDatabase();
  const rows = (await db.transactions.toArray()).filter(row => row.recurring_rule_id === rule.id);
  assert.deepEqual(rows.map(row => row.transaction_date).sort(), ["2026-01-31", "2026-02-28"]);
  assert.ok(rows.every(row => row.transaction_type === "income" && row.amount === 25000 && row.category === "Salary"));
  assert.equal((await db.recurring_rules.get(rule.id))?.next_occurrence_date, "2026-03-31");
  const repeat = await generateLocalRecurringEntries("2026-02-28");
  assert.deepEqual(repeat, { generatedCount: 0, skippedCount: 0 });
  await db.recurring_rules.update(rule.id, { next_occurrence_date: "2026-01-31" });
  const replay = await generateLocalRecurringEntries("2026-02-28");
  assert.deepEqual(replay, { generatedCount: 0, skippedCount: 2 });
});

test("recurring rules can pause, resume, and be deleted without deleting generated history", async () => {
  const account = await saveLocalAccount({ name: "Cash", account_type: "cash", currency: "PHP", opening_balance: 0, is_archived: false }, false);
  const rule = await saveLocalRecurringRule({
    name: "Weekly groceries", type: "expense", amount: 500, account_id: account.id,
    category_id: "Groceries", frequency: "weekly", interval_count: 1,
    start_date: "2026-12-01",
  });
  await setLocalRecurringRuleActive(rule.id, false);
  assert.equal((await listLocalRecurringRules()).find(item => item.id === rule.id)?.is_active, false);
  assert.deepEqual(await generateLocalRecurringEntries("2026-12-31"), { generatedCount: 0, skippedCount: 0 });
  await setLocalRecurringRuleActive(rule.id, true);
  assert.equal((await generateLocalRecurringEntries("2026-12-01")).generatedCount, 1);
  const generatedId = "recurring-" + rule.id + "-2026-12-01";
  await removeLocalRecurringRule(rule.id);
  assert.ok((await getLocalDatabase().recurring_rules.get(rule.id))?.deletedAt);
  assert.ok(await getLocalDatabase().transactions.get(generatedId));
});

test("concurrent loan payments cannot overpay, and paused loans reject payment",async()=>{
 await saveLocalAccount({id:"account-1",name:"Cash",account_type:"cash",currency:"PHP",opening_balance:0,is_archived:false},false);
 const loan=await saveLocalLoan({user_id:"local",account_id:"account-1",category:"personal_cash",name:"Test",principal_amount:100,monthly_interest_rate:0,interest_type:"reducing_balance",term_months:12,start_date:"2026-01-01",due_date:"2027-01-01",notes:null,status:"active"});
 const input={user_id:"local",amount:60,payment_date:"2026-01-01",notes:null};
 const outcomes=await Promise.allSettled([saveLocalLoanPayment(loan.id,input),saveLocalLoanPayment(loan.id,input)]);
 assert.equal(outcomes.filter(x=>x.status==="fulfilled").length,1);
 assert.equal((await getLocalDatabase().loanPayments.where("loan_id").equals(loan.id).toArray()).length,1);
 await updateLocalLoan(loan.id,{status:"paused"});
 await assert.rejects(saveLocalLoanPayment(loan.id,{...input,amount:10}),/Resume or reopen/);
});
test("subscription billing anchor survives February and latest payment removal",async()=>{
 await saveLocalAccount({id:"account-1",name:"Cash",account_type:"cash",currency:"PHP",opening_balance:1000,is_archived:false},false);
 const sub=await saveLocalSubscription({user_id:"local",account_id:"account-1",name:"Service",amount:10,billing_frequency:"monthly",next_billing_date:"2026-01-30",category:null,notes:null,is_active:true});
 await saveLocalSubscriptionPayment(sub.id,{user_id:"local",amount:10,paid_date:"2026-01-30",notes:null});
 const second=await saveLocalSubscriptionPayment(sub.id,{user_id:"local",amount:10,paid_date:"2026-03-01",notes:null});
 assert.equal((await getLocalDatabase().subscriptions.get(sub.id))?.next_billing_date,"2026-03-30");
 await removeLocalSubscriptionPayment(sub.id,second.id);
 assert.equal((await getLocalDatabase().subscriptions.get(sub.id))?.next_billing_date,"2026-02-28");
 assert.equal((await getLocalDatabase().subscriptions.get(sub.id))?.billing_anchor_day,30);
});

test("recurring schedules store category IDs but generate recognizable category names",async()=>{
 const account=await saveLocalAccount({name:"Cash",account_type:"cash",currency:"PHP",opening_balance:0,is_archived:false},false);
 const rule=await saveLocalRecurringRule({name:"Salary",type:"income",amount:100,account_id:account.id,category_id:"Salary",frequency:"monthly",interval_count:1,start_date:"2026-01-31"});
 const db=getLocalDatabase();
 assert.equal((await db.categories.get(rule.category_id))?.name,"Salary");
 await saveLocalTransaction({account_id:account.id,transaction_type:"income",amount:100,category:"Salary",description:null,transaction_date:"2026-01-31",transfer_group_id:null,transfer_direction:null},false);
 assert.deepEqual(await generateLocalRecurringEntries("2026-02-28"),{generatedCount:1,skippedCount:1});
 assert.equal((await db.transactions.get("recurring-"+rule.id+"-2026-02-28"))?.category,"Salary");
});

test("currency precision and edited budget date ranges are enforced",async()=>{
 const account=await saveLocalAccount({name:"Cash",account_type:"cash",currency:"PHP",opening_balance:-10.25,is_archived:false},false);
 await assert.rejects(saveLocalTransaction({account_id:account.id,transaction_type:"expense",amount:1.001,category:"Food",description:null,transaction_date:"2026-01-01",transfer_group_id:null,transfer_direction:null},false),/decimal places/);
 const budget=await saveLocalBudget({user_id:"local",account_id:account.id,name:"Food",category:"Food",amount:100,period:"monthly",start_date:"2026-01-01",end_date:null});
 await assert.rejects(updateLocalBudget(budget.id,{start_date:"2026-02-30"}),/valid budget start date/);
});

test("activity paging can reach older matching records",async()=>{
 const db=getLocalDatabase(),now="2026-12-01T00:00:00.000Z";
 await db.activity.bulkAdd(Array.from({length:5101},(_,i)=>({id:"activity-"+i,action:"transaction.created",entity_type:"transaction",entity_id:"entry-"+i,details:{},created_at:new Date(Date.parse(now)+i*1000).toISOString(),createdAt:now,updatedAt:now})));
 const result=await queryLocalActivityPage({page:51,pageSize:100,entityType:"transaction"});
 assert.equal(result.count,5101);assert.equal(result.rows.length,1);assert.equal(result.rows[0].id,"activity-0");
});

test("unlinking a matched manual transaction preserves the entry and schedule cursor",async()=>{
 const db=getLocalDatabase(),now="2026-12-01T00:00:00.000Z";
 await db.transactions.put({id:"manual-match",account_id:"cash",transaction_type:"expense",amount:10,category:"Food",description:null,transaction_date:"2026-12-01",transfer_group_id:null,transfer_direction:null,recurring_rule_id:"rule",recurring_occurrence_date:"2026-12-01",createdAt:now,updatedAt:now});
 await unlinkLocalRecurringMatch("manual-match","rule");
 const row=await db.transactions.get("manual-match");assert.equal(row?.amount,10);assert.equal(row?.recurring_rule_id,null);assert.equal(row?.recurring_occurrence_date,null);assert.equal(row?.deletedAt,undefined);
});

test("new loans post principal and reverse payment entries without backfilling tracker-only loans",async()=>{
 const db=getLocalDatabase();
 await saveLocalAccount({id:"cash",name:"Cash",account_type:"cash",currency:"PHP",opening_balance:1000,is_archived:false},false);
 const input={user_id:"local",account_id:"cash",category:"personal_cash" as const,name:"Cash loan",principal_amount:500,monthly_interest_rate:0,interest_type:"reducing_balance" as const,term_months:12,start_date:"2026-01-01",due_date:"2027-01-01",notes:null,status:"active" as const};
 const loan=await saveLocalLoan(input);
 assert.equal((await db.transactions.get("loan-disbursement-"+loan.id))?.amount,500);
 const payment=await saveLocalLoanPayment(loan.id,{user_id:"local",amount:100,payment_date:"2026-01-02",notes:null});
 assert.equal((await db.transactions.get("loan-principal-"+payment.id))?.amount,100);
 await removeLocalLoanPayment(loan.id,payment.id);
 assert.ok((await db.transactions.get("loan-principal-"+payment.id))?.deletedAt);
 const legacy=await saveLocalLoan({...input,name:"Tracker only",ledger_enabled:false});
 assert.equal(await db.transactions.get("loan-disbursement-"+legacy.id),undefined);
 const legacyPayment=await saveLocalLoanPayment(legacy.id,{user_id:"local",amount:100,payment_date:"2026-01-02",notes:null});
 assert.equal(await db.transactions.get("loan-principal-"+legacyPayment.id),undefined);
});
test("stale subscription dialog cannot record the next billing cycle",async()=>{
 await saveLocalAccount({id:"cash",name:"Cash",account_type:"cash",currency:"PHP",opening_balance:1000,is_archived:false},false);
 const sub=await saveLocalSubscription({user_id:"local",account_id:"cash",name:"Service",amount:50,billing_frequency:"monthly",next_billing_date:"2026-01-31",category:null,notes:null,is_active:true});
 const payment={user_id:"local",amount:50,paid_date:"2026-01-31",notes:null,expectedBillingDate:sub.next_billing_date,expectedUpdatedAt:sub.updatedAt};
 await saveLocalSubscriptionPayment(sub.id,payment);
 await assert.rejects(saveLocalSubscriptionPayment(sub.id,payment),/changed since this dialog opened/);
 assert.equal(await getLocalDatabase().subscriptionPayments.where("subscription_id").equals(sub.id).count(),1);
});

test("archive blocks active commitments and resuming a paused goal on an archived account",async()=>{
 const {updateLocalAccount,updateLocalGoal}=await import("../repository");
 const account=await saveLocalAccount({name:"Archive test",account_type:"bank",currency:"PHP",opening_balance:1000,is_archived:false},false);
 const goal=await saveLocalGoal({user_id:"local",account_id:account.id,name:"Goal",target_amount:500,current_amount:0,target_date:null,status:"active"});
 await assert.rejects(updateLocalAccount(account.id,{is_archived:true}),/active commitments/i);
 assert.equal((await getLocalDatabase().accounts.get(account.id))?.is_archived,false);
 await updateLocalGoal(goal.id,{status:"paused"});
 await updateLocalAccount(account.id,{is_archived:true});
 await assert.rejects(updateLocalGoal(goal.id,{status:"active"}),/restore the linked account/i);
 await updateLocalAccount(account.id,{is_archived:false});
 assert.equal((await updateLocalGoal(goal.id,{status:"active"})).status,"active");
});
test("future goal contribution does not complete actual goal",async()=>{
 const account=await saveLocalAccount({name:"Cash",account_type:"cash",currency:"PHP",opening_balance:500,is_archived:false},false);
 const goal=await saveLocalGoal({user_id:"local",account_id:account.id,name:"Goal",target_amount:100,current_amount:0,target_date:null,status:"active"});
 const future=new Date();future.setDate(future.getDate()+7);
 const {localLedgerDate}=await import("../../domain/ledger-kind");
 const item=await saveLocalGoalContribution({goal_id:goal.id,amount:100,contributed_at:localLedgerDate(future),note:null});
 assert.equal((await getLocalDatabase().goals.get(goal.id))?.status,"active");
 assert.equal((await getLocalDatabase().transactions.get("goal-contribution-"+item.id))?.amount,100);
});
test("indexed notification expenses exclude future, tombstoned and unrelated rows",async()=>{
 const {listLocalBudgetExpenses}=await import("../repository");
 const db=getLocalDatabase(),stamp="2026-12-01T12:00:00Z";
 const row={account_id:"cash",transaction_type:"expense" as const,category:"Food",amount:10,description:null,transfer_group_id:null,transfer_direction:null,createdAt:stamp,updatedAt:stamp};
 await db.transactions.bulkAdd([{...row,id:"actual",transaction_date:"2026-12-02"},{...row,id:"future",transaction_date:"2026-12-31"},{...row,id:"deleted",transaction_date:"2026-12-02",deletedAt:stamp},{...row,id:"other",account_id:"other",transaction_date:"2026-12-02"},{...row,id:"income",transaction_type:"income",transaction_date:"2026-12-02"}]);
 const budget={account_id:"cash",category:"Food",period:"monthly" as const,start_date:"2026-12-01",end_date:null};
 assert.deepEqual((await listLocalBudgetExpenses([budget],"2026-12-10")).map(row=>row.id),["actual"]);
 assert.deepEqual(await listLocalBudgetExpenses([],"2026-12-10"),[]);
});
