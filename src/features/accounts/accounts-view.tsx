"use client";
import { useCallback,useEffect,useState,useRef,useMemo } from "react";
import { Wallet, Landmark, Banknote, CreditCard, PiggyBank, Plus, Archive, Trash2, Pencil, RefreshCw } from "lucide-react";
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
import { SuccessToast } from "@/components/feedback/success-toast";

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


  return <Modal titleId="mm-account-title" busy={saving} onClose={onClose}>
    <form onSubmit={submit} className="flex flex-col gap-4 p-5 sm:p-6"><h2 id="mm-account-title" className="m-0 text-xl font-bold">{initialValue.name?"Edit account":"Add an account"}</h2><p className="m-0 text-sm text-mm-muted">Add a place where you keep or manage your money.</p>
      <Input label="Account name" placeholder="e.g. Main Savings, GCash, Wallet" value={form.name} onChange={event=>setForm(current=>({...current,name:event.target.value}))} required autoFocus maxLength={80} disabled={saving}/>
      <Select label="Account type" value={form.account_type} onValueChange={selectedValue=>setForm(current=>({...current,account_type:selectedValue as AccountType}))} disabled={saving}>{accountTypes.map(type=><option key={type.value} value={type.value}>{type.label}</option>)}</Select>
      <Input label="Starting balance" type="number" step="any" value={form.opening_balance} onChange={event=>setForm(current=>({...current,opening_balance:event.target.value}))} disabled={saving}/>
      {(error||formError)&&<Alert tone="error">{error||formError}</Alert>}
      <div className="mm-dialog-actions flex flex-wrap justify-end gap-2"><Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button><Button type="submit" busy={saving}>Save account</Button></div>
    </form>
  </Modal>;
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
  const [showArchived, setShowArchived] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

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
      setNotice(editingAccount ? "Account updated." : "Account added.");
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
      setNotice("Account deleted.");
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

  const visibleAccounts = accounts.filter(
    (account) => showArchived || !account.is_archived,
  );
  const activeAccounts = accounts.filter((account) => !account.is_archived);
  const rowsByAccount=useMemo(()=>{const map=new Map<string,BalanceTransaction[]>();for(const row of transactions){const rows=map.get(row.account_id);if(rows)rows.push(row);else map.set(row.account_id,[row]);}return map;},[transactions]);
  const currentBalance=(account:Account)=>accountBalance(account,rowsByAccount.get(account.id)??[]);
  const currencies=Array.from(new Set(activeAccounts.map(a=>a.currency)));
  const summaryBalance=currencies.map(currency=>formatMoney(sumCurrencyAmounts(activeAccounts.filter(a=>a.currency===currency).map(currentBalance),currency),currency)).join(" · ")||formatMoney(0,"PHP");


  return <div className="flex min-w-0 flex-col gap-6 @3xl:gap-8">
    <PageHeader title="Accounts" description="Keep your cash, bank accounts, and e-wallets organized in one place." actions={<Button onClick={openCreate}><Plus className="size-4"/>Add account</Button>}/>
    {error&&!dialogOpen&&!deleteTarget&&<Alert tone="error" onClose={()=>setError("")}>{error}</Alert>}
    <SuccessToast message={notice} onClose={()=>setNotice("")}/>
    <div className="grid gap-4 @lg:grid-cols-2">{[["Combined current balance",summaryBalance],["Active accounts",activeAccounts.length]].map(([label,value])=><Card key={label} className={cx("flex min-w-0 items-center gap-3",label==="Combined current balance"&&"border-mm-primary/40 bg-mm-selected")}><div className="grid size-11 shrink-0 place-items-center rounded-mm-control bg-mm-hover text-mm-primary"><Wallet className="size-5"/></div><div className="min-w-0"><p className="m-0 text-xs text-mm-muted">{label}</p><p className="mt-1 mb-0 break-words text-mm-figure font-bold tracking-tight tabular-nums">{value}</p></div></Card>)}</div>
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="m-0 text-xl font-semibold tracking-tight">Your accounts</h2><p className="mt-1 mb-0 text-sm text-mm-muted">{visibleAccounts.length} {visibleAccounts.length===1?"account":"accounts"} shown</p></div><div className="flex flex-wrap gap-2"><Button variant="ghost" onClick={()=>setShowArchived(value=>!value)}>{showArchived?"Hide archived":"Show archived"}</Button><Button variant="ghost" busy={loading} iconOnly aria-label="Refresh accounts" onClick={()=>{invalidateWorkspaceQueries();void loadAccounts();}}><RefreshCw className="size-4"/></Button></div></div>
    {loading?<Card><LoadingState/></Card>:visibleAccounts.length===0?<EmptyState title={showArchived?"No archived accounts":"Start with your first account"} description={showArchived?"Accounts you archive will appear here.":"Add the places where you keep your money. You can connect transactions, budgets, and goals to an account later."} icon={<Wallet className="size-6"/>} action={!showArchived?<Button onClick={openCreate}><Plus className="size-4"/>Add your first account</Button>:undefined}/>:<div className="grid gap-4 @lg:grid-cols-2 @5xl:grid-cols-3">{visibleAccounts.map(account=>{const Icon=typeIcon[account.account_type]??Wallet;return <Card key={account.id} className={cx("group flex flex-col gap-4 transition-colors hover:border-mm-primary/40",account.is_archived&&"opacity-70")}><div className="flex items-start gap-3"><div className="grid size-12 shrink-0 place-items-center rounded-xl bg-mm-selected text-mm-primary"><Icon className="size-6"/></div><div className="min-w-0 flex-1"><h3 className="m-0 break-words text-base font-semibold">{account.name}</h3><p className="mt-1 mb-0 text-xs text-mm-muted">{accountTypes.find(type=>type.value===account.account_type)?.label??"Account"}</p></div><ActionMenu label={"Actions for "+account.name}>{close=><><ActionMenuItem onClick={()=>{close();openEdit(account);}}><Pencil className="size-4"/>Edit account</ActionMenuItem><ActionMenuItem onClick={()=>{close();void toggleArchive(account);}}><Archive className="size-4"/>{account.is_archived?"Restore account":"Archive account"}</ActionMenuItem><ActionMenuItem danger onClick={()=>{close();setDeleteImpact(null);setDeleteImpactLoading(true);setDeleteTarget(account);}}><Trash2 className="size-4"/>Delete account</ActionMenuItem></>}</ActionMenu></div><div className="border-t border-solid border-mm-border pt-3"><p className="m-0 text-xs text-mm-muted">Current balance</p><p className="mt-1 mb-0 break-words text-mm-figure font-bold tracking-tight tabular-nums">{formatMoney(currentBalance(account),account.currency)}</p></div><div className="flex flex-wrap justify-between gap-2 text-xs"><span className="rounded-full border border-solid border-mm-border px-2.5 py-1">{account.currency}</span>{account.is_archived&&<span className="rounded-full bg-mm-hover px-2.5 py-1 text-mm-muted">Archived</span>}</div></Card>;})}</div>}
    {dialogOpen&&<AccountDialog initialValue={formSeed} saving={saving} error={error} onClose={()=>{setError("");setDialogOpen(false);}} onSave={saveAccount}/>}
    {deleteTarget&&<Modal titleId="mm-delete-account-title" busy={saving} onClose={()=>setDeleteTarget(null)}><div className="flex flex-col gap-4 p-5 sm:p-6"><h2 id="mm-delete-account-title" className="m-0 text-xl font-bold">Delete this account?</h2><p className="m-0 text-sm leading-6 text-mm-muted">You are about to remove <strong>{deleteTarget.name}</strong> from this browser&apos;s active data. Its related financial records will also be removed from the active workspace.</p>{deleteImpactLoading?<p role="status" className="text-sm text-mm-muted">Checking related records…</p>:deleteImpact?<div className="rounded-mm-control bg-mm-hover p-3 text-sm"><strong>Records affected</strong><p className="mt-1 mb-0">{[[deleteImpact.transactions,"transaction"],[deleteImpact.budgets,"budget"],[deleteImpact.goals,"goal"],[deleteImpact.goalContributions,"goal contribution"],[deleteImpact.loans,"loan"],[deleteImpact.loanPayments,"loan payment"],[deleteImpact.subscriptions,"subscription"],[deleteImpact.subscriptionPayments,"subscription payment"],[deleteImpact.recurringRules,"recurring rule"]].filter(([count])=>Number(count)>0).map(([count,label])=>String(count)+" "+(Number(count)===1?label:String(label)+"s")).join(" · ")||"No related records will be removed."}</p><p className="mt-2 mb-0 text-xs text-mm-muted">Deleted records remain as tombstones for backup and sync integrity.</p>{deleteImpact.pairedTransfers>0&&<Alert tone="warning">{deleteImpact.pairedTransfers} matching transfer entries in other accounts will also be removed. Other account balances may change: {deleteImpact.otherAccounts.join(", ")||"linked accounts"}.</Alert>}</div>:<Alert tone="warning">The related-record impact could not be checked. Cancel and try again before deleting this account.</Alert>}<div className="flex justify-end gap-2"><Button variant="secondary" disabled={saving} onClick={()=>setDeleteTarget(null)}>Cancel</Button>{error&&<Alert tone="error">{error}</Alert>}<Button variant="danger" busy={saving} disabled={deleteImpactLoading||!deleteImpact} onClick={()=>void deleteAccount()}>Delete account</Button></div></div></Modal>}
  </div>;
}
