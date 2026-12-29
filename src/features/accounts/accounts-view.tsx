"use client";
import {DialogHeader,DialogBody,DialogFooter,dialogContentClass} from "@/components/ui/dialog-parts";
import {FormDialog,FormCancelButton} from "@/components/patterns/form-dialog";
import {FinancialAmount} from "@/components/patterns/financial-amount";
import {StatusBadge} from "@/components/ui/status-badge";
import {Pagination} from "@/components/ui/pagination";
import {FilterToolbar} from "@/components/patterns/filter-toolbar";
import {RecordCard} from "@/components/patterns/record-card";
import {MetricCard} from "@/components/ui/metric-card";
import {SummaryGrid} from "@/components/patterns/summary-grid";
import { useCallback,useEffect,useState,useRef,useMemo } from "react";
import { Wallet, Landmark, Banknote, CreditCard, PiggyBank, Plus, Archive, Trash2, Pencil, RefreshCw, FilterX } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import { Alert } from "@/components/ui/alert";
import { ActionMenu, ActionMenuItem } from "@/components/ui/action-menu";
import { LoadingState } from "@/components/ui/loading-state";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { cx } from "@/components/ui/classes";
import { accountBalance } from "@/domain/ledger";
import {sumCurrencyAmounts,formatCurrency} from "@/domain/currency";
import { saveLocalAccount, updateLocalAccount, getLocalDatabase } from "@/database";
import {invalidateWorkspaceQueries} from "@/database/read-cache";
import { listLocalAccounts, listLocalTransactions } from "@/database/view-queries";
import { deleteLocalAccount, getLocalAccountDeleteImpact, type LocalAccountDeleteImpact } from "@/database/account-repository";
import { SuccessToast, useToastNotice } from "@/components/feedback/success-toast";

type AccountType =
  | "cash"
  | "bank"
  | "e_wallet"
  | "credit"
  | "investment"
  | "other";

type Account = {
  id: string;
  name: string;
  account_type: AccountType;
  currency: string;
  opening_balance: number;
  is_archived: boolean;
  created_at: string;
};

type AccountForm = {
  name: string;
  account_type: AccountType;
  opening_balance: string;
};

type BalanceTransaction = {
  account_id: string;
  transaction_type: "income" | "expense" | "transfer";
  amount: number;
  transfer_direction: "in" | "out" | null;
  transaction_date:string;
};

const accountTypes: { value: AccountType; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "bank", label: "Bank account" },
  { value: "e_wallet", label: "E-wallet" },
  { value: "credit", label: "Credit account" },
  { value: "investment", label: "Investment" },
  { value: "other", label: "Other" },
];

const emptyForm: AccountForm = {
  name: "",
  account_type: "bank",
  opening_balance: "0",
};

const typeIcon: Record<AccountType, typeof Wallet> = {
  cash: Wallet,
  bank: Landmark,
  e_wallet: Banknote,
  credit: CreditCard,
  investment: PiggyBank,
  other: Wallet,
};

const formatMoney=formatCurrency;


