import { createCanonicalBackupPreview } from "./backup-preview";
import { validateWebRestore, restoreCompleteWebCanonicalSnapshot } from "./complete-import";
import type { CanonicalSnapshot } from "./contract";

import {assertBackupSize} from "./backup-limits";
export {MAX_BACKUP_BYTES} from "./backup-limits";

export function prepareBrowserRestore(value: unknown) {
  validateWebRestore(value);
  return { snapshot: value, preview: createCanonicalBackupPreview(value) };
}

export function downloadJsonBackup(filename: string, value: unknown) {
  const blob=new Blob([JSON.stringify(value, null, 2)], {type:"application/json;charset=utf-8"});
  assertBackupSize(blob.size);
  const url=URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  try { anchor.click(); } finally {
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function restoreBrowserBackup(snapshot: CanonicalSnapshot) {
  let safetyRequested = false;
  await restoreCompleteWebCanonicalSnapshot(snapshot, safety => {
    downloadJsonBackup("moneymanner-before-restore-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json", safety);
    safetyRequested = true;
  });
  return safetyRequested;
}
