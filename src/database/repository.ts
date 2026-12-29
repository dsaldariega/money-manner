import type { Table } from "dexie";
import { defaultCategoryName, resolveCategoryChoice } from "@/domain/categories";
import { assertCurrencyAmount, currencyExponent, sumCurrencyAmounts } from "@/domain/currency";
import {localLedgerDate} from "@/domain/ledger-kind";
import {budgetWindow} from "@/domain/budget";
import { getLocalDatabase, type AccountRecord, type LocalRecord, type TransactionRecord } from "./local-database";
import { allocateLoanPayment, calculateLoanPaymentState, loanIsPaid, calculateLoanDueDate } from "@/domain/loan";
import { addSubscriptionBillingPeriod, subscriptionBillingAnchor } from "@/domain/subscription";
import { advanceRecurringDateFromAnchor, compareDateOnly, getDueRecurringDates, hasMatchingManualRecurringTransaction, type RecurringFrequency } from "@/domain/recurring";

export type RecordInput<T extends LocalRecord> = Omit<T, "createdAt" | "updatedAt" | "deletedAt"> & Partial<Pick<T, "createdAt" | "updatedAt">>;

function timestamp() { return new Date().toISOString(); }

export class LocalRepository<T extends LocalRecord> {
  constructor(private readonly table: Table<T, string>) {}

  async list(includeDeleted = false): Promise<T[]> {
    const rows = await this.table.toArray();
    return includeDeleted ? rows : rows.filter((row) => !row.deletedAt);
  }

  async get(id: string): Promise<T | undefined> {
    const row = await this.table.get(id);
    return row && !row.deletedAt ? row : undefined;
  }

  async put(input: RecordInput<T>): Promise<T> {
    const existing = await this.table.get(input.id);
    const now = timestamp();
    const record = {
      ...input,
      createdAt: existing?.createdAt ?? input.createdAt ?? now,
      updatedAt: now,
      deletedAt: undefined,
    } as T;
    await this.table.put(record);
    return record;
  }

  async update(id: string, patch: Partial<Omit<T, "id" | "createdAt" | "updatedAt">>): Promise<T> {
    const existing = await this.table.get(id);
    if (!existing || existing.deletedAt) throw new Error(`Record not found: ${id}`);
    const record = { ...existing, ...patch, id, updatedAt: timestamp(), deletedAt: undefined } as T;
    await this.table.put(record);
    return record;
  }

  async remove(id: string): Promise<void> {
    const existing = await this.table.get(id);
    if (!existing || existing.deletedAt) return;
    await this.table.put({ ...existing, updatedAt: timestamp(), deletedAt: timestamp() });
  }
}

