import type {ComponentPropsWithoutRef} from "react";
import {formatCurrency} from "@/domain/currency";
import {cx} from "@/components/ui/classes";

export type FinancialAmountTone="auto"|"neutral"|"income"|"expense"|"transfer";
/** Display only; do not change signs, round stored values, or combine currencies here. */
export function FinancialAmount({amount,currency,tone="neutral",className,...props}:Omit<ComponentPropsWithoutRef<"span">,"children">&{amount:number;currency:string;tone?:FinancialAmountTone}){
 const resolved=tone==="auto"?(amount<0?"expense":"neutral"):tone;
 return <span {...props} className={cx("mm-financial-figure",resolved==="income"?"text-mm-income-text":resolved==="expense"?"text-mm-expense-text":resolved==="transfer"?"text-mm-transfer-text":undefined,className)}>{formatCurrency(amount,currency)}</span>;
}
