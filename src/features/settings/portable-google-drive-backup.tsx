"use client";
import type { CanonicalSnapshot } from "@/backup/contract/contract";
import { useEffect,useState } from "react";
import { Download, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/classes";
import { createCompleteWebCanonicalSnapshot } from "@/backup/contract/complete-adapters";
import { prepareBrowserRestore, restoreBrowserBackup } from "@/backup/local/browser-restore";
import { BackupRestoreDialog } from "@/features/settings/backup-restore-dialog";
import {
  downloadPortableBudgetNestBackup, listPortableBudgetNestBackups, uploadPortableBudgetNestBackup,
  type DriveFile, type DriveFolder,
} from "@/backup/google-drive/google-drive";

export function PortableGoogleDriveBackup({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [folder, setFolder] = useState<DriveFolder | null>(null);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [pending, setPending] = useState<(ReturnType<typeof prepareBrowserRestore> & { name: string }) | null>(null);

  useEffect(() => {
    let active = true;
    void listPortableBudgetNestBackups(token).then(result => {
      if (!active) return;
      setFolder(result.folder);
      setFiles(result.files);
      setSelectedId(current => result.files.some(file => file.id === current) ? current : result.files[0]?.id ?? "");
    }).catch(cause => {
      if (active) setError(cause instanceof Error ? cause.message : "Unable to list Google Drive backups.");
    });
    return () => { active = false; };
  }, [token]);

  async function saveToDrive() {
    if (!token || !folder || busy) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const snapshot = await createCompleteWebCanonicalSnapshot("web-" + crypto.randomUUID());
      const uploaded = await uploadPortableBudgetNestBackup(token, snapshot, folder.id);
      setStatus("Backup completed successfully. Your previous Google Drive backups were kept.");
      const result = await listPortableBudgetNestBackups(token);
      setFolder(result.folder);
      setFiles(result.files);
      setSelectedId(uploaded.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save the Google Drive backup.");
    } finally {
      setBusy(false);
    }
  }

  async function prepareImport() {
    if (!token || !selectedId || busy) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const value = await downloadPortableBudgetNestBackup(token, selectedId);
      const prepared = prepareBrowserRestore(value);
      setPending({ ...prepared, name: files.find(file => file.id === selectedId)?.name ?? "Google Drive backup" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to prepare the Google Drive backup.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmImport(verified?:CanonicalSnapshot) {
    if (!pending || busy) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const safety = await restoreBrowserBackup(pending.snapshot,verified);
      setStatus(safety ? "Google Drive backup restored. Your saved safety backup was verified." : "Google Drive backup restored successfully.");
      setPending(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to import the Google Drive backup.");
    } finally {
      setBusy(false);
    }
  }

  function cancelImport() {
    if (busy) return;
    setPending(null);
  }


  return <div className="flex w-full min-w-0 flex-col gap-3">
    {error&&<div role="alert" className="rounded-mm-control bg-mm-danger-surface p-3 text-sm text-mm-danger-text">{error}</div>}
    {status&&<div role="status" className="rounded-mm-control bg-mm-hover p-3 text-sm text-mm-primary">{status}</div>}
    <p className="m-0 text-sm leading-6 text-mm-muted">{files.length?"Select a backup below, then choose an action.":"Create your first backup or connect later to import one."}</p>
    {files.length>0&&<div className="flex max-h-[280px] flex-col gap-2 overflow-y-auto">{files.map(file=><button type="button" key={file.id} aria-pressed={selectedId===file.id} disabled={busy} onClick={()=>setSelectedId(file.id)} className={cx("mm-focus flex min-h-[52px] cursor-pointer flex-col items-start gap-1 rounded-mm-control border border-solid px-3 py-2 text-left text-mm-text",selectedId===file.id?"border-mm-primary bg-mm-hover":"border-mm-border bg-mm-surface hover:bg-mm-hover")}><span className="w-full break-all text-sm font-semibold">{file.name}</span><span className="text-xs text-mm-muted">{file.modifiedTime?new Date(file.modifiedTime).toLocaleString():"Date unavailable"}</span></button>)}</div>}
    <div className="flex flex-wrap gap-2"><Button className="flex-1" busy={busy} disabled={!folder} onClick={()=>void saveToDrive()}><Upload className="size-4"/>{busy?"Working…":"Back up"}</Button><Button className="flex-1" variant="secondary" busy={busy} disabled={!selectedId} onClick={()=>void prepareImport()}><Download className="size-4"/>Restore</Button></div>
    {pending&&<BackupRestoreDialog source={pending.name} preview={pending.preview} busy={busy} error={error} onCancel={cancelImport} onConfirm={verified=>void confirmImport(verified)}/>}
  </div>;
}
