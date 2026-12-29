import type { Metadata } from "next";
import Link from "next/link";
import { Database, Lock, Download } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Privacy Policy" };

const sections = [
  {
    icon: <Database />,
    title: "Local storage",
    paragraphs: [
      "MoneyManner stores financial records in IndexedDB in the browser profile where you use the app. Normal use does not require a MoneyManner account or a hosted financial-data service (including an Express API or Supabase database).",
      "Demo Space uses a separate local database for fictional records. It is not included in personal JSON or Google Drive backups. Do not enter sensitive real financial information into the demo.",
      "People with access to your unlocked device and browser profile may be able to access the local app data. Use your device's security controls and avoid using MoneyManner on a shared or public browser profile.",
      "Clearing browser site data, removing the browser profile, or losing the device may permanently remove local records. Export backups regularly and keep them somewhere private."
    ],
  },
  {
    icon: <Lock />,
    title: "Information you enter",
    paragraphs: [
      "You may enter account names, balances, income, expenses, transfers, budgets, savings goals, loans, repayments, subscriptions, schedules, and activity history. These records are used by the app to calculate and display your financial workspace.",
      "MoneyManner does not connect to your bank or e-wallet, fetch balances from financial institutions, initiate payments, or ask for bank passwords, card PINs, or banking credentials. Do not put secrets in descriptions or notes.",
      "The web application may load its static application assets from its hosting provider. This is separate from storing your financial records in a MoneyManner backend."
    ],
  },
  {
    icon: <Download />,
    title: "Backups and external services",
    paragraphs: [
      "You can export a complete versioned JSON backup from Settings and transaction CSV files from Transactions. Exported files may contain sensitive financial information; protect them and delete copies you no longer need.",
      "Optional Google Drive backup is an external feature and is not needed for normal local use. If you connect it, Google handles its own account, authorization, and data policies. Review the permissions and backup status before use.",
      "A backup file stored outside this browser is governed by the security and retention controls of the location where you choose to keep it."
    ],
  },
  {
    icon: <Lock />,
    title: "Anonymous usage analytics",
    paragraphs: [
      "The production deployment may use Vercel Web Analytics for aggregate page-view and visitor statistics. Vercel may process browser, device, approximate location, referrer and event timing information; it describes its analytics service as cookie-free and not designed to identify individual users.",
      "MoneyManner sends only recognized static page URLs with query strings and fragments removed. No financial records, account names, balances, transaction descriptions, Google Drive credentials or custom interaction events are intentionally sent to analytics.",
      "You can disable usage analytics under Settings on this browser. Browser Do Not Track and Global Privacy Control signals are respected. Local development and preview deployments do not mount the analytics component."
    ],
  },
  {
    icon: <Database />,
    title: "Retention and deletion",
    paragraphs: [
      "Your local records remain in the browser profile until you delete them through available app controls or clear the browser's site data. Browser and device backups may retain separate copies.",
      "MoneyManner does not maintain a central user account or hosted financial-record database for ordinary app use. Removing the app from a device does not necessarily remove exported backup files or copies held by your browser or operating-system backup tools."
    ],
  },
];


export default function PrivacyPage() {
  return <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6 @3xl:gap-8">
    <PageHeader title="Privacy policy" description="How MoneyManner stores local records and how you can protect your data."/>
    <Card><p className="m-0 text-base leading-7 text-mm-muted"><strong>Last updated: December 29, 2026.</strong> This product notice describes the local-first behavior of MoneyManner (formerly BudgetNest). The name change does not change how your financial records are stored. It is not legal advice.</p></Card>
    <div className="grid gap-4">{sections.map(section=><Card key={section.title}><div className="mb-4 flex items-center gap-3"><div className="grid size-10 shrink-0 place-items-center rounded-mm-control bg-mm-hover text-mm-primary">{section.icon}</div><h2 className="m-0 text-xl font-semibold tracking-tight">{section.title}</h2></div><div className="flex flex-col gap-3">{section.paragraphs.map(paragraph=><p key={paragraph} className="m-0 text-base leading-relaxed text-mm-muted">{paragraph}</p>)}</div></Card>)}</div>
    <Card><h2 className="m-0 text-base font-semibold">Protect your backups</h2><p className="mt-2 mb-4 text-base leading-relaxed text-mm-muted">Keep JSON and CSV exports in a private location. Anyone who obtains an unprotected export may be able to read the financial information it contains.</p><Link href="/settings" className="mm-focus inline-flex min-h-[44px] items-center rounded-mm-control border border-solid border-mm-control-border px-4 text-sm font-semibold text-mm-primary">Open Settings</Link></Card>
  </div>;
}
