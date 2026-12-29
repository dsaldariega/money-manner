"use client";
import {DialogHeader,DialogBody,DialogFooter,dialogContentClass} from "@/components/ui/dialog-parts";
import {FormDialog,FormCancelButton} from "@/components/patterns/form-dialog";
import {formatLedgerDate} from "@/lib/display-date";
import {FinancialAmount} from "@/components/patterns/financial-amount";
import {SectionHeader} from "@/components/patterns/section-header";
import {ContextHelp} from "@/components/patterns/context-help";
import {FilterToolbar} from "@/components/patterns/filter-toolbar";
import {MetricCard} from "@/components/ui/metric-card";
import {SummaryGrid} from "@/components/patterns/summary-grid";
import { useCallback,useEffect,useMemo,useState,useRef } from "react";
import {useDemoMode} from "@/hooks/use-demo-mode";
import {getLocalDatabase} from "@/database/local-database";
import {DEMO_DATABASE_NAME} from "@/lib/workspace-mode";
import { useRouter } from "next/navigation";
import { Plus,RefreshCw,Pencil,Trash2,Download,Upload,ArrowLeftRight,ArrowDown,ArrowUp, FilterX } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Alert } from "@/components/ui/alert";
import { LoadingState } from "@/components/ui/loading-state";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination, DEFAULT_PAGE_SIZE } from "@/components/ui/pagination";
import {DataTable, TablePanel} from "@/components/ui/data-table";
import { ActionMenu, ActionMenuItem } from "@/components/ui/action-menu";
import Link from "next/link";
import { cx } from "@/components/ui/classes";
import {isManagedLedgerEntry,isLoanFinancingEntry} from "@/domain/ledger-kind";
import { accountBalancesById } from "@/domain/ledger";
import { formatCurrency, sumCurrencyAmounts } from "@/domain/currency";
import { saveLocalTransaction, saveLocalTransfer, updateLocalTransaction, removeLocalTransaction, unlinkLocalRecurringMatch } from "@/database";
import {invalidateWorkspaceQueries} from "@/database/read-cache";
import { listLocalAccounts, listLocalTransactions } from "@/database/view-queries";
import { importLocalTransactionBatch, previewLocalTransactionBatch, type CsvImportPlan } from "@/database/csv-import";
import { parseTransactionsCsv, serializeTransactionsCsv, type TransactionCsvRow } from "@/backup/csv/transaction-csv";
import { SuccessToast, useToastNotice } from "@/components/feedback/success-toast";

