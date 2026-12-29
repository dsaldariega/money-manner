import {budgetWindow,budgetSpent} from "@/domain/budget";
import {formatCurrency} from "@/domain/currency";

export type AppNotification = {
  id: string;
  type: "budget" | "goal" | "subscription";
  severity: "info" | "warning" | "error" | "success";
  title: string;
  message: string;
  href: string;
  createdAt: string;
};

type Account = { id: string; currency?: string };
type Budget = {
  id: string; name: string; category: string; account_id: string;
  amount: number; period: "weekly" | "monthly" | "yearly" | "custom";
  start_date: string; end_date: string | null;
};
type Expense = {
  id?:string;deletedAt?:string;
  account_id: string; category: string | null; amount: number;
  transaction_date: string; transaction_type: string;
};
type Goal = { id: string; name: string; target_amount: number; current_amount: number; status: string };
type Subscription = {
  id: string; name: string; amount: number; next_billing_date: string;
  is_active: boolean; account_id: string;
};

const localDateOnly = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
const parseDate = (value: string) => new Date(`${value}T00:00:00.000Z`);
const dayDiff = (a: Date, b: Date) => Math.floor((b.getTime() - a.getTime()) / 86400000);
const money = (value:number,currency="PHP")=>formatCurrency(value,currency);

export function buildNotifications(data: {
  accounts: Account[];
  budgets: Budget[];
  expenses: Expense[];
  goals: Goal[];
  subscriptions: Subscription[];
}): AppNotification[] {
  const today = parseDate(localDateOnly(new Date()));
  const currencyByAccount = new Map(data.accounts.map(account => [account.id, account.currency ?? "PHP"]));
  const notifications: AppNotification[] = [];
  const expensesByAccount=new Map<string,Expense[]>();
  for(const expense of data.expenses){const rows=expensesByAccount.get(expense.account_id);if(rows)rows.push(expense);else expensesByAccount.set(expense.account_id,[expense]);}

  for (const budget of data.budgets) {
    const range=budgetWindow(budget,today.toISOString().slice(0,10));
    if(range.state!=="active")continue;
    const spent=budgetSpent(budget,range,expensesByAccount.get(budget.account_id)??[],currencyByAccount.get(budget.account_id)??"PHP",localDateOnly(new Date()));
    const percent = Number(budget.amount) > 0 ? spent / Number(budget.amount) * 100 : 0;
    if (percent < 80) continue;
    const exceeded = percent > 100;
    notifications.push({
      id: `budget:${budget.id}:${range.start}`,
      type: "budget",
      severity: exceeded ? "error" : "warning",
      title: exceeded ? "Budget limit exceeded" : percent>=100?"Budget limit reached":"Budget getting close",
      message: `${budget.name}: you've used ${Math.round(percent)}% of your ${money(Number(budget.amount), currencyByAccount.get(budget.account_id))} budget (${money(spent, currencyByAccount.get(budget.account_id))} spent).`,
      href: "/budgets",
      createdAt: new Date().toISOString(),
    });
  }

  for (const goal of data.goals) {
    if (goal.status === "paused" || Number(goal.target_amount) <= 0) continue;
    const percent = Number(goal.current_amount) / Number(goal.target_amount) * 100;
    const milestone = [100, 75, 50, 25].find(value => percent >= value);
    if (!milestone) continue;
    notifications.push({
      id: `goal:${goal.id}:${milestone}`,
      type: "goal",
      severity: milestone === 100 ? "success" : "info",
      title: milestone === 100 ? "Savings goal reached!" : `You're ${milestone}% of the way there`,
      message: `${goal.name} has reached ${Math.min(100, Math.round(percent))}% of its target. Keep up the great work!`,
      href: "/goals",
      createdAt: new Date().toISOString(),
    });
  }

  for (const subscription of data.subscriptions) {
    if (!subscription.is_active || !subscription.next_billing_date) continue;
    const due = parseDate(subscription.next_billing_date);
    const days = dayDiff(today, due);
    if (days > 7) continue;
    const overdue = days < 0;
    notifications.push({
      id: `subscription:${subscription.id}:${subscription.next_billing_date}`,
      type: "subscription",
      severity: overdue || days === 0 ? "warning" : "info",
      title: overdue ? "Subscription payment overdue" : days === 0 ? "Subscription due today" : "Upcoming subscription payment",
      message: `${subscription.name} (${money(Number(subscription.amount), currencyByAccount.get(subscription.account_id))}) is ${overdue ? `${Math.abs(days)} day${days === -1 ? "" : "s"} overdue` : days === 0 ? "due today" : `due in ${days} day${days === 1 ? "" : "s"}`}.`,
      href: "/subscriptions",
      createdAt: new Date().toISOString(),
    });
  }

  return notifications.sort((a, b) => {
    const severity = { error: 0, warning: 1, info: 2, success: 3 };
    return severity[a.severity] - severity[b.severity];
  });
}
