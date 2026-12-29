"use client";
import {useEffect,useState} from "react";
import {buildNotifications,type AppNotification} from "@/lib/notifications";
import {calculateGoalSavedAmount} from "@/domain/goal";
import { listLocalBudgetExpenses } from "@/database";
import { listLocalAccounts, listLocalBudgets, listLocalGoals, listLocalSubscriptions, listLocalGoalContributions } from "@/database/view-queries";
export function useNotifications(){
  const [notifications,setNotifications]=useState<AppNotification[]>([]);
  const [dismissedIds,setDismissedIds]=useState<string[]>([]);
  const [notificationsLoading,setNotificationsLoading]=useState(true);
  const [notificationsError,setNotificationsError]=useState(false);
  const [retryKey,setRetryKey]=useState(0);
  useEffect(() => {
    let active = true;
    let debounceTimer: ReturnType<typeof setTimeout> | undefined;
    let sequence=0;

    const loadNotifications = async () => {
      const request=++sequence;
      try {
        const [accounts, budgets, goals, subscriptions, contributions] = await Promise.all([
          listLocalAccounts(),
          listLocalBudgets(),
          listLocalGoals(),
          listLocalSubscriptions(),
          listLocalGoalContributions(),
        ]);
        if (!active||request!==sequence) return;
        const transactions=await listLocalBudgetExpenses(budgets);
        if (!active||request!==sequence) return;
        const contributionsByGoal=new Map<string,typeof contributions>();
        for(const item of contributions){const rows=contributionsByGoal.get(item.goal_id);if(rows)rows.push(item);else contributionsByGoal.set(item.goal_id,[item]);}
        const currencyByAccount=new Map(accounts.map(account=>[account.id,account.currency]));
        setNotifications(buildNotifications({
          accounts: accounts.map((account) => ({ id: account.id, currency: account.currency })),
          budgets,
          expenses: transactions.filter((transaction) => transaction.transaction_type === "expense"),
          goals:goals.map(goal=>({...goal,current_amount:calculateGoalSavedAmount(goal.current_amount,contributionsByGoal.get(goal.id)??[],currencyByAccount.get(goal.account_id)??"PHP")})),
          subscriptions,
        }));
        setNotificationsError(false);
      } catch (error) {
        if (active&&request===sequence) {
          console.error("Unable to load local notifications:", error);
          setNotifications([]);
          setNotificationsError(true);
        }
      } finally {
        if (active&&request===sequence) setNotificationsLoading(false);
      }
    };

    const handleDataChanged = () => {
      // Invalidate an already-running request immediately, not after the debounce delay.
      sequence++;
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => void loadNotifications(), 180);
    };

    void loadNotifications();
    window.addEventListener("budgetnest:data-changed", handleDataChanged);
    window.addEventListener("focus",handleDataChanged);
    return () => {
      active = false;
      if (debounceTimer) clearTimeout(debounceTimer);
      window.removeEventListener("budgetnest:data-changed", handleDataChanged);
      window.removeEventListener("focus",handleDataChanged);
    };
  }, [retryKey]);

  const retryNotifications=()=>{
    setNotificationsError(false);
    setNotificationsLoading(true);
    setRetryKey(current=>current+1);
  };

  const visibleNotifications = notifications.filter(
    (item) => !dismissedIds.includes(item.id),
  );
  const dismissNotification = (id: string) =>
    setDismissedIds((current) => [...current, id]);
  const dismissAllNotifications = () =>
    setDismissedIds((current) => [
      ...current,
      ...visibleNotifications.map((item) => item.id),
    ]);


  return {visibleNotifications,notificationsLoading,notificationsError,retryNotifications,dismissNotification,dismissAllNotifications};
}
