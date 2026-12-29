import test from "node:test";import {strict as assert} from "node:assert";import {accountBalance,accountBalancesById} from "../ledger";import {assertCurrencyAmount,sumCurrencyAmounts} from "../currency";
test("account ledger includes linked expense and transfer legs with exact minor units",()=>{
 const account={id:"cash",currency:"PHP",opening_balance:10.1};
 assert.equal(accountBalance(account,[{account_id:"cash",transaction_type:"income",amount:0.2,transfer_direction:null},{account_id:"cash",transaction_type:"expense",amount:1,transfer_direction:null},{account_id:"cash",transaction_type:"transfer",amount:0.3,transfer_direction:"in"}]),9.6);
 assert.equal(sumCurrencyAmounts([0.1,0.2],"PHP"),0.3);
 assert.throws(()=>assertCurrencyAmount(1.5,"JPY"),/decimal places/);
 assert.doesNotThrow(()=>assertCurrencyAmount(1.234,"KWD"));
});

test("planned income and expense are excluded until their date",()=>{
 const account={id:"cash",currency:"PHP",opening_balance:100};
 const rows=[{account_id:"cash",transaction_type:"expense" as const,amount:20,transfer_direction:null,transaction_date:"2026-12-10"},{account_id:"cash",transaction_type:"income" as const,amount:50,transfer_direction:null,transaction_date:"2026-12-11"}];
 assert.equal(accountBalance(account,rows,"2026-12-10"),80);
 assert.equal(accountBalance(account,rows,"2026-12-11"),130);
});

test("grouped balances preserve account separation, transfer legs and the actual-date cutoff",()=>{
 const accounts=[{id:"cash",currency:"PHP",opening_balance:100},{id:"bank",currency:"PHP",opening_balance:50},{id:"empty",currency:"JPY",opening_balance:10}];
 const entries=[
  {account_id:"cash",transaction_type:"transfer" as const,transfer_direction:"out" as const,amount:20,transaction_date:"2026-12-10"},
  {account_id:"bank",transaction_type:"transfer" as const,transfer_direction:"in" as const,amount:20,transaction_date:"2026-12-10"},
  {account_id:"bank",transaction_type:"expense" as const,transfer_direction:null,amount:5,transaction_date:"2026-12-11"},
  {account_id:"cash",transaction_type:"expense" as const,transfer_direction:null,amount:30,transaction_date:"2026-12-10",deletedAt:"2026-12-10T12:00:00Z"}
 ];
 const before=structuredClone(entries);
 assert.deepEqual([...accountBalancesById(accounts,entries,"2026-12-10")],[["cash",80],["bank",70],["empty",10]]);
 assert.deepEqual([...accountBalancesById(accounts,entries,"2026-12-11")],[["cash",80],["bank",65],["empty",10]]);
 assert.deepEqual(entries,before);
});
