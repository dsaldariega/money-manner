import test from "node:test";import {strict as assert} from "node:assert";import {budgetWindow,budgetSpent} from "../budget";
test("monthly budget windows agree before the next anchored cycle begins",()=>{
 const budget={account_id:"cash",category:"Groceries",period:"monthly" as const,start_date:"2026-01-31",end_date:null};
 const window=budgetWindow(budget,"2026-03-15");
 assert.deepEqual(window,{start:"2026-02-28",end:"2026-03-30",state:"active"});
 assert.equal(budgetSpent(budget,window,[{account_id:"cash",category:"groceries",transaction_type:"expense",transaction_date:"2026-03-01",amount:10.1},{account_id:"cash",category:"Groceries",transaction_type:"expense",transaction_date:"2026-03-02",amount:0.2}],"PHP"),10.3);
});
