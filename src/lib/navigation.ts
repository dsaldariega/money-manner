import { ArrowLeftRight, CalendarClock, ChartNoAxesCombined, ChartPie, LayoutDashboard, PiggyBank, RefreshCw, TrendingUp, Wallet } from "lucide-react";

export const navItems = [
  {label:"Dashboard",href:"/",icon:LayoutDashboard},
  {label:"Accounts",href:"/accounts",icon:Wallet},
  {label:"Transactions",href:"/transactions",icon:ArrowLeftRight},
  {label:"Budgets",href:"/budgets",icon:ChartPie},
  {label:"Savings Goals",href:"/goals",icon:PiggyBank},
  {label:"Loans",href:"/loans",icon:TrendingUp},
  {label:"Subscriptions",href:"/subscriptions",icon:CalendarClock},
  {label:"Recurring",href:"/recurring",icon:RefreshCw},
  {label:"Reports",href:"/reports",icon:ChartNoAxesCombined},
];
export function navigationLabel(href:string){return navItems.find(item=>item.href===href)?.label??({"/settings":"Settings","/privacy":"Privacy Policy","/terms":"Terms of Use","/about":"About & Help"} as Record<string,string>)[href]??"page";}