function AccountDialog({
  initialValue,
  saving,
  error,
  onClose,
  onSave,
}: {
  initialValue: AccountForm;
  saving: boolean;
  error?:string;
  onClose: () => void;
  onSave: (value: AccountForm) => void;
}) {
  const [form, setForm] = useState(initialValue);
  const [formError, setFormError] = useState("");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = form.name.trim();
    const balance = Number(form.opening_balance);

    if (!name) return setFormError("Enter an account name.");
    if (!Number.isFinite(balance))
      return setFormError("Enter a valid starting balance.");

    setFormError("");
    onSave({ ...form, name, opening_balance: String(balance) });
  }


  return <FormDialog title={<>{initialValue.name?"Edit account":"Add an account"}</>} description={<>Add a place where you keep or manage your money.</>} busy={saving} size="standard" onClose={onClose} onSubmit={submit} actions={<><FormCancelButton disabled={saving}/><Button type="submit" busy={saving}>Save account</Button></>}>
    <Input label="Account name" placeholder="e.g. Main Savings, GCash, Wallet" value={form.name} onChange={event=>setForm(current=>({...current,name:event.target.value}))} required autoFocus maxLength={80} disabled={saving}/>
      <Select label="Account type" value={form.account_type} onValueChange={selectedValue=>setForm(current=>({...current,account_type:selectedValue as AccountType}))} disabled={saving}>{accountTypes.map(type=><option key={type.value} value={type.value}>{type.label}</option>)}</Select>
      <Input label="Starting balance" type="number" step="any" value={form.opening_balance} onChange={event=>setForm(current=>({...current,opening_balance:event.target.value}))} disabled={saving}/>
      {(error||formError)&&<Alert tone="error">{error||formError}</Alert>}
  </FormDialog>;
}
export function AccountsView() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<BalanceTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [formSeed, setFormSeed] = useState<AccountForm>(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState<Account | null>(null);
  const [deleteImpact, setDeleteImpact] = useState<LocalAccountDeleteImpact | null>(null);
  const [deleteImpactLoading, setDeleteImpactLoading] = useState(false);
  const [statusFilter,setStatusFilter]=useState<"active"|"archived"|"all">("active");
  const [search,setSearch]=useState("");
  const [page,setPage]=useState(0);
  const pageSize=12;
  const [error, setError] = useState("");
  const [notice, setNotice, noticeType] = useToastNotice();

  const loadController = useRef<AbortController | null>(null);

  const loadAccounts = useCallback(async () => {
    loadController.current?.abort();
    const controller = new AbortController();
    loadController.current = controller;
    const { signal } = controller;
    try {
      if (signal.aborted) return;
      const [localAccounts, localTransactions] = await Promise.all([listLocalAccounts(), listLocalTransactions()]);
      if (signal.aborted) return;
      setError("");
      setAccounts(localAccounts.map((a) => ({ ...a, created_at: a.createdAt })) as Account[]);
      setTransactions(localTransactions.map((t) => ({ account_id: t.account_id, transaction_type: t.transaction_type, amount: t.amount, transfer_direction: t.transfer_direction, transaction_date:t.transaction_date })) as BalanceTransaction[]);
    } catch (loadError) {
      if (!signal.aborted) setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load accounts.",
      );
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void loadAccounts(); });
    let timer:number|undefined;
    const refresh=()=>{window.clearTimeout(timer);timer=window.setTimeout(()=>{if(active)void loadAccounts();},80);};
    window.addEventListener("budgetnest:data-changed",refresh);
    return () => { active = false; window.clearTimeout(timer);window.removeEventListener("budgetnest:data-changed",refresh);loadController.current?.abort(); };
  }, [loadAccounts]);

  useEffect(() => {
    if (!deleteTarget) return;
    let active = true;
    void getLocalAccountDeleteImpact(deleteTarget.id)
      .then((impact) => { if (active) setDeleteImpact(impact); })
      .catch(() => { if (active) setDeleteImpact(null); })
      .finally(() => { if (active) setDeleteImpactLoading(false); });
    return () => { active = false; };
  }, [deleteTarget]);

  function openCreate() {
    setError("");
    setEditingAccount(null);
    setFormSeed(emptyForm);
    setDialogOpen(true);
  }

  function openEdit(account: Account) {
    setError("");
    setEditingAccount(account);
    setFormSeed({
      name: account.name,
      account_type: account.account_type,
      opening_balance: String(account.opening_balance),
    });
    setDialogOpen(true);
  }

  async function saveAccount(value: AccountForm) {
    setSaving(true);
    setError("");
    setNotice("");

    const payload = {
      name: value.name,
      account_type: value.account_type,
      opening_balance: Number(value.opening_balance),
    };

    try {
      if (editingAccount) {
        await updateLocalAccount(editingAccount.id, payload);
      } else {
        const settings = await getLocalDatabase().settings.get("defaultCurrency");
        await saveLocalAccount({ ...payload, currency: String(settings?.value ?? "PHP"), is_archived: false });
      }

      setDialogOpen(false);
      setNotice(editingAccount ? "Account updated." : "Account added.", editingAccount ? "update" : "success");
      await loadAccounts();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to save account.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleArchive(account: Account) {
    try {
      await updateLocalAccount(account.id, { is_archived: !account.is_archived });
      setNotice(
        account.is_archived ? "Account restored." : "Account archived.",
        "update",
      );
      await loadAccounts();
    } catch (archiveError) {
      setError(
        archiveError instanceof Error
          ? archiveError.message
          : "Unable to update account status.",
      );
    }
  }

  async function deleteAccount() {
    if (!deleteTarget) return;
    setSaving(true);
    setError("");
    try {
      await deleteLocalAccount(deleteTarget.id);
      setDeleteTarget(null);
      setNotice("Account deleted.", "delete");
      await loadAccounts();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Unable to delete account.",
      );
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  }

  const scopedAccounts=accounts.filter(account=>statusFilter==="all"||(statusFilter==="archived"?account.is_archived:!account.is_archived));
  const query=search.trim().toLowerCase();
  const visibleAccounts=scopedAccounts.filter(account=>!query||[account.name,account.currency,accountTypes.find(type=>type.value===account.account_type)?.label].join(" ").toLowerCase().includes(query));
  const currentPage=Math.min(page,Math.max(0,Math.ceil(visibleAccounts.length/pageSize)-1));
  const paginatedAccounts=visibleAccounts.slice(currentPage*pageSize,(currentPage+1)*pageSize);
  const activeAccounts = accounts.filter((account) => !account.is_archived);
  const rowsByAccount=useMemo(()=>{const map=new Map<string,BalanceTransaction[]>();for(const row of transactions){const rows=map.get(row.account_id);if(rows)rows.push(row);else map.set(row.account_id,[row]);}return map;},[transactions]);
  const currentBalance=(account:Account)=>accountBalance(account,rowsByAccount.get(account.id)??[]);
  const currencies=Array.from(new Set(activeAccounts.map(a=>a.currency)));
  const summaryBalances=currencies.map(currency=>formatMoney(sumCurrencyAmounts(activeAccounts.filter(a=>a.currency===currency).map(currentBalance),currency),currency)+(currencies.length>1?" · "+currency:""));
  const archivedCount=accounts.length-activeAccounts.length;


  return <div className="flex w-full min-w-0 max-w-full flex-col gap-mm-section @3xl:gap-mm-section-wide">
    <PageHeader title="Accounts" description="Keep your cash, bank accounts, and e-wallets organized in one place." actions={<Button onClick={openCreate}><Plus className="size-4"/>Add account</Button>}/>
    {error&&!dialogOpen&&!deleteTarget&&<Alert tone="error" onClose={()=>setError("")}>{error}</Alert>}
    <SuccessToast message={notice} type={noticeType} onClose={()=>setNotice("")}/>
    <SummaryGrid><MetricCard title="Current balance of active accounts" values={summaryBalances.length?summaryBalances:[formatMoney(0,"PHP")]} detail={currencies.length>1?"Separate totals by currency · excludes archived accounts":"Excludes archived accounts"} layout="inline" icon={<Wallet className="size-5"/>}/><MetricCard title="Active accounts" values={[activeAccounts.length]} layout="inline"/><MetricCard title="Archived accounts" values={[archivedCount]} detail="History retained" layout="inline"/></SummaryGrid>
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="m-0 text-xl font-semibold tracking-tight">Your accounts</h2><p className="mt-1 mb-0 text-sm text-mm-muted">{visibleAccounts.length} {visibleAccounts.length===1?"account":"accounts"} in this view</p></div><div className="flex min-w-0 flex-wrap items-center gap-1">{!(statusFilter==="active")&&<Button variant="ghost" iconOnly aria-label="Reset all filters" title="Reset all filters" onClick={()=>{setSearch("");setStatusFilter("active");setPage(0);}}><FilterX aria-hidden="true" className="size-4"/></Button>}<Button variant="ghost" busy={loading} iconOnly aria-label="Refresh accounts" title="Refresh accounts" onClick={()=>{invalidateWorkspaceQueries();void loadAccounts();}}><RefreshCw className="size-4"/></Button></div></div>
      <FilterToolbar label="Filter accounts" fieldsClassName="@lg:grid-cols-[minmax(0,1fr)_minmax(0,180px)]">
        <Input label="Search accounts" placeholder="Search name, type or currency" value={search} onClear={()=>{setSearch("");setPage(0);}} onChange={event=>{setSearch(event.target.value);setPage(0);}}/>
        <Select label="Status" value={statusFilter} onValueChange={value=>{setStatusFilter(value as typeof statusFilter);setPage(0);}}><option value="active">Active ({activeAccounts.length})</option><option value="archived">Archived ({archivedCount})</option><option value="all">All ({accounts.length})</option></Select>
      </FilterToolbar>
      {statusFilter!=="active"&&<p className="m-0 text-xs text-mm-muted">Archived accounts retain their financial history and are excluded from the active balance summary. Restore an account from its actions menu.</p>}
    </div>
    {loading?<Card><LoadingState/></Card>:visibleAccounts.length===0?<EmptyState title={query?"No matching accounts":statusFilter==="archived"?"No archived accounts":accounts.length?"No active accounts":"Start with your first account"} description={query?"Try another search or change the status filter.":statusFilter==="archived"?"Accounts you archive will appear here.":accounts.length?"Restore an archived account or add a new one.":"Add the places where you keep your money. You can connect transactions, budgets, and goals to an account later."} icon={<Wallet className="size-6"/>} action={query?<Button variant="secondary" onClick={()=>{setSearch("");setPage(0);}}>Clear search</Button>:statusFilter!=="archived"?<Button onClick={openCreate}><Plus className="size-4"/>Add an account</Button>:undefined}/>:<div className="grid w-full min-w-0 max-w-full gap-mm-grid @lg:grid-cols-2 @5xl:grid-cols-3">{paginatedAccounts.map(account=>{const Icon=typeIcon[account.account_type]??Wallet;return <RecordCard key={account.id} title={account.name} description={accountTypes.find(type=>type.value===account.account_type)?.label??"Account"} status={account.is_archived?<StatusBadge>Archived</StatusBadge>:undefined} icon={<Icon className="size-6"/>} className={cx("group transition-colors hover:border-mm-primary/40",account.is_archived&&"border-dashed")} actions={<ActionMenu label={"Actions for "+account.name}><ActionMenuItem onClick={()=>{openEdit(account);}}><Pencil className="size-4"/>Edit account</ActionMenuItem><ActionMenuItem onClick={()=>{void toggleArchive(account);}}><Archive className="size-4"/>{account.is_archived?"Restore account":"Archive account"}</ActionMenuItem><ActionMenuItem danger onClick={()=>{setDeleteImpact(null);setDeleteImpactLoading(true);setDeleteTarget(account);}}><Trash2 className="size-4"/>Delete account</ActionMenuItem></ActionMenu>} footer={<><span className="text-xs font-medium text-mm-muted">{account.currency}</span><span className="text-xs text-mm-muted">{account.is_archived?"Archived · history retained":"Active"}</span></>}><div className="min-w-0 rounded-mm-control bg-mm-hover p-3"><p className="m-0 text-xs text-mm-muted">Current balance</p><p className="mt-1 mb-0 text-mm-figure font-bold tracking-tight"><FinancialAmount amount={currentBalance(account)} currency={account.currency} tone="auto"/></p></div></RecordCard>;})}</div>}
    {!loading&&visibleAccounts.length>pageSize&&<Pagination label="Accounts pagination" count={visibleAccounts.length} page={currentPage} rowsPerPage={pageSize} options={[pageSize]} onPageChange={setPage}/>}

    {dialogOpen&&<AccountDialog initialValue={formSeed} saving={saving} error={error} onClose={()=>{setError("");setDialogOpen(false);}} onSave={saveAccount}/>}
    {deleteTarget&&<Modal titleId="mm-delete-account-title" busy={saving} onClose={()=>setDeleteTarget(null)} structured><div className={dialogContentClass}><DialogHeader id="mm-delete-account-title" title={<>Delete this account?</>}/><DialogBody className="flex flex-col gap-4"><p className="m-0 text-sm leading-6 text-mm-muted">Deleting <strong>{deleteTarget.name}</strong> removes the account and its related financial records from this workspace. To keep its history and hide it from active accounts, cancel and archive it instead.</p>{deleteImpactLoading?<p role="status" className="text-sm text-mm-muted">Checking related records…</p>:deleteImpact?<div className="rounded-mm-control bg-mm-hover p-3 text-sm"><strong>Records affected</strong><p className="mt-1 mb-0">{[[deleteImpact.transactions,"transaction"],[deleteImpact.budgets,"budget"],[deleteImpact.goals,"goal"],[deleteImpact.goalContributions,"goal contribution"],[deleteImpact.loans,"loan"],[deleteImpact.loanPayments,"loan payment"],[deleteImpact.subscriptions,"subscription"],[deleteImpact.subscriptionPayments,"subscription payment"],[deleteImpact.recurringRules,"recurring rule"]].filter(([count])=>Number(count)>0).map(([count,label])=>String(count)+" "+(Number(count)===1?label:String(label)+"s")).join(" · ")||"No related records will be removed."}</p><p className="mt-2 mb-0 text-xs text-mm-muted">Deleted records remain as tombstones for backup and sync integrity.</p>{deleteImpact.pairedTransfers>0&&<Alert tone="warning">{deleteImpact.pairedTransfers} matching transfer entries in other accounts will also be removed. Other account balances may change: {deleteImpact.otherAccounts.join(", ")||"linked accounts"}.</Alert>}</div>:<Alert tone="warning">The related-record impact could not be checked. Cancel and try again before deleting this account.</Alert>}{error&&<Alert tone="error">{error}</Alert>}</DialogBody><DialogFooter><Button variant="secondary" disabled={saving} onClick={()=>setDeleteTarget(null)}>Cancel</Button><Button variant="danger" busy={saving} disabled={deleteImpactLoading||!deleteImpact} onClick={()=>void deleteAccount()}>Delete account</Button></DialogFooter></div></Modal>}
  </div>;
}
