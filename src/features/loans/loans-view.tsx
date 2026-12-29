"use client";
import {DialogHeader,DialogBody,DialogFooter,dialogContentClass} from "@/components/ui/dialog-parts";
import {FormDialog,FormCancelButton} from "@/components/patterns/form-dialog";
import {RecordCard} from "@/components/patterns/record-card";
import {RecordGrid} from "@/components/patterns/record-grid";
import {FilterToolbar} from "@/components/patterns/filter-toolbar";
import {SectionHeader} from "@/components/patterns/section-header";
import {MetricCard} from "@/components/ui/metric-card";
import {SummaryGrid} from "@/components/patterns/summary-grid";
import { useCallback,useEffect,useMemo,useState,useRef } from "react";
import { useRouter } from "next/navigation";
import { Plus,RefreshCw,Pencil,Trash2,Banknote, FilterX } from "lucide-react";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Modal } from "@/components/ui/modal";
import { Alert } from "@/components/ui/alert";
import { Pagination } from "@/components/ui/pagination";
import { ActionMenu,ActionMenuItem } from "@/components/ui/action-menu";
import { LoadingState } from "@/components/ui/loading-state";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import { DataTable } from "@/components/ui/data-table";
import { saveLocalLoan, updateLocalLoan, removeLocalLoan, saveLocalLoanPayment, removeLocalLoanPayment, isLoanCategory, type LoanCategory } from "@/database";
import {invalidateWorkspaceQueries} from "@/database/read-cache";
import { listLocalAccounts, listLocalLoans, listLocalLoanPayments } from "@/database/view-queries";
import { SuccessToast, useToastNotice } from "@/components/feedback/success-toast";
import {sumCurrencyAmounts,formatCurrency} from "@/domain/currency";
import { calculateLoanDueDate, calculateLoanPaymentPreview, calculateLoanPaymentState, calculateMonthlyLoanEstimate, roundLoanMoney } from "@/domain/loan";

type Status = "active" | "paid" | "paused";
type InterestType = "flat_rate" | "reducing_balance";
const loanCategoryOptions: { value: LoanCategory; label: string; createsCashInflow: boolean }[] = [
  { value: "personal_cash", label: "Personal / Cash", createsCashInflow: true },
  { value: "car_auto", label: "Car / Auto", createsCashInflow: false },
  { value: "housing_mortgage", label: "Housing / Mortgage", createsCashInflow: false },
  { value: "other", label: "Other", createsCashInflow: true },
];
type Account = { id: string; name: string; currency: string; is_archived: boolean };
type Loan = {
  id: string; user_id: string; account_id: string; category: LoanCategory; name: string;
  principal_amount: number; monthly_interest_rate: number; interest_type: InterestType; term_months: number;
  start_date: string; due_date: string | null; notes: string | null;
  status: Status; created_at: string; ledger_enabled?:boolean;
};
type Payment = {
  id: string; user_id: string; loan_id: string; amount: number;
  principal_paid: number; interest_paid: number; payment_date: string;
  notes: string | null; allocation_method: "manual" | "automatic"; created_at: string;
};
type LoanForm = {
  account_id: string; category: LoanCategory; name: string; principal_amount: string;
  monthly_interest_rate: string; interest_type: InterestType; term_months: string;
  start_date: string; due_date: string; notes: string; status: Status;
};
type PaymentForm = { amount: string; payment_date: string; notes: string };
const today = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
};
const emptyLoan = (): LoanForm => ({ account_id: "", category: "personal_cash", name: "", principal_amount: "", monthly_interest_rate: "0", interest_type: "reducing_balance", term_months: "12", start_date: today(), due_date: "", notes: "", status: "active" });
const emptyPayment = (): PaymentForm => ({ amount: "", payment_date: today(), notes: "" });
const money=formatCurrency;
function dateLabel(value: string) {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}
function loanCalculationInput(loan: Loan) {
  return {
    principal: Number(loan.principal_amount),
    monthlyInterestRate: Number(loan.monthly_interest_rate),
    termMonths: Number(loan.term_months),
    interestType: loan.interest_type,
    startDate: loan.start_date,
  } as const;
}
function paymentSnapshot(loan: Loan, payments: Payment[]) {
  const state = calculateLoanPaymentState(
    loanCalculationInput(loan),
    payments.map(payment => ({
      id: payment.id,
      amount: Number(payment.amount),
      paymentDate: payment.payment_date,
      principalPaid: Number(payment.principal_paid),
      interestPaid: Number(payment.interest_paid),
      allocationMethod: payment.allocation_method,
      createdAt: payment.created_at,
    })),
  );
  return {
    remainingPrincipal: state.outstandingPrincipal,
    accruedInterest: state.accruedInterest,
    flatInterestAccrued: state.flatInterestAccrued,
    totalInterestPaid: state.totalInterestPaid,
    lastPaymentDate: state.lastPaymentDate,
  };
}


