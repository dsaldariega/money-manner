import {localLedgerDate} from "./ledger-kind";
import {sumCurrencyAmounts} from "./currency";
type Account={id:string;currency:string;opening_balance:number};
type Entry={account_id:string;transaction_type:"income"|"expense"|"transfer";transfer_direction:"in"|"out"|null;amount:number;deletedAt?:string;transaction_date?:string};
/** All live ledger rows contribute once, including generated expenses and transfer legs. */
export function accountBalance(account:Account,entries:readonly Entry[],asOf=localLedgerDate()):number {
 return sumCurrencyAmounts([Number(account.opening_balance),...entries.filter(t=>!t.deletedAt&&t.account_id===account.id&&(!t.transaction_date||t.transaction_date<=asOf)).map(t=>(t.transaction_type==="income"||(t.transaction_type==="transfer"&&t.transfer_direction==="in")?1:-1)*Number(t.amount))],account.currency);
}
