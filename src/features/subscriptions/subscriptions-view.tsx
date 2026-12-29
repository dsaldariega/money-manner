"use client";
import {invalidateWorkspaceQueries} from "@/database/read-cache";
import {DialogHeader,DialogBody,DialogFooter,dialogContentClass} from "@/components/ui/dialog-parts";
import {FormDialog} from "@/components/patterns/form-dialog";
import {formatLedgerDate} from "@/lib/display-date";
import {formatCurrency} from "@/domain/currency";
import {SectionHeader} from "@/components/patterns/section-header";
import {FilterToolbar} from "@/components/patterns/filter-toolbar";
import {ResponsiveRecords} from "@/components/patterns/responsive-records";
import {MetricCard} from "@/components/ui/metric-card";
import {SummaryGrid} from "@/components/patterns/summary-grid";
import { useCallback,useEffect,useMemo,useState,useRef } from "react";
import { useRouter } from "next/navigation";
import { Plus,RefreshCw,Pencil,Trash2,CalendarClock,History } from "lucide-react";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Modal } from "@/components/ui/modal";
import { Alert } from "@/components/ui/alert";
import { LoadingState } from "@/components/ui/loading-state";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination, DEFAULT_PAGE_SIZE } from "@/components/ui/pagination";
import { DataTable } from "@/components/ui/data-table";
import { saveLocalSubscription, updateLocalSubscription, removeLocalSubscription, saveLocalSubscriptionPayment, removeLocalSubscriptionPayment } from "@/database";
import { listLocalAccounts, listLocalSubscriptions, listLocalSubscriptionPayments } from "@/database/view-queries";
import { SuccessToast } from "@/components/feedback/success-toast";

type Frequency = "weekly" | "monthly" | "quarterly" | "yearly";
type Account = { id: string; name: string; currency: string; is_archived: boolean };
type Subscription = {
  id: string; user_id: string; account_id: string; name: string; amount: number;
  billing_frequency: Frequency; next_billing_date: string; category: string | null;
  notes: string | null; is_active: boolean; created_at: string; updatedAt: string;
};
type Payment = {
  id: string; subscription_id: string; amount: number; billing_date: string;
  paid_date: string; notes: string | null;
};
type SubscriptionForm = {
  account_id: string; name: string; amount: string; billing_frequency: Frequency;
  next_billing_date: string; category: string; notes: string; is_active: boolean;
};
function todayLocal() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
const emptyForm = (): SubscriptionForm => ({
  account_id: "", name: "", amount: "", billing_frequency: "monthly",
  next_billing_date: todayLocal(),
  category: "Entertainment", notes: "", is_active: true,
});
const categories = ["Entertainment", "Music", "Video streaming", "Cloud storage", "Software", "Gaming", "Utilities", "Membership", "Other"];
const money=formatCurrency;
const dateLabel=formatLedgerDate;
function daysUntil(value: string) {
  const [y, m, d] = value.split("-").map(Number);
  const due = Date.UTC(y, m - 1, d);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((due - today) / 86400000);
}


