import { ArrowLeftRight, CalendarClock, ChartNoAxesCombined, ChartPie, LayoutDashboard, PiggyBank, RefreshCw, TrendingUp, Wallet } from "lucide-react";

/** Visual groups only: every destination remains a direct navigation link. */
export const navGroups = [
  {label:"Overview",items:[
    {label:"Dashboard",href:"/",icon:LayoutDashboard},
    {label:"Reports",href:"/reports",icon:ChartNoAxesCombined},
  ]},
  {label:"Manage money",items:[
    {label:"Accounts",href:"/accounts",icon:Wallet},
    {label:"Transactions",href:"/transactions",icon:ArrowLeftRight},
  ]},
  {label:"Plan ahead",items:[
    {label:"Budgets",href:"/budgets",icon:ChartPie},
    {label:"Savings Goals",href:"/goals",icon:PiggyBank},
  ]},
  {label:"Commitments",items:[
    {label:"Loans",href:"/loans",icon:TrendingUp},
    {label:"Subscriptions",href:"/subscriptions",icon:CalendarClock},
    {label:"Recurring Entries",href:"/recurring",icon:RefreshCw},
  ]},
];

export const navItems = navGroups.flatMap(group=>group.items);

export function navigationLabel(href:string){
  return navItems.find(item=>item.href===href)?.label??({"/settings":"Settings","/activity":"Activity Log","/privacy":"Privacy Policy","/terms":"Terms of Use","/about":"About & Help"} as Record<string,string>)[href]??"page";
}
