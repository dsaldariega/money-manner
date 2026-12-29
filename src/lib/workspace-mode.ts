export const PERSONAL_DATABASE_NAME="BudgetNest";
export const DEMO_DATABASE_NAME="BudgetNest-MoneyManner-Demo";
const MODE_KEY="moneymanner:demo-mode";
export function isDemoMode():boolean {
 try{return typeof window!=="undefined"&&window.sessionStorage.getItem(MODE_KEY)==="1";}catch{return false;}
}
export function workspaceDatabaseName(){return isDemoMode()?DEMO_DATABASE_NAME:PERSONAL_DATABASE_NAME;}
/** Switch only through a full document navigation; in-flight writes keep their existing database. */
export function navigateWorkspace(demo:boolean){
 if(demo)window.sessionStorage.setItem(MODE_KEY,"1");else window.sessionStorage.removeItem(MODE_KEY);
 // A same-origin document reload intentionally remounts the workspace and its database.
 window.location.assign(new URL("/", window.location.origin).href);
}
