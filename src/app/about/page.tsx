import type { Metadata } from "next";
import Link from "next/link";
import { Wallet, ArrowLeftRight, Shapes, PiggyBank, TrendingUp, RefreshCw, ChartNoAxesCombined, Download, ChevronDown, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = { title: "About & Help" };

const features = [
  { icon: <Wallet />, title: "Accounts in one place", detail: "Keep track of cash, bank accounts, e-wallets, credit accounts, and investments. Each account has its own currency and running balance." },
  { icon: <ArrowLeftRight />, title: "Clear transaction history", detail: "Record income and expenses, or move money between accounts with paired transfers that don't inflate your income or spending." },
  { icon: <Shapes />, title: "Practical budgets", detail: "Set category limits for an account and follow spending through weekly, monthly, yearly, or custom budget periods." },
  { icon: <PiggyBank />, title: "Savings goals", detail: "Give your savings a target, track your progress, and keep an eye on the amount still to save." },
  { icon: <TrendingUp />, title: "Loan tracking", detail: "Keep loan details, estimated installments, outstanding principal, and repayment history together." },
  { icon: <RefreshCw />, title: "Recurring commitments", detail: "Track subscriptions, billing dates, payment history, and upcoming or overdue renewals." },
  { icon: <ChartNoAxesCombined />, title: "A useful overview", detail: "See balances, cash flow, category spending, budget progress, savings, and recent activity from your dashboard." },
  { icon: <Download />, title: "Your data, your copy", detail: "Export filtered income and expense transactions to CSV, or import supported transaction CSV files." },
];

const faqs = [
  {
    question: "Do I need to create an account for every bank or e-wallet?",
    answer: "Create one MoneyManner account for each place where you keep or manage money. You can name each one yourself, choose its type and currency, and enter its starting balance. MoneyManner does not connect to or fetch balances from your bank automatically.",
  },
  {
    question: "How are account balances calculated?",
    answer: "A current balance starts with the account's opening balance, then adds income and incoming transfers and subtracts expenses and outgoing transfers. Transfers are recorded on both sides and are not counted as income or expenses.",
  },
  {
    question: "Can I use more than one currency?",
    answer: "Yes. Each account has its own currency. MoneyManner keeps totals in different currencies separate instead of adding unlike currencies together. Choose a single currency in the dashboard when you want a directly comparable view.",
  },
  {
    question: "How does budget tracking work?",
    answer: "A budget is linked to one account and one expense category. MoneyManner compares eligible expense transactions from that same account and category with the budget's current period. Transfers and transactions from other accounts are not included.",
  },
  {
    question: "Do savings goals, loan repayments, or subscription payments change my account balance?",
    answer: "Savings contributions and subscription payments create linked expense entries. Do not enter the same money movement twice. Loan repayment records track repayment history separately; review the account transactions to confirm any money movement.",
  },
  {
    question: "Can I import transactions from Excel?",
    answer: "Save your spreadsheet as CSV using the MoneyManner template, then import it from Transactions. Imports support income and expense rows, require an active matching account, and skip duplicate rows. Transfers should be created in MoneyManner so both sides stay linked.",
  },
  {
    question: "How do I back up my information?",
    answer: "Open Transactions to export filtered income and expense entries as CSV. To protect the entire workspace, use Settings to export a complete JSON backup.",
  },
  {
    question: "Where is my financial data stored?",
    answer: "MoneyManner stores your records in this browser using IndexedDB. There is no MoneyManner account, Express API, or Supabase service required for normal use. Your browser profile and device are important: clearing site data or losing the device can remove local records, so export backups regularly.",
  },
  {
    question: "How do I make a backup?",
    answer: "Open Settings and choose Export JSON backup to download a versioned JSON snapshot of your supported financial records. You can also export or import transaction CSV files. Store backup files somewhere private and secure.",
  },
  {
    question: "Does MoneyManner sync my data online?",
    answer: "No. Ordinary use is local to this browser. Optional Google Drive backup is separate and is not required for the app to work. Review the backup settings and permissions before connecting an external account.",
  },
];


export default function AboutPage() {
  return <div className="flex min-w-0 flex-col gap-6 @3xl:gap-8">
    <section className="rounded-mm-card bg-mm-brand p-6 text-mm-hero-text @lg:p-10">
      <div className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="size-4"/>A little more clarity, every day</div>
      <h1 className="mt-4 mb-2 text-mm-hero font-bold tracking-tight">Manage money your way.</h1>
      <p className="m-0 max-w-2xl text-base leading-relaxed">MoneyManner (formerly BudgetNest) is a simple personal finance manager. Bring your accounts, income, expenses, loans, savings goals, budgets, and recurring commitments into one clear picture.</p>
    </section>
    <section><h2 className="mt-0 mb-2 text-xl font-bold">A home for your financial picture</h2><p className="m-0 max-w-3xl leading-7 text-mm-muted">Money management is not just about recording every peso. It is about understanding where money comes from, where it goes, and what you want it to do next. MoneyManner brings those pieces together while keeping the details organized around the accounts you create.</p></section>
    <section><h2 className="mt-0 mb-3 text-xl font-bold">What you can do with MoneyManner</h2><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{features.map(feature=><Card key={feature.title}><div className="mb-3 grid size-11 place-items-center rounded-mm-control bg-mm-hover text-mm-primary">{feature.icon}</div><h3 className="mt-0 mb-2 text-base font-semibold">{feature.title}</h3><p className="m-0 text-sm leading-6 text-mm-muted">{feature.detail}</p></Card>)}</div></section>
    <Card><h2 className="mt-0 mb-4 text-xl font-bold">Getting started</h2><div className="flex flex-col gap-4">{[
      ["01","Create your accounts","Add the cash, bank, or e-wallet accounts you want to track."],
      ["02","Record what happens","Add income and expenses, and use transfers when moving money between your accounts."],
      ["03","Set your plans","Create budgets for spending categories and savings goals for what matters to you."],
      ["04","Review and adjust","Check your dashboard and upcoming commitments, then refine your plans as life changes."],
    ].map(([number,title,detail])=><div key={number} className="flex items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-mm-control bg-mm-hover text-sm font-bold text-mm-primary">{number}</span><div><h3 className="m-0 text-base font-semibold">{title}</h3><p className="mt-1 mb-0 text-sm leading-6 text-mm-muted">{detail}</p></div></div>)}</div></Card>
    <section><h2 className="mt-0 mb-3 text-xl font-bold">Frequently asked questions</h2><div className="flex flex-col gap-2">{faqs.map(faq=><details key={faq.question} className="group rounded-mm-card border border-solid border-mm-border bg-mm-surface"><summary className="mm-focus flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold">{faq.question}<ChevronDown className="size-5 shrink-0 group-open:rotate-180"/></summary><p className="mt-0 mb-0 px-4 pb-4 text-sm leading-7 text-mm-muted">{faq.answer}</p></details>)}</div></section>
    <Card className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="m-0 text-base font-semibold">Want to know how your information is handled?</h2><p className="mt-1 mb-0 text-sm text-mm-muted">Read the full MoneyManner privacy policy, including the data we store and the controls available to you.</p></div><Link href="/privacy" className="mm-focus inline-flex min-h-[44px] items-center rounded-mm-control border border-solid border-mm-control-border px-4 text-sm font-semibold text-mm-primary">Read privacy policy</Link></Card>
  </div>;
}