type TransactionType = "income" | "expense" | "transfer";
type TransferDirection = "in" | "out";
type Account = {
  id: string;
  name: string;
  currency: string;
  opening_balance: number;
  is_archived: boolean;
};
type Transaction = {
  id: string;
  user_id: string;
  account_id: string;
  transaction_type: TransactionType;
  amount: number;
  category: string | null;
  description: string | null;
  transaction_date: string;
  transfer_group_id: string | null;
  transfer_direction: TransferDirection | null;
  created_at: string;
  recurring_rule_id?:string|null;
};
type FormValue = {
  transaction_type: TransactionType;
  account_id: string;
  destination_account_id: string;
  amount: string;
  category: string;
  description: string;
  transaction_date: string;
};
const categories: Record<"income" | "expense", string[]> = {
  income: [
    "Salary",
    "Business",
    "Freelance",
    "Investment",
    "Gift",
    "Other income",
  ],
  expense: [
    "Food & dining",
    "Groceries",
    "Transportation",
    "Housing",
    "Bills & utilities",
    "Shopping",
    "Health",
    "Education",
    "Entertainment",
    "Travel",
    "Personal care",
    "Family",
    "Other expense",
  ],
};
const todayLocal = () => {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
};
const blankForm = (): FormValue => ({
  transaction_type: "expense",
  account_id: "",
  destination_account_id: "",
  amount: "",
  category: "Food & dining",
  description: "",
  transaction_date: todayLocal(),
});
const money=formatCurrency;
const dateLabel=formatLedgerDate;
function downloadCsvFile(filename: string, rows: TransactionCsvRow[]) {
  const blob = new Blob([serializeTransactionsCsv(rows,true)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}


function TransactionDialog({
  accounts,
  editing,
  initial,
  saving,
  error,
  onClose,
  onSave,
}: {
  accounts: Account[];
  editing: boolean;
  initial: FormValue;
  saving: boolean;
  error?:string;
  onClose: () => void;
  onSave: (value: FormValue) => void;
}) {
  const [form, setForm] = useState(initial);
  const [formError, setFormError] = useState("");
  const sourceAccount=accounts.find(account=>account.id===form.account_id);
  const typeDescription={expense:"Money leaving an account.",income:"Money coming into an account.",transfer:"Money moving between your own accounts."}[form.transaction_type];
  const availableDestinations = accounts.filter(
    (a) => a.id !== form.account_id,
  );
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = Number(form.amount);
    if (!form.transaction_date)
      return setFormError("Choose a transaction date.");
    if (!form.account_id)
      return setFormError("Choose an account for this transaction.");
    if (!Number.isFinite(amount) || amount <= 0)
      return setFormError("Enter an amount greater than zero.");
    if (form.transaction_type === "transfer" && !form.destination_account_id)
      return setFormError("Choose a destination account.");
    if (
      form.transaction_type === "transfer" &&
      form.account_id === form.destination_account_id
    )
      return setFormError("Source and destination accounts must be different.");
    if (form.transaction_type !== "transfer" && !form.category.trim())
      return setFormError("Choose a category.");
    setFormError("");
    onSave({
      ...form,
      amount: String(amount),
      category:
        form.transaction_type === "transfer" ? "" : form.category.trim(),
      description: form.description.trim(),
    });
  }

  return <FormDialog title={<>{editing?"Edit transaction":"Add a transaction"}</>} description={typeDescription} busy={saving} size="wide" onClose={onClose} onSubmit={submit} actions={<><FormCancelButton disabled={saving}/><Button type="submit" busy={saving}>Save transaction</Button></>}>
    <div className="rounded-mm-control border border-mm-border bg-mm-hover p-3"><Select label="Transaction type" value={form.transaction_type} onValueChange={selectedValue=>setForm(v=>({...v,transaction_type:selectedValue as TransactionType,category:selectedValue==="income"?"Salary":"Food & dining"}))}><option value="expense">Expense</option><option value="income">Income</option>{!editing&&<option value="transfer">Transfer</option>}</Select><p className="mt-2 mb-0 text-xs text-mm-muted">{typeDescription}</p></div>
    <div className="grid min-w-0 gap-3 @lg:grid-cols-2"><Select label={form.transaction_type==="transfer"?"From account":"Account"} value={form.account_id} required onValueChange={selectedValue=>setForm(v=>({...v,account_id:selectedValue,destination_account_id:v.destination_account_id===selectedValue?"":v.destination_account_id}))}><option value="">Choose account</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}</Select>
    {form.transaction_type==="transfer"&&<Select label="To account" required value={form.destination_account_id} onValueChange={selectedValue=>setForm(v=>({...v,destination_account_id:selectedValue}))}><option value="">Choose destination</option>{availableDestinations.map(a=><option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}</Select>}</div>
    <div className="grid min-w-0 gap-3 @lg:grid-cols-2"><Input label="Amount" type="number" min="0.01" step="any" required hint={sourceAccount?"Currency: "+sourceAccount.currency:"Choose an account to see its currency."} value={form.amount} onChange={e=>setForm(v=>({...v,amount:e.target.value}))}/>
    <Input label="Date" type="date" required value={form.transaction_date} onValueChange={selectedValue=>setForm(v=>({...v,transaction_date:selectedValue}))}/></div>
    {form.transaction_type!=="transfer"&&<Select label="Category" value={form.category} required onValueChange={selectedValue=>setForm(v=>({...v,category:selectedValue}))}>{!categories[form.transaction_type].includes(form.category)&&<option value={form.category}>{form.category||"Choose category"}</option>}{categories[form.transaction_type].map(c=><option key={c} value={c}>{c}</option>)}</Select>}
    <Textarea label="Description (optional)" placeholder="Add a note..." rows={2} maxLength={240} value={form.description} onChange={e=>setForm(v=>({...v,description:e.target.value}))}/>
    {form.transaction_type==="transfer"&&<Alert>Transfers are recorded as a matching outflow and inflow. Both accounts must use the same currency.</Alert>}{form.transaction_date>todayLocal()&&<Alert>This is a planned entry. It will not affect actual balances or reports before its date.</Alert>}{(error||formError)&&<Alert tone="error">{error||formError}</Alert>}
  </FormDialog>;
}
function managedDestination(t:Transaction){
 if(t.id.startsWith("loan-"))return {label:"Loans",href:"/loans"};
 if(t.id.startsWith("subscription-payment-"))return {label:"Subscriptions",href:"/subscriptions"};
 if(t.id.startsWith("goal-contribution-"))return {label:"Savings Goals",href:"/goals"};
 return {label:"Recurring Entries",href:"/recurring"};
}
function transactionLabel(t:Transaction) {
  if(t.id.startsWith("loan-disbursement-"))return "Loan proceeds";
  if(t.id.startsWith("loan-principal-"))return "Loan principal";
  if(t.id.startsWith("loan-interest-"))return "Loan interest";
  return t.transaction_type==="transfer"?t.transfer_direction==="in"?"Transfer in":"Transfer out":t.transaction_type==="income"?"Income":"Expense";
}
function TransactionAmount({item,currency}:{item:Transaction;currency:string}) {
  const incoming=item.transaction_type==="income"||(item.transaction_type==="transfer"&&item.transfer_direction==="in");
  return <strong className={cx("mm-financial-figure text-right text-sm",item.transaction_type==="transfer"?"text-mm-transfer-text":incoming?"text-mm-income-text":"text-mm-expense-text")}>{incoming?"+":"−"}{money(Number(item.amount),currency)}</strong>;
}
export function TransactionsView() {
  const demo=useDemoMode();
  const router = useRouter();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const ledger=transactions;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [form, setForm] = useState<FormValue>(blankForm());
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [unlinkTarget,setUnlinkTarget]=useState<Transaction|null>(null);
  const [unlinkError,setUnlinkError]=useState("");
  const [error, setError] = useState("");
  const [notice, setNotice, noticeType] = useToastNotice();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [accountFilter, setAccountFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(DEFAULT_PAGE_SIZE);
  const [importOpen, setImportOpen] = useState(false);
  const [importPlan,setImportPlan]=useState<CsvImportPlan|null>(null);
  const [reviewedKeys,setReviewedKeys]=useState<string[]>([]);
  const [dateStatus,setDateStatus]=useState("all");
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importName, setImportName] = useState("");
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadController = useRef<AbortController | null>(null);

  const loadData = useCallback(async () => {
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
      setTransactions(localTransactions.map((t) => ({ ...t, created_at: t.createdAt, user_id: "local" })) as Transaction[]);
      // Consume the dashboard's one-time create intent after accounts are available.
      const url=new URL(window.location.href);
      if(url.searchParams.get("action")==="add"){
        url.searchParams.delete("action");
        window.history.replaceState(null,"",url.pathname+url.search+url.hash);
        const first=localAccounts.find(a=>!a.is_archived);
        if(first){setEditing(null);setForm({...blankForm(),account_id:first.id});setDialogOpen(true);}
      }
    } catch (loadError) {
      if (!signal.aborted) setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load transactions.",
      );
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

  function openCreate() {
    setError("");
    setEditing(null);
    const first = accounts.find((a) => !a.is_archived);
    setForm({ ...blankForm(), account_id: first?.id ?? "" });
    setDialogOpen(true);
  }
  function openEdit(item: Transaction) {
    setError("");
    if (item.transaction_type === "transfer") {
      setNotice(
        "To change a transfer, delete it and create it again so both sides stay matched.",
        "info",
      );
      return;
    }
    setEditing(item);
    setForm({
      transaction_type: item.transaction_type,
      account_id: item.account_id,
      destination_account_id: "",
      amount: String(item.amount),
      category: item.category ?? "",
      description: item.description ?? "",
      transaction_date: item.transaction_date,
    });
    setDialogOpen(true);
  }
  async function saveTransaction(value: FormValue) {
    setSaving(true);
    setError("");
    setNotice("");
    const source = accounts.find((a) => a.id === value.account_id);
    const destination = accounts.find(
      (a) => a.id === value.destination_account_id,
    );
    if (!source || source.is_archived) {
      setError("Choose an active account.");
      setSaving(false);
      return;
    }
    if (
      value.transaction_type === "transfer" &&
      (!destination || destination.is_archived)
    ) {
      setError("Choose an active destination account.");
      setSaving(false);
      return;
    }
    if (
      value.transaction_type === "transfer" &&
      source.currency !== destination?.currency
    ) {
      setError(
        "Transfers between different currencies are not supported yet. Use accounts with the same currency.",
      );
      setSaving(false);
      return;
    }

    const common = {
      account_id: source.id,
      amount: Number(value.amount),
      description: value.description || null,
      transaction_date: value.transaction_date,
    };

    try {
      if (editing) {
        await updateLocalTransaction(editing.id, { ...common, transaction_type: value.transaction_type, category: value.category });
      } else if (value.transaction_type === "transfer") {
        await saveLocalTransfer({ ...common, transaction_type: "transfer", category: null, destinationAccountId: destination!.id });
      } else {
        await saveLocalTransaction({ ...common, transaction_type: value.transaction_type, category: value.category, transfer_group_id: null, transfer_direction: null });
      }

      setDialogOpen(false);
      setNotice(editing ? "Transaction updated." : "Transaction added.", editing ? "update" : "success");
      await loadData();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to save transaction.",
      );
    } finally {
      setSaving(false);
    }
  }
  async function deleteTransaction() {
    if (!deleteTarget) return;
    setSaving(true);
    setError("");
    try {
      await removeLocalTransaction(deleteTarget.id);
      setDeleteTarget(null);
      setNotice(
        deleteTarget.transfer_group_id
          ? "Transfer deleted from both accounts."
          : "Transaction deleted.",
        "delete",
      );
      await loadData();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Unable to delete transaction.",
      );
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  }

  function exportTransactions() {
    const visibleIds = new Set(filtered.map(item => item.id));
    const selected = transactions.filter(item => visibleIds.has(item.id)&&!isManagedLedgerEntry(item));
    const transferGroups = new Set(selected.filter(item => item.transfer_group_id).map(item => item.transfer_group_id));
    const exportRows = transactions.filter(item =>
      !isManagedLedgerEntry(item)&&(visibleIds.has(item.id) || Boolean(item.transfer_group_id && transferGroups.has(item.transfer_group_id)))
    );
    const csvRows: TransactionCsvRow[] = exportRows.map(item => ({
      id: item.id,
      account_id: item.account_id,
      transaction_type: item.transaction_type,
      amount: Number(item.amount),
      category: item.category,
      description: item.description,
      transaction_date: item.transaction_date,
      transfer_group_id: item.transfer_group_id,
      transfer_direction: item.transfer_direction,
    }));
    downloadCsvFile(`moneymanner-transactions-${todayLocal()}.csv`, csvRows);
    setNotice(`Exported ${csvRows.length} transaction entries.`);
  }

  async function handleImportFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      if(file.size>20*1024*1024)throw new Error("Choose a CSV no larger than 20 MB.");
      const parsed = parseTransactionsCsv(await file.text());
      const plan=await previewLocalTransactionBatch(parsed.rows);
      setImportPlan(plan);
      setReviewedKeys([]);
      setImportErrors([...parsed.errors,...plan.errors]);
      setError("");
      setImportName(file.name);
      setImportOpen(true);
    } catch (fileError) {
      setError(fileError instanceof Error ? fileError.message : "Unable to read this CSV file.");
    }
  }

  async function confirmImport() {
    if(!importPlan||importing)return;
    setImporting(true);
    setError("");
    try {
      const selected=importPlan.units.filter(unit=>!unit.potentialDuplicate||reviewedKeys.includes(unit.key));
      const {imported,skipped}=await importLocalTransactionBatch(selected.flatMap(unit=>unit.rows),reviewedKeys);
      const previewSkipped=importPlan.exactDuplicates+importPlan.units.filter(unit=>unit.potentialDuplicate&&!reviewedKeys.includes(unit.key)).reduce((total,unit)=>total+unit.rows.length,0);
      setImportOpen(false);
      setImportPlan(null);
      setReviewedKeys([]);
      setImportErrors([]);
      setNotice(`Imported ${imported} transaction entries. ${skipped+previewSkipped} duplicate or unselected entries skipped.`);
      await loadData();
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "Unable to import transactions.");
    } finally {
      setImporting(false);
    }
  }

  const accountById = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts],
  );
  const activeAccounts = accounts.filter((a) => !a.is_archived);
  // Filter a new array; allow React Compiler to infer caching instead of forcing a manual memo boundary.
  const query=search.toLowerCase();
  const asOf=todayLocal();
  const sortedTransactions=useMemo(()=>[...transactions].sort((a,b)=>b.transaction_date.localeCompare(a.transaction_date)||b.created_at.localeCompare(a.created_at)),[transactions]);
  const filtered = sortedTransactions.filter((t) => {
    const account = accountById.get(t.account_id);
    const text = [t.category, t.description, account?.name]
      .join(" ")
      .toLowerCase();
    return (
      (dateStatus==="all"||(dateStatus==="planned"?t.transaction_date>asOf:t.transaction_date<=asOf)) &&
      (typeFilter === "all" || t.transaction_type === typeFilter) &&
      (accountFilter === "all" || t.account_id === accountFilter) &&
      (monthFilter === "all" ||
        t.transaction_date.slice(0, 7) === monthFilter) &&
      (!query || text.includes(query))
    );
  });
  const pageCount = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const currentPage = Math.min(page, pageCount - 1);
  const paginatedFiltered = filtered.slice(currentPage * rowsPerPage, (currentPage + 1) * rowsPerPage);
  const months = Array.from(
    new Set(transactions.map((t) => t.transaction_date.slice(0, 7))),
  )
    .sort()
    .reverse();
  const monthStart = asOf.slice(0, 7);
  const currentMonth = ledger.filter(
    (t) => t.transaction_date.slice(0, 7) === monthStart && t.transaction_date<=asOf&&!isLoanFinancingEntry(t.id),
  );
  const totalByCurrency = (
    items: Transaction[],
    type: "income" | "expense",
  ) => {
    const totals = new Map<string, number>();
    items
      .filter((t) => t.transaction_type === type)
      .forEach((t) => {
        const currency = accountById.get(t.account_id)?.currency ?? "PHP";
        totals.set(currency,sumCurrencyAmounts([totals.get(currency)??0,Number(t.amount)],currency));
      });
    const values=Array.from(totals, ([currency, amount]) => money(amount, currency)+(totals.size>1?" · "+currency:""));
    return values.length?values:["—"];
  };
  // Keep the grouped calculation pure and let React Compiler infer memoization.
  const balanceById=accountBalancesById(accounts,ledger,asOf);
  const balanceFor=(account:Account)=>balanceById.get(account.id)??account.opening_balance;
  const selectedAccount=accountById.get(accountFilter);
  const importReadyCount=importPlan?.units.filter(unit=>!unit.potentialDuplicate||reviewedKeys.includes(unit.key)).reduce((count,unit)=>count+unit.rows.length,0)??0;
  const plannedCount=transactions.filter(t=>t.transaction_date>todayLocal()).length;
  const monthsLabel = (m: string) =>
    new Date(m + "-01T00:00:00").toLocaleDateString("en-PH", {
      month: "long",
      year: "numeric",
    });


  function downloadSample() {
    if(getLocalDatabase().name!==DEMO_DATABASE_NAME){setError("Sample CSV is available only in Demo Space.");return;}
    if (!activeAccounts.length) return;
            const account = activeAccounts[0];
            const sampleCount = 1500;
            const expenseCategories = [
              "Food & dining", "Groceries", "Transportation", "Housing",
              "Bills & utilities", "Shopping", "Health", "Education",
              "Entertainment", "Travel", "Personal care", "Family", "Other expense",
            ];
            const incomeCategories = [
              "Salary", "Business", "Freelance", "Investment", "Gift", "Other income",
            ];
            const expenseDescriptions = [
              "Lunch", "Weekly groceries", "Fuel", "Electricity bill",
              "Online purchase", "Pharmacy", "Internet bill", "Household supplies",
              "Transport fare", "Dining out", "School expenses", "Monthly rent",
              "Streaming subscription", "Medical checkup", "Personal purchase",
            ];
            const incomeDescriptions = [
              "Monthly salary", "Freelance project", "Business revenue",
              "Cashback", "Investment return", "Side income", "Gift received",
            ];
            const today = new Date();
            const seed = (value: number) => {
              const x = Math.sin(value * 127.1 + 311.7) * 43758.5453;
              return x - Math.floor(x);
            };
            const sampleRows: TransactionCsvRow[] = Array.from(
              { length: sampleCount },
              (_, index) => {
                const isIncome = seed(index + 1) < 0.22;
                const categoryList = isIncome ? incomeCategories : expenseCategories;
                const descriptionList = isIncome ? incomeDescriptions : expenseDescriptions;
                const dayOffset = Math.floor(seed(index + 101) * 365);
                const transactionDate = new Date(today);
                transactionDate.setDate(today.getDate() - dayOffset);
                const transactionType = isIncome ? "income" : "expense";
                const amount = isIncome
                  ? Math.round((700 + seed(index + 201) * 64000) * 100) / 100
                  : Math.round((35 + seed(index + 201) * 12500) * 100) / 100;
                return {
                  id: "demo-csv-"+crypto.randomUUID(),
                  account_id: account.id,
                  transaction_type: transactionType,
                  amount,
                  category: categoryList[Math.floor(seed(index + 301) * categoryList.length)],
                  description: descriptionList[Math.floor(seed(index + 401) * descriptionList.length)],
                  transaction_date: [
                    transactionDate.getFullYear(),
                    String(transactionDate.getMonth() + 1).padStart(2, "0"),
                    String(transactionDate.getDate()).padStart(2, "0"),
                  ].join("-"),
                  transfer_group_id: null,
                  transfer_direction: null,
                };
              },
            );
            downloadCsvFile("moneymanner-demo-sample-1500.csv", sampleRows);
            setNotice(`Generated ${sampleRows.length.toLocaleString()} sample transactions for your ${account.name} account. Review the CSV before importing.`);

  }
  async function unlinkMatch(){if(!unlinkTarget?.recurring_rule_id||saving)return;setSaving(true);setUnlinkError("");try{await unlinkLocalRecurringMatch(unlinkTarget.id,unlinkTarget.recurring_rule_id);setUnlinkTarget(null);setNotice("Recurring match unlinked. Transaction retained.", "update");await loadData();}catch(cause){setUnlinkError(cause instanceof Error?cause.message:"Unable to unlink transaction.");}finally{setSaving(false);}}
  const actionsFor=(t:Transaction)=>t.recurring_rule_id&&!isManagedLedgerEntry({id:t.id})?<Button variant="secondary" onClick={()=>{setUnlinkError("");setUnlinkTarget(t);}}>Unlink match</Button>:isManagedLedgerEntry(t)?<div className="flex min-w-0 flex-col items-end gap-0.5"><span className="text-xs text-mm-muted">Managed entry · read-only</span><Link href={managedDestination(t).href} className="mm-focus inline-flex min-h-11 items-center gap-1 rounded-mm-control px-2 text-right text-xs font-semibold text-mm-primary hover:bg-mm-hover" aria-label={"Manage this entry in "+managedDestination(t).label}>{managedDestination(t).label}</Link></div>:<><Button variant="ghost" iconOnly aria-label="Edit transaction" title="Edit transaction" disabled={t.transaction_type==="transfer"} onClick={()=>openEdit(t)}><Pencil className="size-4"/></Button><Button variant="danger" className="mm-table-action-danger" iconOnly aria-label={t.transfer_group_id?"Delete transfer":"Delete transaction"} title={t.transfer_group_id?"Delete transfer":"Delete transaction"} onClick={()=>setDeleteTarget(t)}><Trash2 className="size-4"/></Button></>;
  return <div className="flex w-full min-w-0 max-w-full flex-col gap-mm-section @3xl:gap-mm-section-wide">
    <PageHeader title="Transactions" description="Record income, expenses and transfers across your accounts." actions={<Button onClick={openCreate} disabled={!activeAccounts.length}><Plus className="size-4"/>Add transaction</Button>}/>
    {error&&!dialogOpen&&!importOpen&&<Alert tone="error" onClose={()=>setError("")}>{error}</Alert>}<SuccessToast message={notice} type={noticeType} onClose={()=>setNotice("")}/>
    {!activeAccounts.length&&!loading&&<Alert><div className="flex flex-wrap items-center justify-between gap-2">Add an active account before recording transactions.<Button variant="ghost" onClick={()=>router.push("/accounts")}>Go to accounts</Button></div></Alert>}
    <section aria-label="Current month overview" className="flex min-w-0 flex-col gap-2">
      <SectionHeader title="This month" description={"Actual entries through "+dateLabel(asOf)+" · independent of history filters"}/>
      <SummaryGrid><MetricCard title="Income" values={totalByCurrency(currentMonth,"income")} layout="inline" icon={<ArrowDown className="size-5"/>} tone="income"/><MetricCard title="Expenses" values={totalByCurrency(currentMonth,"expense")} layout="inline" icon={<ArrowUp className="size-5"/>} tone="expense"/><MetricCard title="Transactions" values={[currentMonth.filter(t=>t.transfer_direction!=="in").length]} layout="inline" icon={<ArrowLeftRight className="size-5"/>} detail="Transfers counted once"/></SummaryGrid>
      <p className="m-0 text-xs text-mm-muted">Income and expenses exclude transfers and loan financing. Totals are separate by currency.</p>
    </section>

    <TablePanel toolbar={<div className="flex min-w-0 flex-col gap-2.5">
    <SectionHeader title="Transaction history" description={filtered.length+" "+(filtered.length===1?"ledger record":"ledger records")+" in this view"} actions={<>{!(typeFilter==="all"&&accountFilter==="all"&&monthFilter==="all"&&dateStatus==="all")&&<Button variant="ghost" iconOnly aria-label="Reset all filters" title="Reset all filters" onClick={()=>{setSearch("");setTypeFilter("all");setAccountFilter("all");setMonthFilter("all");setDateStatus("all");setPage(0);}}><FilterX aria-hidden="true" className="size-4"/></Button>}<Button variant="ghost" busy={loading} iconOnly aria-label="Refresh transactions" title="Refresh transactions" onClick={()=>{invalidateWorkspaceQueries();void loadData();}}><RefreshCw className="size-4"/></Button><ActionMenu label="Data and CSV actions" visibleLabel="Data & CSV"><ActionMenuItem disabled={!filtered.length} onClick={()=>{exportTransactions();}}><Download className="size-4"/>Export CSV</ActionMenuItem><ActionMenuItem disabled={loading||!accounts.length} onClick={()=>{fileInputRef.current?.click();}}><Upload className="size-4"/>Import CSV</ActionMenuItem><ActionMenuItem onClick={()=>{downloadCsvFile("moneymanner-transactions-template.csv",[]);}}><Download className="size-4"/>Download template</ActionMenuItem>{demo===true&&<ActionMenuItem disabled={!activeAccounts.length} onClick={()=>{downloadSample();}}><Download className="size-4"/>Demo sample CSV (1,500)</ActionMenuItem>}</ActionMenu><input ref={fileInputRef} type="file" accept=".csv,text/csv" hidden onChange={handleImportFile}/></>}/>
    <FilterToolbar embedded label="Filter transactions" layout="search-three">
      <Input label="Search transactions" placeholder="Search transactions" value={search} onClear={()=>{setSearch("");setPage(0);}} onChange={e=>{setSearch(e.target.value);setPage(0);}}/>
      <Select label="Type" value={typeFilter} onValueChange={selectedValue=>{setTypeFilter(selectedValue);setPage(0);}}><option value="all">All types</option><option value="income">Income</option><option value="expense">Expense</option><option value="transfer">Transfer</option></Select>
      <Select label="Account" value={accountFilter} onValueChange={selectedValue=>{setAccountFilter(selectedValue);setPage(0);}}><option value="all">All accounts</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</Select>
      <Select label="Month" value={monthFilter} onValueChange={selectedValue=>{setMonthFilter(selectedValue);setPage(0);}}><option value="all">All time</option>{months.map(m=><option key={m} value={m}>{monthsLabel(m)}</option>)}</Select>
</FilterToolbar>
    {selectedAccount&&<div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-mm-control bg-mm-hover px-3 py-2"><div className="min-w-0"><p className="m-0 text-xs text-mm-muted">Selected account · current balance as of {dateLabel(asOf)}</p><strong className="break-words text-sm">{selectedAccount.name}{selectedAccount.is_archived?" (archived)":""}</strong></div><div className="flex flex-wrap items-center gap-2"><span className="mm-financial-figure text-sm font-semibold"><FinancialAmount amount={balanceFor(selectedAccount)} currency={selectedAccount.currency} tone="auto"/></span><Link href="/accounts" className="mm-focus inline-flex min-h-mm-control items-center rounded-mm-control px-2 text-xs font-semibold text-mm-primary hover:bg-mm-hover">View accounts</Link></div></div>}
    <div className="flex min-w-0 flex-wrap items-center gap-2"><div role="group" aria-label="Activity date status" className="inline-flex max-w-full flex-wrap gap-1 rounded-mm-control border border-mm-border bg-mm-hover p-1">{[["all","All activity"],["actual","Actual"],["planned","Planned ("+plannedCount+")"]].map(([value,label])=><button key={value} type="button" className={cx("mm-focus min-h-11 min-w-0 rounded-mm-control px-3 py-2 text-sm font-semibold transition-colors motion-reduce:transition-none",dateStatus===value?"bg-mm-primary text-mm-on-primary":"text-mm-text hover:bg-mm-surface")} aria-pressed={dateStatus===value} onClick={()=>{setDateStatus(value);setPage(0);}}>{label}</button>)}</div>{dateStatus==="planned"&&<p className="m-0 min-w-0 text-xs text-mm-muted">Planned entries do not affect actual totals before their date.</p>}<div className="ml-auto"><ContextHelp label="About activity filters and CSV"><p className="m-0 font-semibold">About transaction history</p><p className="mt-2 mb-0">Planned entries are excluded from actual totals. Linked records are managed at their source; CSV exports manual entries only.</p></ContextHelp></div></div>
    </div>}>
    {loading?<LoadingState/>:!filtered.length?<div className="p-4"><EmptyState embedded title={transactions.length?"No matching transactions":"Start with your first transaction"} description={transactions.length?"Try adjusting your search or filters.":"Record income, expenses, and transfers to build your transaction history."} icon={<ArrowLeftRight className="size-6"/>} action={!transactions.length&&activeAccounts.length?<Button onClick={openCreate}>Add your first transaction</Button>:undefined}/></div>:<>
      <DataTable embedded bounded label="Transaction history" minWidth={780} columns={[{id:"date",header:"Date",width:124},{id:"details",header:"Details"},{id:"account",header:"Account"},{id:"type",header:"Type",width:110},{id:"amount",header:"Amount",align:"end",width:140},{id:"actions",header:"Actions",align:"end",width:150}]}>{paginatedFiltered.map(t=><tr key={t.id}><td className="whitespace-nowrap">{dateLabel(t.transaction_date)}</td><td><strong>{t.category??(t.transaction_type==="transfer"?"Account transfer":"Uncategorised")}</strong>{t.description&&<p className="mt-1 mb-0 break-words text-xs text-mm-muted">{t.description}</p>}</td><td>{accountById.get(t.account_id)?.name??"Unknown account"}</td><td className="whitespace-nowrap">{transactionLabel(t)}{t.transaction_date>todayLocal()&&<p className="mt-1 mb-0 text-xs text-mm-warning-text">Planned</p>}</td><td className="text-right whitespace-nowrap tabular-nums"><TransactionAmount item={t} currency={accountById.get(t.account_id)?.currency??"PHP"}/></td><td><div className="flex items-center justify-end gap-1">{actionsFor(t)}</div></td></tr>)}</DataTable>
      <Pagination embedded count={filtered.length} page={currentPage} rowsPerPage={rowsPerPage} onPageChange={setPage} onRowsPerPageChange={n=>{setRowsPerPage(n);setPage(0);}}/>
    </>}
    </TablePanel>
    {importOpen&&<Modal titleId="mm-csv-import-title" busy={importing} onClose={()=>setImportOpen(false)} wide structured><div className={dialogContentClass}><DialogHeader id="mm-csv-import-title" title={<>Import MoneyManner CSV</>}/><DialogBody className="flex flex-col gap-4"><p className="m-0 break-all text-sm text-mm-muted">{importName}</p><Alert>MoneyManner and legacy BudgetNest transaction CSV exports are supported. Accounts must already exist on this device. Existing records and linked system transactions are not imported again.</Alert>{error&&<Alert tone="error">{error}</Alert>}<div className="grid grid-cols-2 gap-2 text-sm"><div>Ready / selected: <strong>{importReadyCount}</strong></div><div>Exact duplicates skipped: <strong>{importPlan?.exactDuplicates??0}</strong></div><div>Potential duplicates: <strong>{importPlan?.units.filter(unit=>unit.potentialDuplicate).reduce((n,unit)=>n+unit.rows.length,0)??0}</strong></div><div>Valid transfer groups: <strong>{importPlan?.transferGroups??0}</strong></div><div>Invalid parsed entries: <strong>{importPlan?.invalidRows??0}</strong></div><div>Issues: <strong>{importErrors.length}</strong></div></div>{importPlan?.units.some(unit=>unit.potentialDuplicate)&&<div className="flex flex-col gap-2"><p className="m-0 text-sm text-mm-muted">Review matching details with different IDs. Select only legitimate separate transactions. Transfer pairs are reviewed together.</p><div className="max-h-64 overflow-y-auto rounded-mm-control border border-mm-border p-2">{importPlan.units.filter(unit=>unit.potentialDuplicate).map(unit=><label key={unit.key} className="flex min-h-mm-control items-start gap-3 border-b border-mm-border py-2 text-sm"><input type="checkbox" className="mt-1 size-5 shrink-0 accent-mm-primary" checked={reviewedKeys.includes(unit.key)} disabled={importing} onChange={e=>setReviewedKeys(keys=>e.target.checked?[...keys,unit.key]:keys.filter(key=>key!==unit.key))}/><span className="min-w-0 break-words">{unit.rows.map(row=><span key={row.id} className="block">{row.transaction_date} · {row.category??"Transfer"} · {money(row.amount,accountById.get(row.account_id)?.currency??"PHP")} · {accountById.get(row.account_id)?.name??row.account_id}{row.description?" · "+row.description:""}<span className="block text-xs text-mm-muted">ID: {row.id}</span></span>)}</span></label>)}</div></div>}{importErrors.length>0&&<Alert tone="warning">{importErrors.slice(0,5).map((message,i)=><p key={i} className="m-0 break-words">{message}</p>)}{importErrors.length>5&&<p className="m-0 text-xs">And {importErrors.length-5} more issue(s).</p>}</Alert>}{!importReadyCount&&<Alert>No entries selected for import.</Alert>}</DialogBody><DialogFooter><Button variant="secondary" disabled={importing} onClick={()=>{setError("");setImportOpen(false);}}>Cancel</Button><Button busy={importing} disabled={!importReadyCount} onClick={()=>void confirmImport()}>Import {importReadyCount} entries</Button></DialogFooter></div></Modal>}
    {dialogOpen&&<TransactionDialog editing={Boolean(editing)} accounts={activeAccounts} initial={form} saving={saving} error={error} onClose={()=>{setError("");setDialogOpen(false);}} onSave={saveTransaction}/>}
    {unlinkTarget&&<ConfirmDialog title="Unlink recurring match?" description="The manual transaction will remain in your account history. The schedule will not rewind or recreate an earlier occurrence automatically. You can edit or delete this transaction after unlinking." confirmLabel="Unlink match" busy={saving} error={unlinkError} onCancel={()=>setUnlinkTarget(null)} onConfirm={()=>void unlinkMatch()}/>}
    {deleteTarget&&<Modal titleId="mm-delete-transaction-title" busy={saving} onClose={()=>setDeleteTarget(null)} structured><div className={dialogContentClass}><DialogHeader id="mm-delete-transaction-title" title={<>{deleteTarget.transfer_group_id?"Delete this transfer?":"Delete this transaction?"}</>}/><DialogBody className="flex flex-col gap-4"><p className="m-0 text-sm text-mm-muted">{deleteTarget.transfer_group_id?"This removes both matching entries from the source and destination accounts.":"This transaction will be removed and the account balance will be recalculated."}</p><Card><p className="m-0 font-semibold">{deleteTarget.category??(deleteTarget.transaction_type==="transfer"?"Account transfer":"Uncategorised")}</p>{deleteTarget.description?.trim()&&<p className="mt-1 mb-0 text-sm text-mm-muted">{deleteTarget.description.trim()}</p>}<p className="mt-1 mb-2 text-xs text-mm-muted">{dateLabel(deleteTarget.transaction_date)} · {accountById.get(deleteTarget.account_id)?.name??"Unknown account"}</p><TransactionAmount item={deleteTarget} currency={accountById.get(deleteTarget.account_id)?.currency??"PHP"}/></Card><Alert tone="warning">Deleting financial records cannot be undone from the Transactions screen. If you may need this record later, export a backup first.</Alert></DialogBody><DialogFooter><Button variant="secondary" disabled={saving} onClick={()=>setDeleteTarget(null)}>Cancel</Button><Button variant="danger" busy={saving} onClick={()=>void deleteTransaction()}>Delete</Button></DialogFooter></div></Modal>}
  </div>;
}
