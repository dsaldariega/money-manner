/** Only new, explicitly linked financing entries are excluded from ordinary earned income/spending. */
export function isLoanFinancingEntry(id:string){return id.startsWith("loan-disbursement-")||id.startsWith("loan-principal-");}
export function isManagedLedgerEntry(row:{id:string;recurring_rule_id?:string|null}){return Boolean(row.recurring_rule_id)||["loan-","subscription-payment-","goal-contribution-","recurring-"].some(prefix=>row.id.startsWith(prefix));}
export function localLedgerDate(now=new Date()){return [now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");}
