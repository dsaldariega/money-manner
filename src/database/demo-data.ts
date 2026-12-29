import {createDemoDatabase,type AccountRecord,type TransactionRecord,type LoanRecord,type LoanPaymentRecord,type SubscriptionRecord,type SubscriptionPaymentRecord,type GoalRecord,type GoalContributionRecord,type RecurringRuleRecord,type BudgetRecord,type ActivityRecord,type CategoryRecord} from "./local-database";
import {DEFAULT_CATEGORIES} from "@/domain/categories";
import {isDemoSize,type DemoSize} from "@/lib/demo-size";

const MARKER="demoSeedVersion";
const dayKey=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const shift=(d:Date,days:number)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+days,12);
const monthDay=(d:Date,offset:number,day:number)=>new Date(d.getFullYear(),d.getMonth()+offset,day,12);
const stamp=(id:string,date:string)=>({id,createdAt:date+"T12:00:00.000Z",updatedAt:date+"T12:00:00.000Z"});
const catId=(type:string,name:string)=>"demo-category-"+type+"-"+encodeURIComponent(name.toLowerCase());

export function buildDemoData(now=new Date(),size:DemoSize=750){
 if(!isDemoSize(size))throw new Error("Choose a supported demo size.");
 const today=dayKey(now),start=monthDay(now,-11,1),first=dayKey(start);
 const accounts:AccountRecord[]=[
  {...stamp("demo-cash",first),name:"Cash Wallet",account_type:"cash",currency:"PHP",opening_balance:3500,is_archived:false},
  {...stamp("demo-bank",first),name:"Payroll Bank",account_type:"bank",currency:"PHP",opening_balance:18000,is_archived:false},
  {...stamp("demo-wallet",first),name:"Digital Wallet",account_type:"e_wallet",currency:"PHP",opening_balance:2000,is_archived:false},
  {...stamp("demo-savings",first),name:"Savings Account",account_type:"bank",currency:"PHP",opening_balance:10000,is_archived:false}
 ];
 const categories:CategoryRecord[]=Object.entries(DEFAULT_CATEGORIES).flatMap(([type,names])=>names.map(name=>({...stamp(catId(type,name),first),name,type:type as "income"|"expense",icon:null,color:null,is_system:true})));
 const transactions:TransactionRecord[]=[],activity:ActivityRecord[]=[];
 function tx(id:string,account_id:string,transaction_type:"income"|"expense",amount:number,category:string,description:string,date:string,extra:Partial<TransactionRecord>={}){
  transactions.push({...stamp(id,date),account_id,transaction_type,amount,category,description,transaction_date:date,transfer_group_id:null,transfer_direction:null,...extra});
 }
 function log(id:string,action:string,entity_type:string,entity_id:string,date:string,details:Record<string,unknown>={}){
  activity.push({...stamp(id,date),action,entity_type,entity_id,details,created_at:date+"T12:00:00.000Z"});
 }
 function transfer(id:string,from:string,to:string,amount:number,date:string){
  for(const [account_id,direction] of [[from,"out"],[to,"in"]] as const)transactions.push({...stamp(id+"-"+direction,date),account_id,transaction_type:"transfer",amount,category:null,description:"Transfer between accounts",transaction_date:date,transfer_group_id:id,transfer_direction:direction});
 }
 const expenses=[["Food & dining","Lunch",180],["Transportation","Commute",85],["Groceries","Weekly groceries",1200],["Personal care","Essentials",260],["Entertainment","Weekend outing",350],["Shopping","Household supplies",420]] as const;
 for(let d=start,i=0;dayKey(d)<=today;d=shift(d,1),i++){
  const date=dayKey(d),[cat,label,amount]=expenses[i%expenses.length];
  tx("demo-daily-"+i,"demo-cash","expense",cat==="Groceries"?amount:amount+(i%5)*15,cat,label,date);
  if(i%2===0)tx("demo-evening-"+i,"demo-wallet","expense",90+(i%9)*20,"Food & dining","Snack or dinner",date);
 }
 const goals:GoalRecord[]=[
  {...stamp("demo-emergency",first),user_id:"local",account_id:"demo-bank",name:"Emergency fund",target_amount:80000,current_amount:5000,target_date:dayKey(monthDay(now,8,25)),status:"active"},
  {...stamp("demo-trip",first),user_id:"local",account_id:"demo-bank",name:"Cebu weekend trip",target_amount:10000,current_amount:10000,target_date:dayKey(monthDay(now,1,15)),status:"completed"}
 ];
 const contributions:GoalContributionRecord[]=[],subscriptionPayments:SubscriptionPaymentRecord[]=[];
 const subDefs=[{id:"demo-streaming",name:"Streaming service",amount:399,day:5},{id:"demo-internet",name:"Home internet",amount:1499,day:12}];
 const subscriptions:SubscriptionRecord[]=subDefs.map(s=>({...stamp(s.id,first),user_id:"local",account_id:"demo-wallet",name:s.name,amount:s.amount,billing_frequency:"monthly",billing_anchor_day:s.day,next_billing_date:dayKey(monthDay(now,now.getDate()>=s.day?1:0,s.day)),category:"Bills & utilities",notes:"Sample monthly bill",is_active:true}));
 const recurring:RecurringRuleRecord[]=[{...stamp("demo-salary",first),name:"Monthly salary",type:"income",amount:42000,account_id:"demo-bank",category_id:catId("income","Salary"),frequency:"monthly",interval_count:1,start_date:dayKey(monthDay(now,-11,1)),next_occurrence_date:dayKey(monthDay(now,1,1)),end_date:null,is_active:true,notes:"Sample recurring income"}];
 for(let m=-11;m<=0;m++){
  const date=dayKey(monthDay(now,m,1)),salary=recurring[0];
  tx("recurring-"+salary.id+"-"+date,"demo-bank","income",salary.amount,"Salary","Monthly salary",date,{recurring_rule_id:salary.id,recurring_occurrence_date:date});
  transfer("demo-cash-topup-"+m,"demo-bank","demo-cash",12500,date);
  transfer("demo-wallet-topup-"+m,"demo-bank","demo-wallet",5000,date);
  tx("demo-rent-"+m,"demo-bank","expense",8500,"Housing","Monthly rent",date);
  const contributionDate=dayKey(monthDay(now,m,15));
  if(contributionDate<=today){const id="demo-contribution-"+m;contributions.push({...stamp(id,contributionDate),goal_id:"demo-emergency",amount:2500,contributed_at:contributionDate,note:"Monthly savings"});tx("goal-contribution-"+id,"demo-bank","expense",2500,"Savings","Savings goal: Emergency fund",contributionDate);}
  for(const sub of subDefs){const paid=dayKey(monthDay(now,m,sub.day));if(paid>today)continue;const id="demo-payment-"+sub.id+"-"+m;subscriptionPayments.push({...stamp(id,paid),user_id:"local",subscription_id:sub.id,amount:sub.amount,billing_date:paid,paid_date:paid,notes:null});tx("subscription-payment-"+id,"demo-wallet","expense",sub.amount,"Bills & utilities","Subscription payment: "+sub.name,paid);}
  log("demo-salary-log-"+m,"recurring.entries_generated","recurring",salary.id,date,{generated_count:1});
 }
 const loanStart=dayKey(monthDay(now,-4,1));
 const loans:LoanRecord[]=[{...stamp("demo-loan",loanStart),user_id:"local",account_id:"demo-bank",category:"personal_cash",name:"Home improvement loan",principal_amount:20000,monthly_interest_rate:0,interest_type:"reducing_balance",term_months:10,start_date:loanStart,due_date:dayKey(monthDay(now,6,1)),notes:"Interest-free example",status:"active",ledger_enabled:true}];
 tx("loan-disbursement-demo-loan","demo-bank","income",20000,"Loan proceeds","Loan proceeds: Home improvement loan",loanStart);
 const loanPayments:LoanPaymentRecord[]=[];
 for(let m=-3;m<=0;m++){const date=dayKey(monthDay(now,m,1)),id="demo-loan-payment-"+m;loanPayments.push({...stamp(id,date),user_id:"local",loan_id:"demo-loan",amount:2000,principal_paid:2000,interest_paid:0,payment_date:date,notes:null,allocation_method:"automatic"});tx("loan-principal-"+id,"demo-bank","expense",2000,"Loan principal repayment","Loan principal repayment: Home improvement loan",date);log("demo-loan-log-"+m,"loan.payment_recorded","loan","demo-loan",date,{amount:2000});}
 const budgets:BudgetRecord[]=[{id:"demo-food-budget",name:"Dining budget",category:"Food & dining",amount:6500,account_id:"demo-cash"},{id:"demo-grocery-budget",name:"Grocery budget",category:"Groceries",amount:6000,account_id:"demo-cash"},{id:"demo-transport-budget",name:"Commute budget",category:"Transportation",amount:2500,account_id:"demo-cash"}].map(b=>({...stamp(b.id,first),...b,user_id:"local",period:"monthly" as const,start_date:first,end_date:null}));
 // Keep all linked financial records and transfers intact; fill the remaining
 // ledger rows with deterministic fictional ordinary income/expenses.
 const days=Math.floor((Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())-Date.UTC(start.getFullYear(),start.getMonth(),start.getDate()))/86400000)+1;
 if(transactions.length>size)throw new Error("Demo baseline exceeds the selected size.");
 for(let i=0;transactions.length<size;i++){
  const pair=Math.floor(i/2),date=dayKey(shift(start,(pair*37)%days)),account=accounts[pair%accounts.length].id;
  const amount=40+(pair%41)*5;
  if(i%2===0)tx("demo-extra-"+i,account,"income",amount+30,"Other income","Sample side income "+(pair+1),date);
  else {const [category,label]=expenses[pair%expenses.length];tx("demo-extra-"+i,account,"expense",amount,category,label+" (sample "+(pair+1)+")",date);}
 }
 log("demo-created","data.sample_generated","workspace","demo",today,{transactions:transactions.length});
 return {accounts,categories,transactions,budgets,goals,contributions,loans,loanPayments,subscriptions,subscriptionPayments,recurring,activity};
}

