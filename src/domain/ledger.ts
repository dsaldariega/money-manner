import {localLedgerDate} from "./ledger-kind";
import {sumCurrencyAmounts} from "./currency";
type Account={id:string;currency:string;opening_balance:number};
type Entry={account_id:string;transaction_type:"income"|"expense"|"transfer";transfer_direction:"in"|"out"|null;amount:number;deletedAt?:string;transaction_date?:string};
/** All live ledger rows contribute once, including generated expenses and transfer legs. */
export function accountBalance(account:Account,entries:readonly Entry[],asOf=localLedgerDate()):number {
 return sumCurrencyAmounts([Number(account.opening_balance),...entries.filter(t=>!t.deletedAt&&t.account_id===account.id&&(!t.transaction_date||t.transaction_date<=asOf)).map(t=>(t.transaction_type==="income"||(t.transaction_type==="transfer"&&t.transfer_direction==="in")?1:-1)*Number(t.amount))],account.currency);
}

/** Compute account balances with one pass to group entries; never mutate caller data. */
export function accountBalancesById(accounts:readonly Account[],entries:readonly Entry[],asOf=localLedgerDate()):Map<string,number> {
 const byAccount=new Map<string,Entry[]>();
 for(const row of entries){
  const items=byAccount.get(row.account_id);
  if(items)items.push(row);else byAccount.set(row.account_id,[row]);
 }
 return new Map(accounts.map(account=>[account.id,accountBalance(account,byAccount.get(account.id)??[],asOf)]));
}
