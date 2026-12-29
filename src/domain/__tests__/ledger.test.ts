import test from "node:test";import {strict as assert} from "node:assert";import {accountBalance} from "../ledger";import {assertCurrencyAmount,sumCurrencyAmounts} from "../currency";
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
