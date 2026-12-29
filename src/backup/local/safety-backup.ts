import {canonicalizeSnapshot,type CanonicalSnapshot} from "@/backup/contract/contract";
/** Ignore export envelope metadata, but compare every portable record and its contents. */
export function backupContentKey(snapshot:CanonicalSnapshot){return canonicalizeSnapshot({...snapshot,exportedAt:"2000-01-01T00:00:00.000Z",deviceId:"workspace-verification"});}
export function assertMatchingSafetyBackup(current:CanonicalSnapshot,verified?:CanonicalSnapshot){
 if(!verified||backupContentKey(current)!==backupContentKey(verified))throw new Error("A verified safety backup of the current workspace is required. Download a new safety backup and select that saved file before restoring.");
}