function LoanDialog({ accounts, initial, saving, error, onClose, onSave }: {
  accounts: Account[]; initial: LoanForm; saving: boolean; error?:string;
  onClose: () => void; onSave: (value: LoanForm) => void;
}) {
  const [form, setForm] = useState(initial);
  const [formError, setFormError] = useState("");
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const principal = Number(form.principal_amount), rate = Number(form.monthly_interest_rate), months = Number(form.term_months);
    if (!form.account_id) return setFormError("Choose an account for this loan.");
    if (!form.name.trim()) return setFormError("Enter a loan name.");
    if (!Number.isFinite(principal) || principal <= 0) return setFormError("Enter a principal amount greater than zero.");
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) return setFormError("Enter a monthly interest rate between 0 and 100.");
    if (!Number.isInteger(months) || months < 1 || months > 600) return setFormError("Enter a loan term between 1 and 600 months.");
    if (!form.start_date) return setFormError("Choose a start date.");
    onSave({ ...form, due_date: calculateLoanDueDate(form.start_date, months), name: form.name.trim(), principal_amount: String(principal), monthly_interest_rate: String(rate), term_months: String(months) });
  }
  const currency = accounts.find(a => a.id === form.account_id)?.currency ?? "PHP";
  const estimate = calculateMonthlyLoanEstimate(Number(form.principal_amount) || 0, Number(form.monthly_interest_rate) || 0, Number(form.term_months) || 0, form.interest_type);
  const calculatedDueDate = calculateLoanDueDate(form.start_date, Number(form.term_months));

  return <FormDialog title={<>{initial.name?"Edit loan":"Add a loan"}</>} description={<>Record the original loan details. Repayments are recorded separately.</>} busy={saving} size="wide" onClose={onClose} onSubmit={submit} actions={<><FormCancelButton disabled={saving}/><Button type="submit" busy={saving}>Save loan</Button></>}>
    <div className="grid min-w-0 gap-4 @lg:grid-cols-2"><Select label="Loan category" value={form.category} onValueChange={selectedValue=>setForm(v=>({...v,category:selectedValue as LoanCategory}))}>{loanCategoryOptions.map(option=><option key={option.value} value={option.value}>{option.label} · {option.createsCashInflow?"cash proceeds":"no cash proceeds"}</option>)}</Select>
    <Input label="Loan name" placeholder="e.g. Personal loan, Car loan" required maxLength={100} value={form.name} onChange={e=>setForm(v=>({...v,name:e.target.value}))}/></div>
    <div className="grid min-w-0 gap-4 @lg:grid-cols-2"><Select label="Linked account" required value={form.account_id} onValueChange={selectedValue=>setForm(v=>({...v,account_id:selectedValue}))}><option value="">Choose account</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}</Select>
    <Input label="Principal amount" type="number" min="0.01" step="any" required value={form.principal_amount} onChange={e=>setForm(v=>({...v,principal_amount:e.target.value}))}/></div>
    <Select label="Interest calculation method" value={form.interest_type} onValueChange={selectedValue=>setForm(v=>({...v,interest_type:selectedValue as InterestType}))}><option value="flat_rate">Flat Rate — fixed interest for the full term</option><option value="reducing_balance">Reducing Balance — interest decreases as principal is repaid</option></Select>
    <div className="grid gap-4 @lg:grid-cols-2"><Input label="Monthly interest rate (%)" type="number" min="0" max="100" step="any" required value={form.monthly_interest_rate} onChange={e=>setForm(v=>({...v,monthly_interest_rate:e.target.value}))}/><Input label="Term (months)" type="number" min="1" max="600" step="1" required value={form.term_months} onChange={e=>setForm(v=>({...v,term_months:e.target.value}))}/></div>
    <div className="grid gap-4 @lg:grid-cols-2"><Input label="Start date" type="date" required value={form.start_date} onValueChange={selectedValue=>setForm(v=>({...v,start_date:selectedValue}))}/><Input label="Final due date (calculated)" type="date" value={calculatedDueDate} disabled/></div>
    <Textarea label="Notes (optional)" rows={2} maxLength={500} value={form.notes} onChange={e=>setForm(v=>({...v,notes:e.target.value}))}/>
    <Card><p className="m-0 text-xs text-mm-muted">Estimated monthly installment</p><p className="mt-1 mb-2 text-xl font-bold">{money(estimate,currency)}</p><p className="m-0 text-xs text-mm-muted">{form.interest_type==="flat_rate"?"Flat interest is calculated on the original principal for the full term.":"Reducing-balance interest is estimated against the remaining principal."} Actual lender terms may differ.</p></Card>
    {(error||formError)&&<Alert tone="error">{error||formError}</Alert>}
  </FormDialog>;
}
function PaymentDialog({ loan, currency, remainingPrincipal, accruedInterest, flatInterestAccrued, totalInterestPaid, lastPaymentDate, hasPayments, saving, error, onClose, onSave }:  {
  loan: Loan | null; currency: string; remainingPrincipal: number;
  accruedInterest: number; flatInterestAccrued: number; totalInterestPaid: number; lastPaymentDate: string;
  hasPayments: boolean; saving: boolean; error?:string; onClose: () => void; onSave: (value: PaymentForm) => void;
}) {
  const [form, setForm] = useState<PaymentForm>(() => {
    const firstDueDate = loan ? calculateLoanDueDate(loan.start_date, 1) : today();
    const nextDueDate = hasPayments ? calculateLoanDueDate(lastPaymentDate, 1) : firstDueDate;
    const defaultDate = nextDueDate > today() ? nextDueDate : today();
    return { ...emptyPayment(), payment_date: defaultDate };
  });
  const [formError, setFormError] = useState("");
  const amount = Number(form.amount) || 0;
  const previewDate = form.payment_date < lastPaymentDate ? lastPaymentDate : form.payment_date || lastPaymentDate;
  const preview = loan
    ? calculateLoanPaymentPreview(
        loanCalculationInput(loan),
        { outstandingPrincipal: remainingPrincipal, accruedInterest, flatInterestAccrued, totalInterestPaid, lastPaymentDate },
        { amount: Math.max(0, amount), paymentDate: previewDate },
      )
    : { accruedInterestDue: 0, principalPaid: 0, interestPaid: 0, remainingPrincipal, maxPayable: 0, futureInterestPaid: 0 };
  const { accruedInterestDue, principalPaid, interestPaid, maxPayable, futureInterestPaid } = preview;
  const remainingAfterPayment = preview.remainingPrincipal;
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.payment_date) return setFormError("Choose the payment date.");
    if (form.payment_date < lastPaymentDate) return setFormError("Payment date cannot be earlier than the previous payment.");
    if (form.payment_date < (loan?.start_date ?? lastPaymentDate)) return setFormError("Payment date cannot be before the loan start date.");
    if (!Number.isFinite(amount) || amount <= 0) return setFormError("Enter a payment amount greater than zero.");
    if (amount > maxPayable + 0.009) return setFormError("Payment cannot exceed the remaining loan obligation.");
    onSave(form);
  }

  return <FormDialog title={<>Record a loan payment</>} description={<>{loan?.name} · Outstanding principal {money(remainingPrincipal,currency)}</>} busy={saving} size="wide" onClose={onClose} onSubmit={submit} actions={<><FormCancelButton disabled={saving}/><Button type="submit" busy={saving}>Record payment</Button></>}>
    <Input label="Total amount paid" type="number" min="0.01" step="any" required value={form.amount} onChange={e=>setForm(v=>({...v,amount:e.target.value}))}/>
    <Card><p className="m-0 text-xs text-mm-muted">Estimated payment allocation</p><div className="mt-2 flex flex-col gap-2 text-sm">{[["Interest portion",interestPaid],["Principal portion",principalPaid],["Principal remaining",remainingAfterPayment]].map(([label,value])=><div key={label} className="flex justify-between gap-2"><span className="text-mm-muted">{label}</span><strong>{money(Number(value),currency)}</strong></div>)}</div>{amount>0&&amount<accruedInterestDue&&<p className="mb-0 text-xs text-mm-danger-text">The payment is below accrued interest; the unpaid interest will carry forward.</p>}{futureInterestPaid>0&&<p className="mb-0 text-xs text-mm-muted">This payment also settles part of the remaining fixed-term interest.</p>}</Card>
    <Alert>{loan?.interest_type==="flat_rate"?"Flat Rate accrues agreed interest against the original principal over the loan term.":"Reducing Balance calculates interest against the remaining principal."} Enter only the total amount paid; MoneyManner allocates it automatically.</Alert>
    <Input label="Payment date" type="date" min={lastPaymentDate} required value={form.payment_date} onValueChange={selectedValue=>setForm(v=>({...v,payment_date:selectedValue}))}/><Input label="Notes (optional)" maxLength={300} value={form.notes} onChange={e=>setForm(v=>({...v,notes:e.target.value}))}/>
    {(error||formError)&&<Alert tone="error">{error||formError}</Alert>}
  </FormDialog>;
}
export function LoansView() {
  const router = useRouter();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loanDialog, setLoanDialog] = useState(false);
  const [paymentDialog, setPaymentDialog] = useState(false);
  const [editing, setEditing] = useState<Loan | null>(null);
  const [paymentLoan, setPaymentLoan] = useState<Loan | null>(null);
  const [loanForm, setLoanForm] = useState<LoanForm>(emptyLoan());
  const [deleteTarget, setDeleteTarget] = useState<Loan | null>(null);
  const [paymentDeleteTarget, setPaymentDeleteTarget] = useState<Payment | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page,setPage]=useState(0);
  const pageSize=12;
  const [accountFilter, setAccountFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [error, setError] = useState("");
  const [notice, setNotice, noticeType] = useToastNotice();

  const loadController = useRef<AbortController | null>(null);

  const loadData = useCallback(async () => {
    loadController.current?.abort();
    const controller = new AbortController();
    loadController.current = controller;
    const { signal } = controller;
    try {
      const [localAccounts, localLoans, localPayments] = await Promise.all([listLocalAccounts(), listLocalLoans(), listLocalLoanPayments()]);
      if (signal.aborted) return;
      setError("");
      setAccounts(localAccounts.map(a => ({ id:a.id, name:a.name, currency:a.currency, is_archived:a.is_archived })));
      setLoans(localLoans.map(l => ({ ...l, category: isLoanCategory(l.category) ? l.category : "personal_cash", created_at: l.createdAt })));
      setPayments(localPayments.map(({ createdAt, ...payment }) => ({ ...payment, created_at: createdAt })));
    } catch (cause) {
      if (!signal.aborted) setError(cause instanceof Error ? cause.message : "Unable to load loans.");
    } finally { if (!signal.aborted) setLoading(false); }
  }, []);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void loadData(); });
    const refresh = () => { void loadData(); };
    window.addEventListener("budgetnest:data-changed", refresh);
    return () => {
      active = false;
      loadController.current?.abort();
      window.removeEventListener("budgetnest:data-changed", refresh);
    };
  }, [loadData]);

  function openCreate() { setEditing(null); setLoanForm({ ...emptyLoan(), account_id: accounts.find(a => !a.is_archived)?.id ?? "" }); setLoanDialog(true); }
  function openEdit(loan: Loan) {
    setEditing(loan); setLoanForm({ account_id: loan.account_id, category: loan.category ?? "personal_cash", name: loan.name, principal_amount: String(loan.principal_amount), monthly_interest_rate: String(loan.monthly_interest_rate), interest_type: loan.interest_type ?? "reducing_balance", term_months: String(loan.term_months), start_date: loan.start_date, due_date: loan.due_date ?? "", notes: loan.notes ?? "", status: loan.status }); setLoanDialog(true);
  }
  async function saveLoan(value: LoanForm) {
    setSaving(true); setError(""); setNotice("");
    const account = accounts.find(a => a.id === value.account_id);
    if (!account || (account.is_archived && (!editing || editing.account_id !== account.id))) {
      setError("Choose an active account."); setSaving(false); return;
    }
    const payload = {
      account_id: value.account_id, category: value.category, name: value.name,
      principal_amount: Number(value.principal_amount),
      monthly_interest_rate: Number(value.monthly_interest_rate), interest_type: value.interest_type,
      term_months: Number(value.term_months), start_date: value.start_date,
      due_date: calculateLoanDueDate(value.start_date, Number(value.term_months)), notes: value.notes.trim() || null, status: value.status,
    };
    try {
      if (editing) {
        const existingPayments=payments.filter(p=>p.loan_id===editing.id);
        const termsChanged=Number(editing.principal_amount)!==payload.principal_amount||Number(editing.monthly_interest_rate)!==payload.monthly_interest_rate||Number(editing.term_months)!==payload.term_months||editing.start_date!==payload.start_date||(editing.interest_type??"reducing_balance")!==payload.interest_type||editing.account_id!==payload.account_id||(editing.category??"personal_cash")!==payload.category;
        if(existingPayments.length>0&&termsChanged) throw new Error("Loan calculation details cannot be changed after repayments have been recorded. Keep the original terms or create a separate loan record.");
        await updateLocalLoan(editing.id,payload);
      } else await saveLocalLoan({...payload,user_id:"local"});
      setLoanDialog(false); setNotice(editing ? "Loan updated." : "Loan created.", editing ? "update" : "success"); await loadData();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save loan."); }
    finally { setSaving(false); }
  }
  async function recordPayment(value: PaymentForm) {
    if (!paymentLoan) return;
    setSaving(true); setError("");
    try {
      await saveLocalLoanPayment(paymentLoan.id,{user_id:"local",amount:Number(value.amount),payment_date:value.payment_date,notes:value.notes.trim()||null});
      setPaymentDialog(false); setPaymentLoan(null); setNotice("Loan payment recorded and allocated automatically."); await loadData();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to record loan payment."); }
    finally { setSaving(false); }
  }
  async function deleteLoan() {
    if (!deleteTarget) return;
    setSaving(true); setError("");
    try {
      await removeLocalLoan(deleteTarget.id);
      setDeleteTarget(null); setNotice("Loan and its repayment history deleted.", "delete"); await loadData();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to delete loan."); }
    finally { setSaving(false); }
  }
  async function deletePayment() {
    if (!paymentDeleteTarget) return;
    const payment = paymentDeleteTarget;
    setSaving(true); setError("");
    try {
      await removeLocalLoanPayment(payment.loan_id,payment.id);
      setPaymentDeleteTarget(null); setNotice("Payment deleted and subsequent automatic allocations recalculated.", "delete"); await loadData();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to delete payment.");
      setPaymentDeleteTarget(null);
    } finally { setSaving(false); }
  }
  async function setStatus(loan: Loan, status: Status) {
    setError("");
    try {
      await updateLocalLoan(loan.id,{status});
      setNotice(status === "paid" ? "Loan marked as paid." : status === "paused" ? "Loan paused." : "Loan resumed.", "update");
      await loadData();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to update loan status."); }
  }

  const accountById = useMemo(() => new Map(accounts.map(a => [a.id, a])), [accounts]);
  const rows = loans.map(loan => {
    const loanPayments = payments.filter(p => p.loan_id === loan.id);
    const currency=accountById.get(loan.account_id)?.currency??"PHP";
    const principalPaid = sumCurrencyAmounts(loanPayments.map(p=>Number(p.principal_paid)),currency);
    const interestPaid = sumCurrencyAmounts(loanPayments.map(p=>Number(p.interest_paid)),currency);
    const paid = sumCurrencyAmounts(loanPayments.map(p=>Number(p.amount)),currency);
    const snapshot = paymentSnapshot(loan, loanPayments);
    const remaining = snapshot.remainingPrincipal;
    const remainingInterest = loan.interest_type === "flat_rate" ? Math.max(0, roundLoanMoney(Number(loan.principal_amount) * Number(loan.monthly_interest_rate) / 100 * Number(loan.term_months)) - interestPaid) : snapshot.accruedInterest;
    return { loan, loanPayments, principalPaid, interestPaid, paid, remaining, remainingInterest, accruedInterest: snapshot.accruedInterest, flatInterestAccrued: snapshot.flatInterestAccrued, totalInterestPaid: snapshot.totalInterestPaid, lastPaymentDate: snapshot.lastPaymentDate, account: accountById.get(loan.account_id), progress: Math.min(100, principalPaid / Number(loan.principal_amount) * 100) };
  });
  const filtered = rows.filter(r => (accountFilter === "all" || r.loan.account_id === accountFilter) && (statusFilter === "all" || r.loan.status === statusFilter) && (!search || [r.loan.name, r.account?.name].join(" ").toLowerCase().includes(search.toLowerCase())));
  const activeRows = rows.filter(r => r.loan.status === "active");
  const sumByCurrency = new Map<string, { remaining: number; interest: number }>();
  rows.forEach(r => { const c = r.account?.currency ?? "PHP"; const v = sumByCurrency.get(c) ?? { remaining: 0, interest: 0 }; v.remaining=sumCurrencyAmounts([v.remaining,r.remaining,r.remainingInterest],c); v.interest=sumCurrencyAmounts([v.interest,r.interestPaid],c); sumByCurrency.set(c, v); });
  const balanceLabel = Array.from(sumByCurrency, ([c, v]) => money(v.remaining, c)).join(" · ") || "—";
  const interestLabel = Array.from(sumByCurrency, ([c, v]) => money(v.interest, c)).join(" · ") || "—";


  const currentPage=Math.min(page,Math.max(0,Math.ceil(filtered.length/pageSize)-1));
  const paginated=filtered.slice(currentPage*pageSize,(currentPage+1)*pageSize);
  return <div className="flex w-full min-w-0 max-w-full flex-col gap-mm-section @3xl:gap-mm-section-wide">
    <PageHeader title="Loans" description="Track borrowed money and repayments. New loans update account balances; older loans remain tracker-only until reconciled." actions={<Button onClick={openCreate} disabled={!accounts.some(a=>!a.is_archived)}><Plus className="size-4"/>Add loan</Button>}/>
    {error&&<Alert tone="error" onClose={()=>setError("")}>{error}</Alert>}<SuccessToast message={notice} type={noticeType} onClose={()=>setNotice("")}/>
    {!accounts.some(a=>!a.is_archived)&&!loading&&<Alert><div className="flex flex-wrap items-center justify-between gap-2">Add an active account before creating a loan.<Button variant="ghost" onClick={()=>router.push("/accounts")}>Go to accounts</Button></div></Alert>}
    <SummaryGrid><MetricCard title="Active loans" values={[activeRows.length]} layout="inline" icon={<Banknote className="size-5"/>}/><MetricCard title="Outstanding balance" values={balanceLabel.split(" · ")} layout="inline"/><MetricCard title="Total interest paid" values={interestLabel.split(" · ")} layout="inline"/></SummaryGrid>
    <SectionHeader title="Your loans" description={filtered.length+" "+(filtered.length===1?"loan":"loans")} actions={<>{!(accountFilter==="all"&&statusFilter==="all")&&<Button variant="ghost" iconOnly aria-label="Reset all filters" title="Reset all filters" onClick={()=>{setSearch("");setAccountFilter("all");setStatusFilter("all");setPage(0);}}><FilterX aria-hidden="true" className="size-4"/></Button>}<Button variant="ghost" busy={loading} iconOnly aria-label="Refresh loans" title="Refresh loans" onClick={()=>{invalidateWorkspaceQueries();void loadData();}}><RefreshCw className="size-4"/></Button></>}/>
    <FilterToolbar label="Filter loans" layout="search-two"><Input label="Search loans" value={search} onClear={()=>{setSearch("");setPage(0);}} placeholder="Search loans" onChange={e=>{setSearch(e.target.value);setPage(0);}}/><Select label="Account" value={accountFilter} onValueChange={selectedValue=>{setAccountFilter(selectedValue);setPage(0);}}><option value="all">All accounts</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</Select><Select label="Status" value={statusFilter} onValueChange={selectedValue=>{setStatusFilter(selectedValue);setPage(0);}}><option value="all">All statuses</option><option value="active">Active</option><option value="paused">Paused</option><option value="paid">Paid</option></Select></FilterToolbar>
    {loading?<Card><LoadingState/></Card>:filtered.length===0?<EmptyState title={loans.length?"No matching loans":"Keep your loan details together"} description={loans.length?"Try adjusting your search or filters.":"Add a loan, record repayments, and see your outstanding principal at a glance."} icon={<Banknote className="size-6"/>} action={!loans.length&&accounts.some(a=>!a.is_archived)?<Button onClick={openCreate}>Add your first loan</Button>:undefined}/>:<RecordGrid layout="loans">{paginated.map(({loan,loanPayments,principalPaid,interestPaid,paid,remaining,remainingInterest,account,progress})=>{const currency=account?.currency??"PHP",estimate=calculateMonthlyLoanEstimate(Number(loan.principal_amount),Number(loan.monthly_interest_rate),Number(loan.term_months),loan.interest_type??"reducing_balance"),expandedNow=expanded===loan.id;return <RecordCard key={loan.id} className={expandedNow?"@container col-span-full":"@container"} title={loan.name} description={<>{account?.name??"Unknown account"} · {loan.interest_type==="flat_rate"?"Flat Rate":"Reducing Balance"} · {Number(loan.monthly_interest_rate).toFixed(2)}% monthly · {loan.term_months} months<span className="mt-1 block text-xs">{loan.ledger_enabled?"Linked to account ledger":"Legacy tracker only"}</span></>} icon={<Banknote className="size-5"/>} status={<StatusBadge tone={loan.status==="paid"||loan.status==="active"?"success":"neutral"}><span className="capitalize">{loan.status}</span></StatusBadge>} actions={<ActionMenu label={"Actions for "+loan.name}><ActionMenuItem onClick={()=>{openEdit(loan);}}><Pencil className="size-4"/>Edit loan</ActionMenuItem>{loan.status==="paused"&&<ActionMenuItem onClick={()=>{void setStatus(loan,"active");}}>Resume loan</ActionMenuItem>}{loan.status==="active"&&<ActionMenuItem onClick={()=>{void setStatus(loan,"paused");}}>Pause loan</ActionMenuItem>}{loan.status!=="paid"&&remaining<=0&&remainingInterest<=0&&<ActionMenuItem onClick={()=>{void setStatus(loan,"paid");}}>Mark as paid</ActionMenuItem>}{loan.status==="paid"&&<ActionMenuItem onClick={()=>{void setStatus(loan,"active");}}>Reopen loan</ActionMenuItem>}<ActionMenuItem danger onClick={()=>{setDeleteTarget(loan);}}><Trash2 className="size-4"/>Delete loan</ActionMenuItem></ActionMenu>}><div className="min-w-0 border-t border-mm-border pt-3"><p className="m-0 text-xs text-mm-muted">Outstanding principal</p><p className="mm-financial-figure mt-1 mb-0 text-mm-figure font-semibold">{money(remaining,currency)}</p><p className="mt-1 mb-0 text-xs text-mm-muted">Total outstanding including interest: {money(remaining+remainingInterest,currency)}</p></div><div className="grid min-w-0 grid-cols-2 gap-3 @lg:grid-cols-3">{[["Original principal",Number(loan.principal_amount)],["Principal paid",principalPaid],["Estimated monthly payment",estimate]].map(([label,value])=><div key={label} className="min-w-0"><p className="m-0 text-xs text-mm-muted">{label}</p><p className="mt-1 mb-0 break-words text-sm font-bold tabular-nums">{money(Number(value),currency)}</p></div>)}</div><Progress label={loan.name+" principal repaid"} value={progress} tone={loan.status==="paid"?"success":"primary"}/><div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-mm-border pt-3"><span className="text-xs text-mm-muted">{progress.toFixed(0)}% principal repaid · {loan.due_date?"Due "+dateLabel(loan.due_date):"Started "+dateLabel(loan.start_date)}</span><div className="flex flex-wrap gap-2"><Button variant="ghost" aria-expanded={expandedNow} onClick={()=>setExpanded(expandedNow?null:loan.id)}>{expandedNow?"Hide details":"Details & payments ("+loanPayments.length+")"}</Button><Button onClick={()=>{setPaymentLoan(loan);setPaymentDialog(true);}} disabled={loan.status!=="active"||(remaining<=0&&remainingInterest<=0)}>Record payment</Button></div></div>
      {expandedNow&&<div className="flex w-full min-w-0 max-w-full flex-col gap-2 border-t border-solid border-mm-border pt-2"><div className="flex flex-wrap justify-between gap-2"><strong className="text-sm">Repayment history</strong><span className="text-xs text-mm-muted">Total paid {money(paid,currency)} · Interest {money(interestPaid,currency)}</span></div>{loanPayments.length===0?<p className="m-0 text-sm text-mm-muted">No payments recorded yet.</p>:<DataTable columns={[{id:"date",header:"Date"},{id:"payment",header:"Payment",align:"end"},{id:"principal",header:"Principal",align:"end"},{id:"interest",header:"Interest",align:"end"},{id:"actions",header:"Actions",align:"end"}]} className="max-h-[260px]">{loanPayments.map(p=><tr key={p.id}><td className="whitespace-nowrap">{dateLabel(p.payment_date)}</td><td className="text-right whitespace-nowrap tabular-nums">{money(Number(p.amount),currency)}</td><td className="text-right whitespace-nowrap tabular-nums">{money(Number(p.principal_paid),currency)}</td><td className="text-right whitespace-nowrap tabular-nums">{money(Number(p.interest_paid),currency)}</td><td className="text-right"><Button variant="danger" iconOnly aria-label="Delete payment" disabled={saving} onClick={()=>setPaymentDeleteTarget(p)}><Trash2 className="size-4"/></Button></td></tr>)}</DataTable>}</div>}
      {loan.notes&&<p className="m-0 break-words text-xs text-mm-muted">{loan.notes}</p>}
    </RecordCard>;})}</RecordGrid>}
    {!loading&&filtered.length>pageSize&&<Pagination label="loans pagination" count={filtered.length} page={currentPage} rowsPerPage={pageSize} options={[pageSize]} onPageChange={setPage}/>}
    {loanDialog&&<LoanDialog accounts={accounts.filter(a=>!a.is_archived||a.id===editing?.account_id)} initial={loanForm} saving={saving} error={error} onClose={()=>setLoanDialog(false)} onSave={saveLoan}/>}
    {paymentDialog && <PaymentDialog loan={paymentLoan} currency={accountById.get(paymentLoan?.account_id ?? "")?.currency ?? "PHP"} remainingPrincipal={paymentLoan ? paymentSnapshot(paymentLoan, payments.filter(p => p.loan_id === paymentLoan.id)).remainingPrincipal : 0} accruedInterest={paymentLoan ? paymentSnapshot(paymentLoan, payments.filter(p => p.loan_id === paymentLoan.id)).accruedInterest : 0} flatInterestAccrued={paymentLoan ? paymentSnapshot(paymentLoan, payments.filter(p => p.loan_id === paymentLoan.id)).flatInterestAccrued : 0} totalInterestPaid={paymentLoan ? paymentSnapshot(paymentLoan, payments.filter(p => p.loan_id === paymentLoan.id)).totalInterestPaid : 0} lastPaymentDate={paymentLoan ? paymentSnapshot(paymentLoan, payments.filter(p => p.loan_id === paymentLoan.id)).lastPaymentDate : today()} hasPayments={paymentLoan ? payments.some(p => p.loan_id === paymentLoan.id) : false} saving={saving} error={error} onClose={() => { setPaymentDialog(false); setPaymentLoan(null); }} onSave={recordPayment} />}
    {deleteTarget&&<Modal titleId="mm-loan-delete-title" busy={saving} onClose={()=>setDeleteTarget(null)} structured><div className={dialogContentClass}><DialogHeader id="mm-loan-delete-title" title={<>Delete this loan?</>}/><DialogBody className="flex flex-col gap-4"><p className="m-0 text-sm text-mm-muted">{deleteTarget.ledger_enabled?"This removes linked loan cash movements and repayment history, changing balances and reports.":"This legacy loan and its repayment history will be removed. Account transactions will not change."}</p>{error&&<Alert tone="error">{error}</Alert>}</DialogBody><DialogFooter><Button variant="secondary" disabled={saving} onClick={()=>setDeleteTarget(null)}>Cancel</Button><Button variant="danger" busy={saving} onClick={()=>void deleteLoan()}>Delete</Button></DialogFooter></div></Modal>}
    {paymentDeleteTarget&&<Modal titleId="mm-loan-payment-delete-title" busy={saving} onClose={()=>setPaymentDeleteTarget(null)} structured><div className={dialogContentClass}><DialogHeader id="mm-loan-payment-delete-title" title={<>Delete this payment?</>}/><DialogBody className="flex flex-col gap-4"><p className="m-0 text-sm text-mm-muted">The outstanding principal and loan status will be recalculated. Linked account entries for integrated loans will also be adjusted.</p>{error&&<Alert tone="error">{error}</Alert>}</DialogBody><DialogFooter><Button variant="secondary" disabled={saving} onClick={()=>setPaymentDeleteTarget(null)}>Cancel</Button><Button variant="danger" busy={saving} onClick={()=>void deletePayment()}>Delete payment</Button></DialogFooter></div></Modal>}
  </div>;
}
