import { getLocalDatabase } from "../local-database";
import { timestamp, newId } from "./base";

export async function recordLocalActivity(action: string, entityType: string, entityId: string, details: Record<string, unknown> = {}) {
  const now = timestamp();
  const record = {
    id: newId(), action, entity_type: entityType, entity_id: entityId, details,
    created_at: now, createdAt: now, updatedAt: now,
  };
  // Financial writes may already be committed. Do not report them as failed solely because audit logging failed.
  try { await getLocalDatabase().activity.add(record); } catch (error) { console.error("Activity log write failed after operation",error); }
  if (typeof window !== "undefined") window.dispatchEvent(new Event("budgetnest:data-changed"));
  return record;
}
export async function listLocalActivity(options: { entityType?: string; days?: number; limit?: number } = {}) {
  const rows = await getLocalDatabase().activity.toArray();
  const cutoff = options.days ? Date.now() - options.days * 86400000 : null;
  return rows
    .filter(row => !row.deletedAt)
    .filter(row => !options.entityType || row.entity_type === options.entityType)
    .filter(row => cutoff === null || Date.parse(row.created_at) >= cutoff)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, Math.min(Math.max(options.limit ?? 1000, 1), 5000));
}
export async function queryLocalActivityPage(options:{entityType?:string;days?:number;page:number;pageSize:number;matches?:(row:import("../local-database").ActivityRecord)=>boolean}){
 const db=getLocalDatabase(),cutoff=options.days?new Date(Date.now()-options.days*86400000).toISOString():null;
 const today=new Date();today.setHours(0,0,0,0);const tomorrow=new Date(today);tomorrow.setDate(tomorrow.getDate()+1);
 const base=()=> (cutoff?db.activity.where("created_at").aboveOrEqual(cutoff).reverse():db.activity.orderBy("created_at").reverse()).filter(row=>!row.deletedAt&&(!options.entityType||row.entity_type===options.entityType));
 return db.transaction("r",db.activity,async()=>{
  const total=await base().count(),todayCount=await base().filter(row=>row.created_at>=today.toISOString()&&row.created_at<tomorrow.toISOString()).count();
  const filtered=()=>base().filter(row=>!options.matches||options.matches(row));
  const count=await filtered().count(),pageSize=Math.min(250,Math.max(1,options.pageSize)),page=Math.max(0,Math.min(options.page,Math.ceil(count/pageSize)-1));
  return {rows:await filtered().offset(page*pageSize).limit(pageSize).toArray(),total,todayCount,count,page};
 });
}