export type AccountInput = Omit<AccountRecord, "id" | "createdAt" | "updatedAt" | "deletedAt"> & { id?: string } & Partial<Pick<AccountRecord, "createdAt" | "updatedAt">>;
export type TransactionInput = Omit<TransactionRecord, "id" | "createdAt" | "updatedAt" | "deletedAt"> & { id?: string } & Partial<Pick<TransactionRecord, "createdAt" | "updatedAt">>;
function newId() { return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
export function accountsRepository() { return new LocalRepository(getLocalDatabase().accounts); }
export function transactionsRepository() { return new LocalRepository(getLocalDatabase().transactions); }
export function budgetsRepository() { return new LocalRepository(getLocalDatabase().budgets); }
export function goalsRepository() { return new LocalRepository(getLocalDatabase().goals); }
export function loansRepository() { return new LocalRepository(getLocalDatabase().loans); }
export function subscriptionsRepository() { return new LocalRepository(getLocalDatabase().subscriptions); }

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
export async function listLocalCategories(){return new LocalRepository(getLocalDatabase().categories).list();}
async function ensureRecurringCategory(value:string,type:"income"|"expense") {
 const db=getLocalDatabase(),rows=await db.categories.toArray();
 const found=resolveCategoryChoice(rows,value,type);
 if(found)return found;
 if(rows.some(row=>row.id===value))throw new Error("Choose a valid category for this recurring item.");
 const name=defaultCategoryName(value,type);
 if(!name)throw new Error("Choose a valid category for this recurring item.");
 const id="system-category-"+type+"-"+encodeURIComponent(name.toLowerCase()),now=timestamp();
 const existing=await db.categories.get(id);
 if(existing?.deletedAt)throw new Error("Choose a valid category for this recurring item.");
 const category={id,name,type,icon:null,color:null,is_system:true,createdAt:now,updatedAt:now};
 await db.categories.put(category);return category;
}
function assertValidTransactionDate(value: string, label = "transaction date") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value + "T00:00:00.000Z")) || new Date(value + "T00:00:00.000Z").toISOString().slice(0, 10) !== value) {
    throw new Error("Enter a valid " + label + ".");
  }
}
function assertPositiveTransactionAmount(value: number) {
  if (!Number.isFinite(value) || value <= 0) throw new Error("Transaction amount must be greater than zero.");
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

export type LoanInput = Omit<import("./local-database").LoanRecord,"id"|"createdAt"|"updatedAt"|"deletedAt">&{id?:string}&Partial<Pick<import("./local-database").LoanRecord,"createdAt"|"updatedAt">>;
export async function listLocalLoans(includeDeleted=false){return new LocalRepository(getLocalDatabase().loans).list(includeDeleted);}
async function validateLoan(input:LoanInput,allowArchived=false){
 const account=await getLocalDatabase().accounts.get(input.account_id);
 if(!account||account.deletedAt||(!allowArchived&&account.is_archived))throw new Error("Choose an active account.");
 if(currencyExponent(account.currency)!==2)throw new Error("Loan interest allocation currently requires a two-decimal currency.");
 assertCurrencyAmount(input.principal_amount,account.currency,"Loan principal");
 if(!input.name.trim())throw new Error("Enter a loan name.");
 if(!Number.isFinite(input.monthly_interest_rate)||input.monthly_interest_rate<0||input.monthly_interest_rate>100||Math.abs(input.monthly_interest_rate*100-Math.round(input.monthly_interest_rate*100))>1e-7)throw new Error("Enter a monthly interest rate from 0 to 100 with at most two decimal places.");
 if(!Number.isInteger(input.term_months)||input.term_months<1||input.term_months>600)throw new Error("Enter a loan term between 1 and 600 months.");
 if(!["flat_rate","reducing_balance"].includes(input.interest_type)||!["active","paused","paid"].includes(input.status)||!["personal_cash","car_auto","housing_mortgage","other"].includes(input.category))throw new Error("Invalid loan details.");
 assertValidTransactionDate(input.start_date,"loan start date");
}
type LoanRecord=import("./local-database").LoanRecord;
type LoanPaymentRecord=import("./local-database").LoanPaymentRecord;
function cashLoan(loan:LoanRecord){return loan.category==="personal_cash"||loan.category==="other";}
async function removeLedgerRow(id:string,now:string){const db=getLocalDatabase(),row=await db.transactions.get(id);if(row&&!row.deletedAt)await db.transactions.put({...row,deletedAt:now,updatedAt:now});}
async function writeLoanLedgerRow(id:string,loan:LoanRecord,type:"income"|"expense",amount:number,category:string,date:string,now:string){
 const db=getLocalDatabase();if(amount<=0){await removeLedgerRow(id,now);return;}
 const previous=await db.transactions.get(id);
 await db.transactions.put({id,account_id:loan.account_id,transaction_type:type,amount,category,description:category+": "+loan.name,transaction_date:date,transfer_group_id:null,transfer_direction:null,createdAt:previous?.createdAt??now,updatedAt:now});
}
async function syncLoanDisbursement(loan:LoanRecord,now:string){if(loan.ledger_enabled){await writeLoanLedgerRow("loan-disbursement-"+loan.id,loan,"income",cashLoan(loan)?loan.principal_amount:0,"Loan proceeds",loan.start_date,now);}}
async function syncLoanPaymentLedger(loan:LoanRecord,payment:LoanPaymentRecord,now:string){if(loan.ledger_enabled){await writeLoanLedgerRow("loan-principal-"+payment.id,loan,"expense",payment.principal_paid,"Loan principal repayment",payment.payment_date,now);await writeLoanLedgerRow("loan-interest-"+payment.id,loan,"expense",payment.interest_paid,"Loan interest",payment.payment_date,now);}}
export async function saveLocalLoan(input:LoanInput){
 const db=getLocalDatabase();
 const row=await db.transaction("rw",db.loans,db.accounts,db.transactions,async()=>{
  await validateLoan(input);if(input.status==="paid")throw new Error("Record repayments before marking a loan as paid.");
  const{id,...rest}=input;if(id&&await db.loans.get(id))throw new Error("Loan already exists. Use Edit instead.");const loan=await new LocalRepository(db.loans).put({id:id||newId(),...rest,ledger_enabled:input.ledger_enabled??true,due_date:calculateLoanDueDate(input.start_date,input.term_months)});await syncLoanDisbursement(loan,timestamp());return loan;
 });
 await recordLocalActivity("loan.created","loan",row.id,{name:row.name});return row;
}
export async function updateLocalLoan(id:string,patch:Partial<Omit<import("./local-database").LoanRecord,"id"|"createdAt"|"updatedAt">>){
 const db=getLocalDatabase();
 const row=await db.transaction("rw",db.loans,db.loanPayments,db.accounts,db.transactions,async()=>{
  const existing=await db.loans.get(id);if(!existing||existing.deletedAt)throw new Error("Loan not found.");
  if(patch.ledger_enabled!==undefined&&patch.ledger_enabled!==existing.ledger_enabled)throw new Error("Existing loans require explicit reconciliation to change accounting mode.");
  const next={...existing,...patch};
  const payments=(await db.loanPayments.where("loan_id").equals(id).toArray()).filter(p=>!p.deletedAt);
  const fields=["principal_amount","monthly_interest_rate","term_months","start_date","interest_type","account_id","category"] as const;
  const changed=fields.some(k=>existing[k]!==next[k]);
  if(payments.length&&changed)throw new Error("Loan calculation details cannot be changed after repayments have been recorded.");
  if(changed||patch.name!==undefined)await validateLoan(next,next.account_id===existing.account_id);
  if(!["active","paused","paid"].includes(next.status))throw new Error("Invalid loan status.");
  if(next.status==="active"&&(existing.status!=="active"||next.account_id!==existing.account_id)){const account=await db.accounts.get(next.account_id);if(!account||account.deletedAt||account.is_archived)throw new Error("Restore the linked account before activating this loan.");}
  if(next.status==="paid"&&existing.status!=="paid"&&!loanIsPaid(calcLoan(next),calculateLoanPaymentState(calcLoan(next),payments.map(calcPayment))))throw new Error("The remaining loan obligation must be settled before marking it as paid.");
  const row=await new LocalRepository(db.loans).update(id,{...patch,...(changed?{due_date:calculateLoanDueDate(next.start_date,next.term_months)}:{})});await syncLoanDisbursement(row,timestamp());return row;
 });
 await recordLocalActivity(patch.status?"loan.status_updated":"loan.updated","loan",row.id,{name:row.name,status:row.status});return row;
}
export async function removeLocalLoan(id:string){
 const db=getLocalDatabase();const removed=await db.transaction("rw",db.loans,db.loanPayments,db.transactions,async()=>{
 const loan=await db.loans.get(id);if(!loan||loan.deletedAt)return null;
 const now=timestamp();await db.loans.put({...loan,updatedAt:now,deletedAt:now});
 for(const p of await db.loanPayments.where("loan_id").equals(id).toArray()){if(!p.deletedAt)await db.loanPayments.put({...p,updatedAt:now,deletedAt:now});if(loan.ledger_enabled){await removeLedgerRow("loan-principal-"+p.id,now);await removeLedgerRow("loan-interest-"+p.id,now);}}
 if(loan.ledger_enabled)await removeLedgerRow("loan-disbursement-"+id,now);return loan;
 });if(removed)await recordLocalActivity("loan.deleted","loan",id,{name:removed.name});
}
export async function listLocalLoanPayments(includeDeleted=false){return new LocalRepository(getLocalDatabase().loanPayments).list(includeDeleted);}
function calcLoan(l:import("./local-database").LoanRecord){return{principal:l.principal_amount,monthlyInterestRate:l.monthly_interest_rate,termMonths:l.term_months,interestType:l.interest_type,startDate:l.start_date} as const;}
function calcPayment(p:import("./local-database").LoanPaymentRecord){return{id:p.id,amount:p.amount,paymentDate:p.payment_date,principalPaid:p.principal_paid,interestPaid:p.interest_paid,allocationMethod:p.allocation_method,createdAt:p.createdAt} as const;}
export async function saveLocalLoanPayment(loanId:string,input:{user_id:string;amount:number;payment_date:string;notes:string|null}){
 const db=getLocalDatabase();
 assertPositiveTransactionAmount(input.amount);
 assertValidTransactionDate(input.payment_date,"payment date");
 const payment=await db.transaction("rw",db.loanPayments,db.loans,db.accounts,db.transactions,async()=>{
  const loan=await db.loans.get(loanId);
  if(!loan||loan.deletedAt)throw new Error("Loan not found.");
  if(loan.status!=="active")throw new Error("Resume or reopen the loan before recording a payment.");
  const account=await db.accounts.get(loan.account_id);if(!account||account.deletedAt||account.is_archived)throw new Error("The linked account is unavailable.");
  if(currencyExponent(account.currency)!==2)throw new Error("Loan interest allocation currently requires a two-decimal currency.");
  assertCurrencyAmount(input.amount,account.currency,"Loan payment");
  const payments=(await db.loanPayments.where("loan_id").equals(loanId).toArray()).filter(p=>!p.deletedAt);
  const state=calculateLoanPaymentState(calcLoan(loan),payments.map(calcPayment));
  const allocation=allocateLoanPayment(calcLoan(loan),state,{amount:input.amount,paymentDate:input.payment_date});
  const now=timestamp(),payment={id:newId(),user_id:input.user_id,loan_id:loanId,amount:input.amount,principal_paid:allocation.principalPaid,interest_paid:allocation.interestPaid,payment_date:input.payment_date,notes:input.notes,allocation_method:"automatic" as const,createdAt:now,updatedAt:now};
  const next=calculateLoanPaymentState(calcLoan(loan),[...payments,payment].map(calcPayment));
  await db.loanPayments.add(payment);
  await syncLoanPaymentLedger(loan,payment,now);
  await db.loans.put({...loan,status:loanIsPaid(calcLoan(loan),next)?"paid":"active",updatedAt:now});
  return payment;
 });
 await recordLocalActivity("loan.payment_recorded","loan",loanId,{amount:payment.amount});return payment;
}
export async function removeLocalLoanPayment(loanId:string,paymentId:string){
 const db=getLocalDatabase();
 await db.transaction("rw",db.loanPayments,db.loans,db.transactions,async()=>{
  const loan=await db.loans.get(loanId),target=await db.loanPayments.get(paymentId);
  if(!loan||loan.deletedAt)throw new Error("Loan not found.");
  if(!target||target.deletedAt||target.loan_id!==loanId)throw new Error("Loan payment not found.");
  const remaining=(await db.loanPayments.where("loan_id").equals(loanId).toArray()).filter(p=>!p.deletedAt&&p.id!==paymentId).sort((a,b)=>a.payment_date.localeCompare(b.payment_date)||a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id));
  const replay:ReturnType<typeof calcPayment>[]=[];
  const now=timestamp();
  for(const current of remaining){
   if(current.allocation_method==="manual"){replay.push(calcPayment(current));continue;}
   const state=calculateLoanPaymentState(calcLoan(loan),replay);
   const allocation=allocateLoanPayment(calcLoan(loan),state,{amount:current.amount,paymentDate:current.payment_date});
   const next={...current,principal_paid:allocation.principalPaid,interest_paid:allocation.interestPaid,updatedAt:now};
   await db.loanPayments.put(next);await syncLoanPaymentLedger(loan,next,now);replay.push(calcPayment(next));
  }
  await db.loanPayments.put({...target,updatedAt:now,deletedAt:now});
  if(loan.ledger_enabled){await removeLedgerRow("loan-principal-"+target.id,now);await removeLedgerRow("loan-interest-"+target.id,now);}
  const state=calculateLoanPaymentState(calcLoan(loan),replay);
  const status=loanIsPaid(calcLoan(loan),state)?"paid":loan.status==="paid"?"active":loan.status;
  await db.loans.put({...loan,status,updatedAt:now});
 });
 await recordLocalActivity("loan.payment_deleted","loan",loanId,{payment_id:paymentId});
}

