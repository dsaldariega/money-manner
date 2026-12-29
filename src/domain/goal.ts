import {sumCurrencyAmounts} from "./currency";
import {localLedgerDate} from "./ledger-kind";
export type GoalContributionAmount={amount:number;contributed_at?:string;deletedAt?:string};
/** Starting savings and live contributions dated on or before the local cutoff. */
export function calculateGoalSavedAmount(startingAmount:number,contributions:readonly GoalContributionAmount[],currency="PHP",asOf=localLedgerDate()):number {
 return sumCurrencyAmounts([Number(startingAmount),...contributions.filter(c=>!c.deletedAt&&(!c.contributed_at||c.contributed_at<=asOf)).map(c=>Number(c.amount))],currency);
}
