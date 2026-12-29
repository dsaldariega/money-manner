/** Compatibility entry point. Feature repositories own implementation. */
export {LocalRepository,type RecordInput} from "./repositories/base";
export * from "./repositories/accounts";
export * from "./repositories/transactions";
export * from "./repositories/loans";
export * from "./repositories/subscriptions";
export * from "./repositories/recurring";
export * from "./repositories/activity";
export * from "./repositories/budgets";
export * from "./repositories/goals";
export {listLocalCategories} from "./repositories/categories";