export async function getDemoInfo(){
 const db=createDemoDatabase();
 try{return await db.transaction("r",db.settings,db.transactions,async()=>{
  const marker=await db.settings.get(MARKER);
  return marker?{transactions:await db.transactions.filter(row=>!row.deletedAt).count(),size:(await db.settings.get("demoSeedSize"))?.value}:null;
 });}finally{db.close();}
}
/** Seed or reset only the isolated sample database in one transaction. */
export async function generateDemoData(reset=false,now=new Date(),size:DemoSize=750){
 if(!isDemoSize(size))throw new Error("Choose a supported demo size.");
 const db=createDemoDatabase();
 try{
  return await db.transaction("rw",db.tables,async()=>{
   if(!reset&&await db.settings.get(MARKER))return {generated:false,transactions:await db.transactions.count()};
   const data=buildDemoData(now,size);
   for(const table of db.tables)await table.clear();
   await db.accounts.bulkAdd(data.accounts);await db.categories.bulkAdd(data.categories);await db.transactions.bulkAdd(data.transactions);
   await db.budgets.bulkAdd(data.budgets);await db.goals.bulkAdd(data.goals);await db.goal_contributions.bulkAdd(data.contributions);
   await db.loans.bulkAdd(data.loans);await db.loanPayments.bulkAdd(data.loanPayments);await db.subscriptions.bulkAdd(data.subscriptions);await db.subscriptionPayments.bulkAdd(data.subscriptionPayments);
   await db.recurring_rules.bulkAdd(data.recurring);await db.activity.bulkAdd(data.activity);
   const date=dayKey(now);
   await db.settings.bulkAdd([{...stamp(MARKER,date),key:MARKER,value:1},{...stamp("demoSeedSize",date),key:"demoSeedSize",value:size},{...stamp("defaultCurrency",date),key:"defaultCurrency",value:"PHP"}]);
   return {generated:true,transactions:data.transactions.length};
  });
 }finally{db.close();}
}
