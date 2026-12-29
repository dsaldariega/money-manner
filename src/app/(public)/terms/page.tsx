import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Terms of Use" };

const sections = [
  {
    title: "1. Purpose of MoneyManner",
    paragraphs: [
      "MoneyManner is a personal finance management tool for tracking accounts, transactions, budgets, savings goals, loans, subscriptions and recurring schedules. It is an organizer, not a bank, lender, payment processor or financial institution.",
      "The application does not connect to bank accounts, execute financial transactions or provide personalized financial, investment, tax or legal advice. Use the information it displays as a reference and verify important calculations and decisions independently."
    ],
  },
  {
    title: "2. Responsible use",
    paragraphs: [
      "Use MoneyManner for lawful purposes and only with financial information you are authorized to manage. Do not attempt to disrupt the application or its hosting services, access other people's information without permission, or use the application to facilitate fraud.",
      "You remain responsible for the accuracy of the records you enter and for reviewing balances, schedules, reports and financial commitments before relying on them."
    ],
  },
  {
    title: "3. Local records and backups",
    paragraphs: [
      "MoneyManner stores financial records in your browser's local IndexedDB storage. Clearing site data, changing browser profiles or domains, or losing access to a device may make those records unavailable.",
      "You are responsible for regularly exporting and securely retaining your backups, especially before replacing records, moving to another device or changing the application address. Exported files can contain sensitive financial information and are not encrypted by MoneyManner.",
      "Demo Space is intended for practice with fictional records. Sample data and changes in the demo are separate from personal records; resetting the demo replaces only sample records.",
      "Review the contents and source of any backup before restoring it. A full JSON restore replaces the existing local workspace."
    ],
  },
  {
    title: "4. Optional external services",
    paragraphs: [
      "Optional Google Drive backups use Google's authorization and storage services. Their availability, permissions and handling of data are subject to the relevant service provider's terms and policies.",
      "The application is hosted online and may use Vercel Web Analytics in production. See the Privacy Policy for details and available privacy preferences."
    ],
  },
  {
    title: "5. Availability and accuracy",
    paragraphs: [
      "MoneyManner may be updated, interrupted or unavailable, and its features may change. Errors in records, calculations, software or external services are possible. The application is provided as available, without a guarantee of uninterrupted operation or error-free results.",
      "Do not rely on MoneyManner as the sole record of important financial obligations. Retain independent records, review outputs and keep backups. Nothing in these terms excludes rights or responsibilities that cannot lawfully be excluded."
    ],
  },
  {
    title: "6. Changes to these terms",
    paragraphs: [
      "These terms may be updated to reflect changes to MoneyManner. The current version will be available from the application footer, with its last-updated date."
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-6 @3xl:gap-8">
      <PageHeader title="Terms of Use" description="Understand the intended use, responsibilities and limitations of MoneyManner."/>
      <Card><p className="m-0 text-base leading-7 text-mm-muted"><strong>Last updated: December 29, 2026.</strong> These terms describe the conditions for using MoneyManner as a local-first personal finance application.</p></Card>
      <div className="grid gap-4">
        {sections.map(section=>(
          <Card key={section.title}>
            <h2 className="mt-0 mb-4 text-xl font-semibold tracking-tight">{section.title}</h2>
            <div className="flex flex-col gap-3">
              {section.paragraphs.map(paragraph=><p key={paragraph} className="m-0 text-base leading-relaxed text-mm-muted">{paragraph}</p>)}
            </div>
          </Card>
        ))}
      </div>
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div><h2 className="m-0 text-base font-semibold">Your information and privacy</h2><p className="mt-1 mb-0 text-sm text-mm-muted">Learn how records are stored, how optional services work, and how to manage your data.</p></div>
        <Link href="/privacy" className="mm-focus inline-flex min-h-11 items-center rounded-mm-control border border-solid border-mm-control-border px-4 text-sm font-semibold text-mm-primary transition-colors hover:bg-mm-hover">Read Privacy Policy</Link>
      </Card>
    </div>
  );
}
