"use client";

import { useEffect, useState } from "react";
import {
  Alert, Button, CircularProgress,
  Box, Paper, Stack, Typography,
} from "@mui/material";
import { CloudDownloadRounded, CloudUploadRounded } from "@mui/icons-material";
import { createCompleteWebCanonicalSnapshot } from "@/sync/complete-adapters";
import { prepareBrowserRestore, restoreBrowserBackup } from "@/sync/browser-restore";
import { BackupRestoreDialog } from "@/components/backup-restore-dialog";
import {
  downloadPortableBudgetNestBackup, listPortableBudgetNestBackups, uploadPortableBudgetNestBackup,
  type DriveFile, type DriveFolder,
} from "@/sync/google-drive";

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

  async function confirmImport() {
    if (!pending || busy) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const safety = await restoreBrowserBackup(pending.snapshot);
      setStatus(safety ? "Google Drive backup restored. Check your downloads for the safety copy." : "Google Drive backup restored successfully.");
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

  return (
    <Stack spacing={1.5} sx={{ width: "100%" }}>
      {error && <Alert severity="error">{error}</Alert>}
      {status && <Alert severity="success">{status}</Alert>}

      <Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {files.length ? "Select a backup below, then choose an action." : "Create your first backup or connect later to import one."}
        </Typography>
        {files.length > 0 && (
          <Stack spacing={1} sx={{ mb: 1.5 }}>
            {files.map(file => (
              <Paper
                key={file.id}
                variant="outlined"
                sx={{ p: 1.25, borderColor: selectedId === file.id ? "primary.main" : "divider" }}
              >
                <Button
                  color={selectedId === file.id ? "primary" : "inherit"}
                  variant="text"
                  onClick={() => setSelectedId(file.id)}
                  sx={{ justifyContent: "flex-start", textTransform: "none", width: "100%", minWidth: 0 }}
                >
                  <Stack alignItems="flex-start" sx={{ minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: "anywhere" }}>{file.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {file.modifiedTime ? new Date(file.modifiedTime).toLocaleString() : "Date unavailable"}
                    </Typography>
                  </Stack>
                </Button>
              </Paper>
            ))}
          </Stack>
        )}
        <Stack direction="row" spacing={1} alignItems="center">
          <Button
            fullWidth
            variant="contained"
            startIcon={busy ? <CircularProgress size={16} color="inherit" /> : <CloudUploadRounded />}
            onClick={() => void saveToDrive()}
            disabled={busy || !folder}
            sx={{ minWidth: 0 }}
          >
            {busy ? "Working…" : "Back up"}
          </Button>
          <Button
            fullWidth
            variant="outlined"
            startIcon={busy ? <CircularProgress size={16} /> : <CloudDownloadRounded />}
            onClick={() => void prepareImport()}
            disabled={busy || !selectedId}
            sx={{ minWidth: 0 }}
          >
            Restore
          </Button>
        </Stack>
      </Box>

      {pending && <BackupRestoreDialog source={pending.name} preview={pending.preview} busy={busy} onCancel={cancelImport} onConfirm={() => void confirmImport()} />}
    </Stack>
  );
}