function SubscriptionDialog({
  accounts, initial, saving, error, onClose, onSave,
}: {
  accounts: Account[]; initial: SubscriptionForm; saving: boolean; error?:string;
  onClose: () => void; onSave: (value: SubscriptionForm) => void;
}) {
  const [form, setForm] = useState(initial);
  const [formError, setFormError] = useState("");
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = Number(form.amount);
    if (!form.account_id) return setFormError("Choose an account for this subscription.");
    if (!form.name.trim()) return setFormError("Enter the service or subscription name.");
    if (!Number.isFinite(amount) || amount <= 0) return setFormError("Enter an amount greater than zero.");
    if (!form.next_billing_date) return setFormError("Choose the next billing date.");
    onSave({ ...form, name: form.name.trim(), amount: String(amount), category: form.category.trim() });
  }

  return <FormDialog title={<>{initial.name?"Edit subscription":"Add a subscription"}</>} description={<>Keep recurring services, billing dates, and the account you use to pay them in one place.</>} busy={saving} size="wide" onClose={onClose} onSubmit={submit} actions={<><Button variant="secondary" disabled={saving} onClick={onClose}>Cancel</Button><Button type="submit" busy={saving}>Save subscription</Button></>}>
    <div className="grid min-w-0 gap-4 @lg:grid-cols-2"><Input label="Service name" placeholder="e.g. Netflix, Spotify, iCloud+" required maxLength={100} value={form.name} onChange={e=>setForm(v=>({...v,name:e.target.value}))}/>
    <Select label="Linked account" required value={form.account_id} onValueChange={selectedValue=>setForm(v=>({...v,account_id:selectedValue}))}><option value="">Choose account</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name} · {a.currency}{a.is_archived?" (Archived)":""}</option>)}</Select></div>
    <div className="grid gap-4 @lg:grid-cols-2"><Input label="Billing amount" type="number" min="0.01" step="any" required value={form.amount} onChange={e=>setForm(v=>({...v,amount:e.target.value}))}/><Select label="Billing frequency" value={form.billing_frequency} onValueChange={selectedValue=>setForm(v=>({...v,billing_frequency:selectedValue as Frequency}))}><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option></Select></div>
    <div className="grid gap-4 @lg:grid-cols-2"><Input label="Next billing date" type="date" required value={form.next_billing_date} onValueChange={selectedValue=>setForm(v=>({...v,next_billing_date:selectedValue}))}/><Select label="Category" value={form.category} onValueChange={selectedValue=>setForm(v=>({...v,category:selectedValue}))}>{!categories.includes(form.category)&&<option value={form.category}>{form.category}</option>}{categories.map(c=><option key={c} value={c}>{c}</option>)}</Select></div>
    <Textarea label="Notes (optional)" rows={2} maxLength={500} value={form.notes} onChange={e=>setForm(v=>({...v,notes:e.target.value}))}/><Select label="Status" value={form.is_active?"active":"inactive"} onValueChange={selectedValue=>setForm(v=>({...v,is_active:selectedValue==="active"}))}><option value="active">Active</option><option value="inactive">Inactive</option></Select>
    {(error||formError)&&<Alert tone="error">{error||formError}</Alert>}<Alert>Recording a payment creates an expense transaction against the linked account and advances the next billing date.</Alert>
  </FormDialog>;
}
export function SubscriptionsView() {
  const router = useRouter();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Subscription | null>(null);
  const [form, setForm] = useState<SubscriptionForm>(emptyForm());
  const [deleteTarget, setDeleteTarget] = useState<Subscription | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<Subscription | null>(null);
  const [historyTarget, setHistoryTarget] = useState<Subscription | null>(null);
  const [paymentDate, setPaymentDate] = useState(todayLocal());
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [search, setSearch] = useState("");
  const [accountFilter, setAccountFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(DEFAULT_PAGE_SIZE);
  const [historyPage, setHistoryPage] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadController = useRef<AbortController | null>(null);

  const loadData = useCallback(async () => {
    loadController.current?.abort();
    const controller = new AbortController();
    loadController.current = controller;
    const { signal } = controller;
    try {
      if (signal.aborted) return;
      const [localAccounts, localSubscriptions, localPayments] = await Promise.all([listLocalAccounts(), listLocalSubscriptions(), listLocalSubscriptionPayments()]);
      if (signal.aborted) return;
      setError("");
      setAccounts(localAccounts.map(a => ({id:a.id,name:a.name,currency:a.currency,is_archived:a.is_archived})));
      setSubscriptions(localSubscriptions.map(s => ({...s,created_at:s.createdAt})) as Subscription[]);
      setPayments(localPayments.map(p => ({...p,created_at:p.createdAt})) as Payment[]);
    } catch (cause) {
      if (!signal.aborted) setError(cause instanceof Error ? cause.message : "Unable to load subscriptions.");
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void loadData(); });
    let timer:number|undefined;
    const refresh=()=>{window.clearTimeout(timer);timer=window.setTimeout(()=>{if(active)void loadData();},80);};
    window.addEventListener("budgetnest:data-changed",refresh);
    return () => { active = false; window.clearTimeout(timer);window.removeEventListener("budgetnest:data-changed",refresh);loadController.current?.abort(); };
  }, [loadData]);

  const accountById = useMemo(() => new Map(accounts.map(a => [a.id, a])), [accounts]);
  function openCreate() {
    setEditing(null);
    setForm({ ...emptyForm(), account_id: accounts.find(a => !a.is_archived)?.id ?? "" });
    setDialogOpen(true);
  }
  function openEdit(subscription: Subscription) {
    setEditing(subscription);
    setForm({
      account_id: subscription.account_id, name: subscription.name,
      amount: String(subscription.amount), billing_frequency: subscription.billing_frequency,
      next_billing_date: subscription.next_billing_date, category: subscription.category ?? "Other",
      notes: subscription.notes ?? "", is_active: subscription.is_active,
    });
    setDialogOpen(true);
  }
  async function saveSubscription(value: SubscriptionForm) {
    const account = accounts.find(a => a.id === value.account_id);
    if (!account || (account.is_archived && (!editing || editing.account_id !== account.id))) {
      setError("Choose an active account."); return;
    }
    setSaving(true); setError(""); setNotice("");
    const payload = {
      account_id: value.account_id, name: value.name,
      amount: Number(value.amount), billing_frequency: value.billing_frequency,
      next_billing_date: value.next_billing_date, category: value.category || null,
      notes: value.notes.trim() || null, is_active: value.is_active,
    };
    try {
      if (editing) {
        await updateLocalSubscription(editing.id,payload);
      } else {
        await saveLocalSubscription({...payload,user_id:"local"});
      }
      setDialogOpen(false);
      setNotice(editing ? "Subscription updated." : "Subscription added.");
      await loadData();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save subscription.");
    } finally {
      setSaving(false);
    }
  }
  async function deleteSubscription() {
    if (!deleteTarget) return;
    setSaving(true); setError("");
    try {
      await removeLocalSubscription(deleteTarget.id);
      setDeleteTarget(null);
      setNotice("Subscription and its payment history deleted.");
      await loadData();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to delete subscription.");
    } finally {
      setSaving(false);
    }
  }
  async function setActive(subscription: Subscription, is_active: boolean) {
    setError("");
    try {
      await updateLocalSubscription(subscription.id,{is_active});
      setNotice(is_active ? "Subscription resumed." : "Subscription paused.");
      await loadData();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update subscription status.");
    }
  }
  function openPayment(subscription: Subscription) {
    setPaymentTarget(subscription); setPaymentDate(todayLocal());
    setPaymentAmount(String(subscription.amount)); setPaymentNotes("");
  }
  async function recordPayment() {
    if (!paymentTarget) return;
    const amount = Number(paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0 || !paymentDate) {
      setError("Enter a valid payment amount and date."); return;
    }
    setSaving(true); setError("");
    try {
      await saveLocalSubscriptionPayment(paymentTarget.id,{user_id:"local",amount,paid_date:paymentDate,notes:paymentNotes.trim()||null,expectedBillingDate:paymentTarget.next_billing_date,expectedUpdatedAt:paymentTarget.updatedAt});
      setPaymentTarget(null);
      setNotice("Payment recorded as an expense. Next billing date updated.");
      await loadData();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to record subscription payment.");
      await loadData();
    } finally {
      setSaving(false);
    }
  }
  async function deletePayment(payment: Payment) {
    if (!historyTarget) return;
    setSaving(true); setError("");
    try {
      await removeLocalSubscriptionPayment(historyTarget.id,payment.id);
      setNotice("Payment and linked expense removed. The next billing date was restored when it was the immediately preceding billing cycle.");
      await loadData();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to delete payment history.");
    } finally {
      setSaving(false);
    }
  }

  const filtered = subscriptions.filter(subscription =>
    (accountFilter === "all" || subscription.account_id === accountFilter) &&
    (statusFilter === "all" || (statusFilter === "active" ? subscription.is_active : !subscription.is_active)) &&
    (!search || [subscription.name, subscription.category, accountById.get(subscription.account_id)?.name].join(" ").toLowerCase().includes(search.toLowerCase()))
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const currentPage = Math.min(page, pageCount - 1);
  const paginatedFiltered = filtered.slice(currentPage * rowsPerPage, (currentPage + 1) * rowsPerPage);
  const active = subscriptions.filter(s => s.is_active);
  const dueSoon = active.filter(s => { const days = daysUntil(s.next_billing_date); return days >= 0 && days <= 7; });
  const overdue = active.filter(s => daysUntil(s.next_billing_date) < 0);
  const monthlyByCurrency = new Map<string, number>();
  active.forEach(s => {
    const currency = accountById.get(s.account_id)?.currency ?? "PHP";
    const monthly = s.amount * (s.billing_frequency === "weekly" ? 52 / 12 : s.billing_frequency === "monthly" ? 1 : s.billing_frequency === "quarterly" ? 1 / 3 : 1 / 12);
    monthlyByCurrency.set(currency, (monthlyByCurrency.get(currency) ?? 0) + monthly);
  });
  const monthlyEstimate = Array.from(monthlyByCurrency, ([currency, amount]) => money(amount, currency)).join(" · ") || "—";
  const history = historyTarget ? payments.filter(p => p.subscription_id === historyTarget.id) : [];
  const currentHistoryPage = Math.min(historyPage, Math.max(0, Math.ceil(history.length / 10) - 1));
  const paginatedHistory = history.slice(currentHistoryPage * 10, (currentHistoryPage + 1) * 10);


  const subscriptionActions=(subscription:Subscription)=><div className="flex flex-wrap gap-1"><Button variant="ghost" iconOnly aria-label={"Edit "+subscription.name} title="Edit subscription" onClick={()=>openEdit(subscription)}><Pencil className="size-4"/></Button>{subscription.is_active&&<Button variant="secondary" aria-label={"Record payment for "+subscription.name} title="Record payment" onClick={()=>openPayment(subscription)}><CalendarClock className="size-4"/>Record payment</Button>}<Button variant="ghost" iconOnly aria-label={"Payment history for "+subscription.name} title="Payment history" onClick={()=>{setHistoryTarget(subscription);setHistoryPage(0);}}><History className="size-4"/></Button><Button variant="ghost" onClick={()=>void setActive(subscription,!subscription.is_active)}>{subscription.is_active?"Pause":"Resume"}</Button><Button variant="danger" iconOnly aria-label={"Delete "+subscription.name} title="Delete subscription" onClick={()=>setDeleteTarget(subscription)}><Trash2 className="size-4"/></Button></div>;
  const subscriptionStatus=(subscription:Subscription,days:number)=><StatusBadge tone={!subscription.is_active?"neutral":days<0?"danger":days<=7?"warning":"success"}>{!subscription.is_active?"Inactive":days<0?"Overdue":days<=7?"Due soon":"Active"}</StatusBadge>;
  return <div className="flex min-w-0 flex-col gap-6 @3xl:gap-8">
    <PageHeader title="Subscriptions" description="Stay ahead of recurring charges and keep track of what you pay." actions={<Button onClick={openCreate} disabled={!accounts.some(a=>!a.is_archived)}><Plus className="size-4"/>Add subscription</Button>}/>
    {error&&<Alert tone="error" onClose={()=>setError("")}>{error}</Alert>}<SuccessToast message={notice} onClose={()=>setNotice("")}/>
    {!accounts.some(a=>!a.is_archived)&&!loading&&<Alert><div className="flex flex-wrap items-center justify-between gap-2">Add an active account before creating a subscription.<Button variant="ghost" onClick={()=>router.push("/accounts")}>Go to accounts</Button></div></Alert>}
    <SummaryGrid><MetricCard title="Active subscriptions" values={[active.length]} layout="inline" icon={<CalendarClock className="size-5"/>}/><MetricCard title="Estimated monthly cost" values={[monthlyEstimate]} layout="inline"/><MetricCard title="Due in 7 days · Overdue" values={[dueSoon.length+" · "+overdue.length]} layout="inline"/></SummaryGrid>
    <SectionHeader title="Your subscriptions" description={filtered.length+" "+(filtered.length===1?"subscription":"subscriptions")}/>
    <FilterToolbar label="Filter subscriptions" fieldsClassName="@3xl:grid-cols-[minmax(0,1fr)_minmax(0,160px)_minmax(0,150px)]" actions={<Button variant="ghost" busy={loading} onClick={()=>{invalidateWorkspaceQueries();void loadData();}} aria-label="Refresh subscriptions"><RefreshCw className="size-4"/></Button>}><Input label="Search subscriptions" value={search} placeholder="Search subscriptions" onChange={e=>{setSearch(e.target.value);setPage(0);}}/><Select label="Account" value={accountFilter} onValueChange={selectedValue=>{setAccountFilter(selectedValue);setPage(0);}}><option value="all">All accounts</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</Select><Select label="Status" value={statusFilter} onValueChange={selectedValue=>{setStatusFilter(selectedValue);setPage(0);}}><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></Select></FilterToolbar>
    {loading?<Card><LoadingState/></Card>:filtered.length===0?<EmptyState title={subscriptions.length?"No matching subscriptions":"Keep your recurring bills in view"} description={subscriptions.length?"Try adjusting your search or filters.":"Add services like streaming, music, cloud storage, or memberships to see upcoming billing dates and estimated monthly costs."} icon={<CalendarClock className="size-6"/>} action={!subscriptions.length&&accounts.some(a=>!a.is_archived)?<Button onClick={openCreate}>Add your first subscription</Button>:undefined}/>:<>
      <ResponsiveRecords breakpoint="wide" mobile={<div className="grid min-w-0 gap-3">{paginatedFiltered.map(subscription=>{const account=accountById.get(subscription.account_id),days=daysUntil(subscription.next_billing_date);return <Card key={subscription.id} className="flex flex-col gap-4"><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h3 className="break-words text-lg font-semibold tracking-tight">{subscription.name}</h3><p className="mt-1 text-xs text-mm-muted">{subscription.category||"Uncategorized"} · {subscription.billing_frequency}</p></div>{subscriptionStatus(subscription,days)}</div><div className="rounded-mm-control bg-mm-hover p-3"><p className="m-0 text-xs text-mm-muted">Per billing cycle</p><p className="mm-financial-figure mt-1 mb-0 text-mm-figure font-semibold">{money(Number(subscription.amount),account?.currency??"PHP")}</p></div><div className="grid grid-cols-2 gap-3 text-sm"><div><p className="text-xs text-mm-muted">Account</p><p className="break-words font-medium">{account?.name??"Unknown account"}</p></div><div><p className="text-xs text-mm-muted">Next billing</p><p className="font-medium">{dateLabel(subscription.next_billing_date)}</p>{subscription.is_active&&days<=7&&<p className={days<0?"text-xs font-medium text-mm-expense-text":"text-xs font-medium text-mm-warning-text"}>{days<0?Math.abs(days)+" days overdue":days===0?"Due today":"In "+days+" days"}</p>}</div></div><div className="border-t border-mm-border pt-3">{subscriptionActions(subscription)}</div></Card>;})}</div>} desktop={<DataTable label="Subscriptions" columns={[{id:"service",header:"Service"},{id:"account",header:"Account"},{id:"amount",header:"Amount",align:"end"},{id:"billing",header:"Next billing"},{id:"status",header:"Status"},{id:"actions",header:"Actions"}]} className="max-h-[560px]">{paginatedFiltered.map(subscription=>{const account=accountById.get(subscription.account_id),days=daysUntil(subscription.next_billing_date);return <tr key={subscription.id}><td><strong>{subscription.name}</strong><p className="mt-1 mb-0 text-xs text-mm-muted">{subscription.category||"Uncategorized"} · {subscription.billing_frequency}</p></td><td>{account?.name??"Unknown account"}</td><td className="text-right whitespace-nowrap tabular-nums">{money(Number(subscription.amount),account?.currency??"PHP")}</td><td className="whitespace-nowrap">{dateLabel(subscription.next_billing_date)}{subscription.is_active&&days<=7&&<p data-overdue={days<0} className="mt-1 mb-0 text-xs font-medium text-mm-warning-text data-[overdue=true]:text-mm-danger-text">{days<0?Math.abs(days)+" days overdue":days===0?"Due today":"In "+days+" days"}</p>}</td><td>{subscriptionStatus(subscription,days)}</td><td>{subscriptionActions(subscription)}</td></tr>;})}</DataTable>} footer={<Pagination count={filtered.length} page={currentPage} rowsPerPage={rowsPerPage} onPageChange={setPage} onRowsPerPageChange={n=>{setRowsPerPage(n);setPage(0);}}/>}/>
    </>}
    {dialogOpen&&<SubscriptionDialog accounts={accounts} initial={form} saving={saving} error={error} onClose={()=>setDialogOpen(false)} onSave={saveSubscription}/>}
    {paymentTarget&&<FormDialog title={<>Record subscription payment</>} description={<>{paymentTarget.name} · Billing date {dateLabel(paymentTarget.next_billing_date)}</>} busy={saving} size="standard" onClose={()=>setPaymentTarget(null)} onSubmit={e=>{e.preventDefault();void recordPayment();}} actions={<><Button variant="secondary" disabled={saving} onClick={()=>setPaymentTarget(null)}>Cancel</Button><Button type="submit" busy={saving}>Record payment</Button></>}>
    <Input label="Amount paid" type="number" min="0.01" step="any" required value={paymentAmount} onChange={e=>setPaymentAmount(e.target.value)}/><Input label="Payment date" type="date" required value={paymentDate} onValueChange={selectedValue=>setPaymentDate(selectedValue)}/><Textarea label="Notes (optional)" rows={2} value={paymentNotes} onChange={e=>setPaymentNotes(e.target.value)}/><Alert>This records the payment against the current billing cycle and moves the next billing date forward by one cycle.</Alert>{error&&<Alert tone="error">{error}</Alert>}
  </FormDialog>}
    {historyTarget&&<Modal titleId="mm-sub-history-title" wide busy={saving} onClose={()=>setHistoryTarget(null)} structured><div className={dialogContentClass}><DialogHeader id="mm-sub-history-title" title={<>Payment history · {historyTarget.name}</>}/><DialogBody className="flex flex-col gap-4">{error&&<Alert tone="error">{error}</Alert>}{history.length===0?<Alert>No payments have been recorded for this subscription yet.</Alert>:<><DataTable headers={["Billing date","Paid date","Amount","Notes","Actions"]} className="max-h-[360px]">{paginatedHistory.map(payment=><tr key={payment.id}><td className="whitespace-nowrap">{dateLabel(payment.billing_date)}</td><td className="whitespace-nowrap">{dateLabel(payment.paid_date)}</td><td className="whitespace-nowrap">{money(Number(payment.amount),accountById.get(historyTarget.account_id)?.currency??"PHP")}</td><td>{payment.notes||"—"}</td><td><Button variant="danger" disabled={saving} aria-label="Delete history entry" onClick={()=>void deletePayment(payment)}><Trash2 className="size-4"/></Button></td></tr>)}</DataTable><Pagination count={history.length} page={currentHistoryPage} rowsPerPage={10} onPageChange={setHistoryPage}/></>}</DialogBody><DialogFooter><Button disabled={saving} onClick={()=>setHistoryTarget(null)}>Close</Button></DialogFooter></div></Modal>}
    {deleteTarget&&<Modal titleId="mm-sub-delete-title" busy={saving} onClose={()=>setDeleteTarget(null)} structured><div className={dialogContentClass}><DialogHeader id="mm-sub-delete-title" title={<>Delete subscription?</>}/><DialogBody className="flex flex-col gap-4"><p className="m-0 text-sm text-mm-muted">Pause this subscription to retain its payment history. Deleting {deleteTarget.name} also removes its history and linked expense entries, changing account balances and reports. This cannot be undone.</p>{error&&<Alert tone="error">{error}</Alert>}</DialogBody><DialogFooter><Button variant="secondary" disabled={saving} onClick={()=>setDeleteTarget(null)}>Cancel</Button><Button variant="danger" busy={saving} onClick={()=>void deleteSubscription()}>Delete</Button></DialogFooter></div></Modal>}
  </div>;
}
