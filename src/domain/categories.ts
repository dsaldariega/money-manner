export const DEFAULT_CATEGORIES: Record<"income"|"expense",readonly string[]> = {
 income:["Salary","Business","Freelance","Investment","Gift","Other income"],
 expense:["Food & dining","Groceries","Transportation","Housing","Bills & utilities","Shopping","Health","Education","Entertainment","Travel","Personal care","Family","Other expense","Savings"],
};
export type CategoryChoice = {id:string;name:string;type:"income"|"expense";deletedAt?:string};
const normalized=(v:string)=>v.trim().toLocaleLowerCase();
/** Prefer stable IDs; accept legacy names only if the name is unambiguous. */
export function resolveCategoryChoice(rows:readonly CategoryChoice[],value:string,type:"income"|"expense",includeDeleted=false):CategoryChoice|undefined {
 const direct=rows.find(row=>row.id===value);
 if(direct)return direct.type===type&&(includeDeleted||!direct.deletedAt)?direct:undefined;
 const matching=rows.filter(row=>row.type===type&&(includeDeleted||!row.deletedAt)&&normalized(row.name)===normalized(value));
 if(matching.length>1)throw new Error("Category name is ambiguous. Choose a category by its ID.");
 return matching[0];
}
export function defaultCategoryName(value:string,type:"income"|"expense"){return DEFAULT_CATEGORIES[type].find(name=>normalized(name)===normalized(value));}
