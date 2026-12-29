import { getLocalDatabase } from "../local-database";
import { assertCurrencyAmount, currencyExponent } from "@/domain/currency";
import { allocateLoanPayment, calculateLoanPaymentState, loanIsPaid, calculateLoanDueDate } from "@/domain/loan";
import { LocalRepository, timestamp, newId, assertValidTransactionDate, assertPositiveTransactionAmount } from "./base";
import { recordLocalActivity } from "./activity";

export function loansRepository() { return new LocalRepository(getLocalDatabase().loans); }
export type LoanInput = Omit<import("../local-database").LoanRecord,"id"|"createdAt"|"updatedAt"|"deletedAt">&{id?:string}&Partial<Pick<import("../local-database").LoanRecord,"createdAt"|"updatedAt">>;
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
type LoanRecord=import("../local-database").LoanRecord;
type LoanPaymentRecord=import("../local-database").LoanPaymentRecord;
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
export async function updateLocalLoan(id:string,patch:Partial<Omit<import("../local-database").LoanRecord,"id"|"createdAt"|"updatedAt">>){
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
function calcLoan(l:import("../local-database").LoanRecord){return{principal:l.principal_amount,monthlyInterestRate:l.monthly_interest_rate,termMonths:l.term_months,interestType:l.interest_type,startDate:l.start_date} as const;}
function calcPayment(p:import("../local-database").LoanPaymentRecord){return{id:p.id,amount:p.amount,paymentDate:p.payment_date,principalPaid:p.principal_paid,interestPaid:p.interest_paid,allocationMethod:p.allocation_method,createdAt:p.createdAt} as const;}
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