export type SubscriptionInput = Omit<import("./local-database").SubscriptionRecord,"id"|"createdAt"|"updatedAt"|"deletedAt">&{id?:string}&Partial<Pick<import("./local-database").SubscriptionRecord,"createdAt"|"updatedAt">>;
export type SubscriptionPaymentInput = Omit<import("./local-database").SubscriptionPaymentRecord,"id"|"createdAt"|"updatedAt"|"deletedAt">&{id?:string}&Partial<Pick<import("./local-database").SubscriptionPaymentRecord,"createdAt"|"updatedAt">>;
function assertSubscriptionDate(value:string,label:string){
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
 if(!match)throw new Error("Enter a valid "+label+".");
 const date=new Date(Date.UTC(Number(match[1]),Number(match[2])-1,Number(match[3])));
 if(date.toISOString().slice(0,10)!==value)throw new Error("Enter a valid "+label+".");
}
export async function listLocalSubscriptions(includeDeleted=false){return new LocalRepository(getLocalDatabase().subscriptions).list(includeDeleted);}
export async function saveLocalSubscription(input:SubscriptionInput){
 const db=getLocalDatabase(),account=await db.accounts.get(input.account_id);
 if(!account||account.deletedAt||account.is_archived)throw new Error("Choose an active account.");
 if(!input.name.trim()||!Number.isFinite(input.amount)||input.amount<=0)throw new Error("Enter a valid subscription name and amount.");
 assertCurrencyAmount(input.amount,account.currency,"Subscription amount");
 if(!["weekly","monthly","quarterly","yearly"].includes(input.billing_frequency))throw new Error("Invalid billing frequency.");
 assertSubscriptionDate(input.next_billing_date,"next billing date");
 const row=await new LocalRepository(db.subscriptions).put({...input,id:input.id||newId(),billing_anchor_day:subscriptionBillingAnchor(input.next_billing_date)});
 await recordLocalActivity("subscription.created","subscription",row.id,{name:row.name});return row;
}
export async function updateLocalSubscription(id:string,patch:Partial<Omit<import("./local-database").SubscriptionRecord,"id"|"createdAt"|"updatedAt">>){
 const db=getLocalDatabase();
 const row=await db.transaction("rw",db.accounts,db.subscriptions,db.subscriptionPayments,async()=>{
 const existing=await db.subscriptions.get(id);
 if(!existing||existing.deletedAt)throw new Error("Subscription was not found.");
 if(patch.is_active===true&&!existing.is_active){const account=await db.accounts.get(patch.account_id??existing.account_id);if(!account||account.deletedAt||account.is_archived)throw new Error("Restore the linked account before resuming this subscription.");}
 if(patch.account_id){const account=await db.accounts.get(patch.account_id);if(!account||account.deletedAt||account.is_archived)throw new Error("Choose an active account.");}
 if(patch.amount!==undefined||patch.account_id!==undefined){const account=await db.accounts.get(patch.account_id??existing.account_id);if(!account||account.deletedAt)throw new Error("Choose an active account.");assertCurrencyAmount(patch.amount??existing.amount,account.currency,"Subscription amount");}
 if(patch.billing_frequency!==undefined&&!["weekly","monthly","quarterly","yearly"].includes(patch.billing_frequency))throw new Error("Invalid billing frequency.");
 if(patch.name!==undefined&&!patch.name.trim())throw new Error("Enter a subscription name.");
 if(patch.next_billing_date)assertSubscriptionDate(patch.next_billing_date,"next billing date");
 const payments=(await db.subscriptionPayments.where("subscription_id").equals(id).toArray()).filter(p=>!p.deletedAt);
 if(payments.length&&((patch.account_id&&patch.account_id!==existing.account_id)||(patch.category!==undefined&&patch.category!==existing.category)))throw new Error("Linked account and category cannot be changed after payments have been recorded.");
 const nextDate=patch.next_billing_date??existing.next_billing_date;
 const anchor=nextDate!==existing.next_billing_date?subscriptionBillingAnchor(nextDate):existing.billing_anchor_day??subscriptionBillingAnchor(nextDate);
 return new LocalRepository(db.subscriptions).update(id,{...patch,billing_anchor_day:anchor});
 });
 await recordLocalActivity(patch.is_active!==undefined?"subscription.status_updated":"subscription.updated","subscription",row.id,{name:row.name,is_active:row.is_active});return row;
}
export async function removeLocalSubscription(id:string){
 const db=getLocalDatabase(),row=await db.subscriptions.get(id);if(!row||row.deletedAt)return;
 const now=timestamp(),payments=await db.subscriptionPayments.where("subscription_id").equals(id).toArray();
 await db.transaction("rw",db.subscriptions,db.subscriptionPayments,db.transactions,async()=>{
  await db.subscriptions.put({...row,updatedAt:now,deletedAt:now});
  for(const p of payments){if(!p.deletedAt)await db.subscriptionPayments.put({...p,updatedAt:now,deletedAt:now});const linked=await db.transactions.get("subscription-payment-"+p.id);if(linked&&!linked.deletedAt)await db.transactions.put({...linked,updatedAt:now,deletedAt:now});}
 });
 await recordLocalActivity("subscription.deleted","subscription",id,{name:row.name,payments:payments.length});
}
export async function listLocalSubscriptionPayments(includeDeleted=false){return new LocalRepository(getLocalDatabase().subscriptionPayments).list(includeDeleted);}
export async function saveLocalSubscriptionPayment(subscriptionId:string,input:{user_id:string;amount:number;paid_date:string;notes:string|null;expectedBillingDate?:string;expectedUpdatedAt?:string}){
 const db=getLocalDatabase();
 assertPositiveTransactionAmount(input.amount);assertSubscriptionDate(input.paid_date,"payment date");
 // Capture the displayed cycle before taking the lock, so a concurrent click cannot pay the next cycle unintentionally.
 const selected=await db.subscriptions.get(subscriptionId);
 if(!selected||selected.deletedAt)throw new Error("Subscription not found.");
 if((input.expectedBillingDate!==undefined&&input.expectedBillingDate!==selected.next_billing_date)||(input.expectedUpdatedAt!==undefined&&input.expectedUpdatedAt!==selected.updatedAt))throw new Error("Subscription changed since this dialog opened. Close it and review the current billing cycle.");
 const payment=await db.transaction("rw",db.subscriptionPayments,db.subscriptions,db.transactions,db.accounts,async()=>{
  const subscription=await db.subscriptions.get(subscriptionId);
  if(!subscription||subscription.deletedAt||subscription.next_billing_date!==selected.next_billing_date||subscription.updatedAt!==selected.updatedAt)throw new Error("Subscription billing schedule changed. Please try again.");
  if(!subscription.is_active)throw new Error("Resume the subscription before recording a payment.");
  const account=await db.accounts.get(subscription.account_id);
  if(!account||account.deletedAt||account.is_archived)throw new Error("The linked account is unavailable. Choose an active account before recording a payment.");
  assertCurrencyAmount(input.amount,account.currency,"Subscription payment");
  if((await db.subscriptionPayments.where("subscription_id").equals(subscriptionId).toArray()).some(p=>!p.deletedAt&&p.billing_date===subscription.next_billing_date))throw new Error("This billing cycle has already been paid.");
  const billingDate=subscription.next_billing_date,anchor=subscription.billing_anchor_day??subscriptionBillingAnchor(billingDate),now=timestamp();
  const nextBillingDate=addSubscriptionBillingPeriod(billingDate,subscription.billing_frequency,anchor);
  const payment={id:newId(),user_id:input.user_id,subscription_id:subscriptionId,amount:input.amount,billing_date:billingDate,paid_date:input.paid_date,notes:input.notes,createdAt:now,updatedAt:now};
  const transaction={id:"subscription-payment-"+payment.id,account_id:subscription.account_id,transaction_type:"expense" as const,amount:payment.amount,category:subscription.category,description:"Subscription payment: "+subscription.name,transaction_date:input.paid_date,transfer_group_id:null,transfer_direction:null,createdAt:now,updatedAt:now};
  await db.subscriptionPayments.add(payment);await db.transactions.add(transaction);
  await db.subscriptions.put({...subscription,billing_anchor_day:anchor,next_billing_date:nextBillingDate,updatedAt:now});return payment;
 });
 await recordLocalActivity("subscription.payment_recorded","subscription",subscriptionId,{amount:payment.amount,payment_id:payment.id});return payment;
}
export async function removeLocalSubscriptionPayment(subscriptionId:string,paymentId:string){
 const db=getLocalDatabase();
 await db.transaction("rw",db.subscriptionPayments,db.subscriptions,db.transactions,async()=>{
  const subscription=await db.subscriptions.get(subscriptionId),payment=await db.subscriptionPayments.get(paymentId);
  if(!subscription||subscription.deletedAt)throw new Error("Subscription not found.");
  if(!payment||payment.deletedAt||payment.subscription_id!==subscriptionId)throw new Error("Payment history entry not found.");
  const anchor=subscription.billing_anchor_day??subscriptionBillingAnchor(payment.billing_date),now=timestamp();
  let nextDate=subscription.next_billing_date;
  const later=(await db.subscriptionPayments.where("subscription_id").equals(subscriptionId).toArray()).some(p=>!p.deletedAt&&p.id!==paymentId&&p.billing_date>=payment.billing_date);
  if(!later&&nextDate===addSubscriptionBillingPeriod(payment.billing_date,subscription.billing_frequency,anchor))nextDate=payment.billing_date;
  await db.subscriptionPayments.put({...payment,updatedAt:now,deletedAt:now});
  const linked=await db.transactions.get("subscription-payment-"+payment.id);if(linked&&!linked.deletedAt)await db.transactions.put({...linked,updatedAt:now,deletedAt:now});
  await db.subscriptions.put({...subscription,next_billing_date:nextDate,updatedAt:now});
 });
 await recordLocalActivity("subscription.payment_deleted","subscription",subscriptionId,{payment_id:paymentId});
}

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

