import { getLocalDatabase } from "../local-database";
import { defaultCategoryName, resolveCategoryChoice } from "@/domain/categories";
import { LocalRepository, timestamp } from "./base";

export async function listLocalCategories(){return new LocalRepository(getLocalDatabase().categories).list();}
export async function ensureRecurringCategory(value:string,type:"income"|"expense") {
 const db=getLocalDatabase(),rows=await db.categories.toArray();
 const found=resolveCategoryChoice(rows,value,type);
 if(found)return found;
 if(rows.some(row=>row.id===value))throw new Error("Choose a valid category for this recurring item.");
 const name=defaultCategoryName(value,type);
 if(!name)throw new Error("Choose a valid category for this recurring item.");
 const id="system-category-"+type+"-"+encodeURIComponent(name.toLowerCase()),now=timestamp();
 const existing=await db.categories.get(id);
 if(existing?.deletedAt)throw new Error("Choose a valid category for this recurring item.");
 const category={id,name,type,icon:null,color:null,is_system:true,createdAt:now,updatedAt:now};
 await db.categories.put(category);return category;
}
