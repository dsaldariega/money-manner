import { SYNC_COLLECTIONS, validateCanonicalSnapshot, type CanonicalSnapshot, type SyncCollection } from "@/backup/contract/contract";

export interface CanonicalBackupPreview {
  exportedAt: string;
  deviceId: string;
  totalRecords: number;
  warnings?: string[];
  collections: Array<{ name: SyncCollection; count: number }>;
}

/** Validate a portable snapshot and summarize its contents before a restore confirmation. */
export function createCanonicalBackupPreview(value: unknown): CanonicalBackupPreview {
  validateCanonicalSnapshot(value);
  const snapshot = value as CanonicalSnapshot;
  const collections = SYNC_COLLECTIONS
    .map(name => ({ name, count: snapshot.collections[name]?.length ?? 0 }))
    .filter(item => item.count > 0);
  const liveIds=new Set((snapshot.collections.transactions??[]).filter(row=>!row.deletedAt).map(row=>row.id));
  const missingGoals=(snapshot.collections.goal_contributions??[]).filter(row=>!row.deletedAt&&!liveIds.has("goal-contribution-"+row.id)).length;
  const missingPayments=(snapshot.collections.subscription_payments??[]).filter(row=>!row.deletedAt&&!liveIds.has("subscription-payment-"+row.id)).length;
  const warnings:string[]=[];
  if(missingGoals||missingPayments)warnings.push(`${missingGoals} savings contribution(s) and ${missingPayments} subscription payment(s) have no matching web ledger entry. This can occur in older or mobile backups. Records will be preserved as supplied; account balances may need reconciliation. No missing cash movements will be invented.`);
  return {
    ...(warnings.length?{warnings}:{}),
    exportedAt: snapshot.exportedAt,
    deviceId: snapshot.deviceId,
    totalRecords: collections.reduce((total, item) => total + item.count, 0),
    collections,
  };
}
