/** Workspace-scoped display reads. Repositories remain the uncached source of truth. */
import * as raw from "./repository";
import {readWorkspaceQuery} from "./read-cache";
export function listLocalAccounts(...args:Parameters<typeof raw.listLocalAccounts>){return readWorkspaceQuery("accounts:"+JSON.stringify(args),()=>raw.listLocalAccounts(...args));}
export function listLocalTransactions(...args:Parameters<typeof raw.listLocalTransactions>){return readWorkspaceQuery("transactions:"+JSON.stringify(args),()=>raw.listLocalTransactions(...args));}
export function listLocalBudgets(...args:Parameters<typeof raw.listLocalBudgets>){return readWorkspaceQuery("budgets:"+JSON.stringify(args),()=>raw.listLocalBudgets(...args));}
export function listLocalGoals(...args:Parameters<typeof raw.listLocalGoals>){return readWorkspaceQuery("goals:"+JSON.stringify(args),()=>raw.listLocalGoals(...args));}
export function listLocalGoalContributions(...args:Parameters<typeof raw.listLocalGoalContributions>){return readWorkspaceQuery("goal-contributions:"+JSON.stringify(args),()=>raw.listLocalGoalContributions(...args));}
export function listLocalLoans(...args:Parameters<typeof raw.listLocalLoans>){return readWorkspaceQuery("loans:"+JSON.stringify(args),()=>raw.listLocalLoans(...args));}
export function listLocalLoanPayments(...args:Parameters<typeof raw.listLocalLoanPayments>){return readWorkspaceQuery("loan-payments:"+JSON.stringify(args),()=>raw.listLocalLoanPayments(...args));}
export function listLocalSubscriptions(...args:Parameters<typeof raw.listLocalSubscriptions>){return readWorkspaceQuery("subscriptions:"+JSON.stringify(args),()=>raw.listLocalSubscriptions(...args));}
export function listLocalSubscriptionPayments(...args:Parameters<typeof raw.listLocalSubscriptionPayments>){return readWorkspaceQuery("subscription-payments:"+JSON.stringify(args),()=>raw.listLocalSubscriptionPayments(...args));}
export function listLocalRecurringRules(...args:Parameters<typeof raw.listLocalRecurringRules>){return readWorkspaceQuery("recurring-rules:"+JSON.stringify(args),()=>raw.listLocalRecurringRules(...args));}
export function listLocalCategories(...args:Parameters<typeof raw.listLocalCategories>){return readWorkspaceQuery("categories:"+JSON.stringify(args),()=>raw.listLocalCategories(...args));}
