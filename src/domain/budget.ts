import {isLoanFinancingEntry,localLedgerDate} from "./ledger-kind";
import {sumCurrencyAmounts} from "./currency";
type Budget={account_id:string;category:string;period:"weekly"|"monthly"|"yearly"|"custom";start_date:string;end_date:string|null};
type Entry={id?:string;account_id:string;category:string|null;transaction_type:string;transaction_date:string;amount:number;deletedAt?:string};
const parseDate = (value: string) => {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const dateString = (value: Date) =>
  [
    value.getUTCFullYear(),
    String(value.getUTCMonth() + 1).padStart(2, "0"),
    String(value.getUTCDate()).padStart(2, "0"),
  ].join("-");
const addDays = (value: Date, days: number) =>
  new Date(
    Date.UTC(
      value.getUTCFullYear(),
      value.getUTCMonth(),
      value.getUTCDate() + days,
    ),
  );
const monthDate = (year: number, month: number, day: number) =>
  new Date(
    Date.UTC(
      year,
      month,
      Math.min(day, new Date(Date.UTC(year, month + 1, 0)).getUTCDate()),
    ),
  );
const yearDate = (year: number, month: number, day: number) =>
  monthDate(year, month, day);

export function budgetWindow(budget: Pick<Budget,"start_date"|"end_date"|"period">, todayValue:string) {
  const anchor = parseDate(budget.start_date);
  const current = parseDate(todayValue);
  if (current < anchor)
    return {
      start: budget.start_date,
      end: budget.end_date ?? budget.start_date,
      state: "upcoming" as const,
    };
  const expired = Boolean(
    budget.end_date && current > parseDate(budget.end_date),
  );
  const reference = expired ? parseDate(budget.end_date!) : current;
  if (budget.period === "custom")
    return {
      start: budget.start_date,
      end: budget.end_date ?? budget.start_date,
      state: expired ? ("ended" as const) : ("active" as const),
    };
  let start = anchor;
  let end = anchor;
  if (budget.period === "weekly") {
    const elapsed = Math.floor(
      (reference.getTime() - anchor.getTime()) / 86400000,
    );
    start = addDays(anchor, Math.floor(elapsed / 7) * 7);
    end = addDays(start, 6);
  } else if (budget.period === "monthly") {
    const months =
      (reference.getUTCFullYear() - anchor.getUTCFullYear()) * 12 +
      reference.getUTCMonth() -
      anchor.getUTCMonth();
    const candidate = monthDate(
      anchor.getUTCFullYear(),
      anchor.getUTCMonth() + months,
      anchor.getUTCDate(),
    );
    start =
      candidate > reference
        ? monthDate(
            anchor.getUTCFullYear(),
            anchor.getUTCMonth() + months - 1,
            anchor.getUTCDate(),
          )
        : candidate;
    end = addDays(
      monthDate(
        start.getUTCFullYear(),
        start.getUTCMonth() + 1,
        anchor.getUTCDate(),
      ),
      -1,
    );
  } else {
    const years = reference.getUTCFullYear() - anchor.getUTCFullYear();
    const candidate = yearDate(
      anchor.getUTCFullYear() + years,
      anchor.getUTCMonth(),
      anchor.getUTCDate(),
    );
    start =
      candidate > reference
        ? yearDate(
            anchor.getUTCFullYear() + years - 1,
            anchor.getUTCMonth(),
            anchor.getUTCDate(),
          )
        : candidate;
    end = addDays(
      yearDate(
        start.getUTCFullYear() + 1,
        anchor.getUTCMonth(),
        anchor.getUTCDate(),
      ),
      -1,
    );
  }
  if (budget.end_date && end > parseDate(budget.end_date))
    end = parseDate(budget.end_date);
  return {
    start: dateString(start),
    end: dateString(end),
    state: expired ? ("ended" as const) : ("active" as const),
  };
}

export function budgetSpent(budget:Budget,window:ReturnType<typeof budgetWindow>,entries:readonly Entry[],currency:string,asOf=localLedgerDate()):number {
 if(window.state==="upcoming")return 0;
 return sumCurrencyAmounts(entries.filter(e=>!e.deletedAt&&(!e.id||!isLoanFinancingEntry(e.id))&&e.transaction_type==="expense"&&e.account_id===budget.account_id&&e.category?.trim().toLowerCase()===budget.category.trim().toLowerCase()&&e.transaction_date>=window.start&&e.transaction_date<=window.end&&e.transaction_date<=asOf).map(e=>Number(e.amount)),currency);
}