export type BudgetInput = Omit<import("./local-database").BudgetRecord, "id" | "createdAt" | "updatedAt" | "deletedAt"> & { id?: string } & Partial<Pick<import("./local-database").BudgetRecord, "createdAt" | "updatedAt">>;
export type GoalInput = Omit<import("./local-database").GoalRecord, "id" | "createdAt" | "updatedAt" | "deletedAt"> & { id?: string } & Partial<Pick<import("./local-database").GoalRecord, "createdAt" | "updatedAt">>;
export async function recordLocalActivity(action: string, entityType: string, entityId: string, details: Record<string, unknown> = {}) {
  const now = timestamp();
  const record = {
    id: newId(), action, entity_type: entityType, entity_id: entityId, details,
    created_at: now, createdAt: now, updatedAt: now,
  };
  // Financial writes may already be committed. Do not report them as failed solely because audit logging failed.
  try { await getLocalDatabase().activity.add(record); } catch (error) { console.error("Activity log write failed after operation",error); }
  if (typeof window !== "undefined") window.dispatchEvent(new Event("budgetnest:data-changed"));
  return record;
}
export async function listLocalActivity(options: { entityType?: string; days?: number; limit?: number } = {}) {
  const rows = await getLocalDatabase().activity.toArray();
  const cutoff = options.days ? Date.now() - options.days * 86400000 : null;
  return rows
    .filter(row => !row.deletedAt)
    .filter(row => !options.entityType || row.entity_type === options.entityType)
    .filter(row => cutoff === null || Date.parse(row.created_at) >= cutoff)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, Math.min(Math.max(options.limit ?? 1000, 1), 5000));
}
export async function queryLocalActivityPage(options:{entityType?:string;days?:number;page:number;pageSize:number;matches?:(row:import("./local-database").ActivityRecord)=>boolean}){
 const db=getLocalDatabase(),cutoff=options.days?new Date(Date.now()-options.days*86400000).toISOString():null;
 const today=new Date();today.setHours(0,0,0,0);const tomorrow=new Date(today);tomorrow.setDate(tomorrow.getDate()+1);
 const base=()=> (cutoff?db.activity.where("created_at").aboveOrEqual(cutoff).reverse():db.activity.orderBy("created_at").reverse()).filter(row=>!row.deletedAt&&(!options.entityType||row.entity_type===options.entityType));
 return db.transaction("r",db.activity,async()=>{
  const total=await base().count(),todayCount=await base().filter(row=>row.created_at>=today.toISOString()&&row.created_at<tomorrow.toISOString()).count();
  const filtered=()=>base().filter(row=>!options.matches||options.matches(row));
  const count=await filtered().count(),pageSize=Math.min(250,Math.max(1,options.pageSize)),page=Math.max(0,Math.min(options.page,Math.ceil(count/pageSize)-1));
  return {rows:await filtered().offset(page*pageSize).limit(pageSize).toArray(),total,todayCount,count,page};
 });
}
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
export async function updateLocalBudget(id: string, patch: Partial<Omit<import("./local-database").BudgetRecord, "id" | "createdAt" | "updatedAt">>) {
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
export async function updateLocalGoal(id: string, patch: Partial<Omit<import("./local-database").GoalRecord, "id" | "createdAt" | "updatedAt">>) {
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
