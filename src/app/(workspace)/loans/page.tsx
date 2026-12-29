import { Metadata } from "next";
import { LoansView } from "@/features/loans/loans-view";

export const metadata: Metadata = { title: "Loans" };

export default function LoansPage() {
  return <LoansView />;
}
