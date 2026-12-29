"use client";

import { ChangeEvent, useEffect, useState } from "react";
import {
  Alert, Box, Button, CircularProgress,
  MenuItem, Paper, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from "@mui/material";
import {
  BackupRounded, CloudDownloadRounded, CloudUploadRounded, FolderOpenRounded,
  PaletteRounded, SettingsRounded, ComputerOutlined, LightModeOutlined, DarkModeOutlined, FileDownloadRounded,
} from "@mui/icons-material";
import { getLocalDatabase } from "@/database";
import { useThemeMode } from "@/components/theme-provider";
import { GoogleDriveSyncManager } from "@/components/google-drive-sync-manager";
import { createCompleteWebCanonicalSnapshot } from "@/sync/complete-adapters";
import { downloadJsonBackup as downloadBackup, MAX_BACKUP_BYTES, prepareBrowserRestore, restoreBrowserBackup } from "@/sync/browser-restore";
import { BackupRestoreDialog } from "@/components/backup-restore-dialog";
import { SuccessToast } from "@/components/success-toast";

const currencies = [
  { code: "PHP", name: "Philippine Peso" }, { code: "USD", name: "US Dollar" },
  { code: "EUR", name: "Euro" }, { code: "GBP", name: "British Pound" },
  { code: "JPY", name: "Japanese Yen" }, { code: "SGD", name: "Singapore Dollar" },
  { code: "AUD", name: "Australian Dollar" }, { code: "CAD", name: "Canadian Dollar" },
  { code: "NZD", name: "New Zealand Dollar" }, { code: "AED", name: "UAE Dirham" },
  { code: "INR", name: "Indian Rupee" },
];

export function LocalSettingsManager() {
  const { preference, setPreference } = useThemeMode();
  const [currency, setCurrency] = useState("PHP");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ severity: "success" | "error"; message: string } | null>(null);
  const [exportingBackup, setExportingBackup] = useState(false);
  const [importingBackup, setImportingBackup] = useState(false);
  const [recordCounts, setRecordCounts] = useState<Record<string, number>>({});
  const [pendingBackup, setPendingBackup] = useState<(ReturnType<typeof prepareBrowserRestore> & { name: string }) | null>(null);

  useEffect(() => {
    let active = true;
    const db = getLocalDatabase();
    const refresh = () => { void Promise.all([
      db.settings.get("defaultCurrency"),
      Promise.all(db.tables.filter(table => !["syncChanges", "syncConflicts", "guestState"].includes(table.name))
        .map(async table => [table.name, await table.count()] as const)),
    ]).then(([setting, counts]) => {
      if (!active) return;
      if (typeof setting?.value === "string") setCurrency(setting.value);
      setRecordCounts(Object.fromEntries(counts));
    }).catch(cause => {
      if (active) setToast({ severity: "error", message: cause instanceof Error ? cause.message : "Unable to load settings." });
    }).finally(() => { if (active) setLoading(false); }); };
    refresh();
    window.addEventListener("budgetnest:data-changed", refresh);
    return () => { active = false; window.removeEventListener("budgetnest:data-changed", refresh); };
  }, []);

  async function saveCurrency(value: string) {
    setCurrency(value);
    setSaving(true);
    try {
      const now = new Date().toISOString();
      await getLocalDatabase().settings.put({
        id: "defaultCurrency", key: "defaultCurrency", value, createdAt: now, updatedAt: now,
      });
      window.dispatchEvent(new Event("budgetnest:data-changed"));
      setToast({ severity: "success", message: "Default currency saved on this device." });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to save currency.";
      setToast({ severity: "error", message });
    } finally {
      setSaving(false);
    }
  }

  async function exportFullBackup() {
    setExportingBackup(true);
    try {
      const db = getLocalDatabase();
      const deviceSetting = await db.settings.get("syncDeviceId");
      const deviceId = typeof deviceSetting?.value === "string" && deviceSetting.value
        ? deviceSetting.value : crypto.randomUUID();
      const snapshot = await createCompleteWebCanonicalSnapshot(deviceId);
      const filename = "moneymanner-backup-" + new Date().toISOString().slice(0, 10) + ".json";
      downloadBackup(filename, snapshot);
      setToast({ severity: "success", message: "Backup saved to this device successfully." });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to create a complete backup. Check your local data for unresolved references.";
      setToast({ severity: "error", message });
    } finally {
      setExportingBackup(false);
    }
  }

  async function chooseFullBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || importingBackup) return;
    setImportingBackup(true);
    setPendingBackup(null);
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error("Choose a MoneyManner or legacy BudgetNest JSON backup no larger than 10 MB.");
      const prepared = prepareBrowserRestore(JSON.parse(await file.text()) as unknown);
      setPendingBackup({ ...prepared, name: file.name });
    } catch (cause) {
      setToast({ severity: "error", message: cause instanceof Error ? cause.message : "Unable to read backup." });
    } finally { setImportingBackup(false); }
  }

  async function importFullBackup() {
    if (!pendingBackup || importingBackup) return;
    setImportingBackup(true);
    try {
      const safety = await restoreBrowserBackup(pendingBackup.snapshot);
      setPendingBackup(null);
      setToast({ severity: "success", message: safety ? "Backup restored. Check your downloads for the safety copy." : "Backup restored successfully." });
    } catch (cause) {
      setToast({ severity: "error", message: cause instanceof Error ? cause.message : "Unable to restore backup." });
    } finally { setImportingBackup(false); }
  }

  const totalRecords = Object.values(recordCounts).reduce((sum, count) => sum + count, 0);

  return (
    <Stack spacing={3}>
      <Box className="budgetnest-page-header">
        <Typography variant="h4" fontWeight={700} letterSpacing={-0.8}>Settings</Typography>
        <Typography color="text.secondary" sx={{ mt: 0.7 }}>
          Manage your preferences and keep your MoneyManner data portable.
        </Typography>
      </Box>

      {toast && <SuccessToast message={toast.message} type={toast.severity} onClose={() => setToast(null)} /> }

      <Box sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" },
        gap: 3,
        alignItems: "start",
      }}>
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 1.5 }}>
          <Stack spacing={2}>
            <Stack direction="row" spacing={1.2} alignItems="center">
              <SettingsRounded color="primary" />
              <Typography variant="h6" fontWeight={700}>General preferences</Typography>
            </Stack>
            <TextField
              select
              label="Default currency"
              value={currency}
              onChange={event => void saveCurrency(event.target.value)}
              disabled={loading || saving}
              helperText="Used as the default currency when creating new accounts. Existing account currencies are not changed."
              sx={{ maxWidth: 420 }}
            >
              {currencies.map(item => (
                <MenuItem key={item.code} value={item.code}>{item.code} — {item.name}</MenuItem>
              ))}
            </TextField>
            {loading && <CircularProgress size={20} />}
          </Stack>
        </Paper>

        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 1.5 }}>
          <Stack spacing={2}>
            <Stack direction="row" spacing={1.2} alignItems="center">
              <PaletteRounded color="primary" />
              <Typography variant="h6" fontWeight={700}>Appearance</Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary">
              Choose how MoneyManner looks on this device.
            </Typography>
            <ToggleButtonGroup
              exclusive
              value={preference}
              onChange={(_, value: "system" | "light" | "dark" | null) => { if (value) setPreference(value); }}
              size="small"
              aria-label="Appearance preference"
              sx={{
                alignSelf: { xs: "stretch", sm: "flex-start" },
                p: 0.35,
                gap: 0.25,
                border: 1,
                borderColor: "divider",
                borderRadius: 1,
                bgcolor: "action.hover",
                "& .MuiToggleButtonGroup-grouped": {
                  border: 0,
                  borderRadius: "8px !important",
                  mx: 0,
                  px: { xs: 1, sm: 1.25 },
                  py: 0.65,
                  color: "text.secondary",
                  flex: { xs: 1, sm: "initial" },
                  gap: 0.75,
                  textTransform: "none",
                },
                "& .Mui-selected": {
                  bgcolor: "background.paper !important",
                  color: "primary.main",
                  boxShadow: 1,
                },
              }}
            >
              <ToggleButton value="system" aria-label="Use system appearance"><ComputerOutlined fontSize="small" />System</ToggleButton>
              <ToggleButton value="light" aria-label="Use light appearance"><LightModeOutlined fontSize="small" />Light</ToggleButton>
              <ToggleButton value="dark" aria-label="Use dark appearance"><DarkModeOutlined fontSize="small" />Dark</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        </Paper>
      </Box>

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 1.5 }}>
        <Stack spacing={2.5}>
          <Box>
            <Stack direction="row" spacing={1.2} alignItems="center">
              <BackupRounded color="primary" />
              <Typography variant="h6" fontWeight={700}>Backup & Restore</Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.7 }}>
              Save a complete copy of your MoneyManner data or restore it on another device.
              Choose your device or Google Drive as the backup location.
            </Typography>
          </Box>

          <Stack spacing={2}>
            <Paper variant="outlined" sx={{ p: 2, minWidth: 0 }}>
              <Stack spacing={1.5}>
                <Stack direction="row" spacing={1.2} alignItems="center">
                  <FolderOpenRounded color="primary" />
                  <Typography variant="subtitle1" fontWeight={700}>On this device</Typography>
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  Export or restore a complete JSON backup. Restoring replaces the current workspace; transaction CSV imports remain additive from the Transactions page.
                </Typography>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                  <Button
                    fullWidth
                    variant="contained"
                    startIcon={exportingBackup ? <CircularProgress size={16} color="inherit" /> : <CloudDownloadRounded />}
                    onClick={() => void exportFullBackup()}
                    disabled={exportingBackup || importingBackup}
                    sx={{ minWidth: 0 }}
                  >
                    {exportingBackup ? "Preparing…" : "Export JSON backup"}
                  </Button>
                  <Button
                    fullWidth
                    variant="outlined"
                    component="label"
                    startIcon={importingBackup ? <CircularProgress size={16} /> : <CloudUploadRounded />}
                    disabled={exportingBackup || importingBackup}
                    sx={{ minWidth: 0 }}
                  >
                    Restore JSON backup
                    <input hidden type="file" accept=".json,application/json" onChange={event => void chooseFullBackup(event)} />
                  </Button>
                </Stack>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                  <Button fullWidth variant="text" color="inherit" startIcon={<FileDownloadRounded />} onClick={() => downloadBackup("moneymanner-import-template.json", {
                    format: "budgetnest.sync-snapshot", protocolVersion: 1, schemaVersion: 1,
                    exportedAt: new Date().toISOString(), deviceId: "replace-with-a-unique-device-id",
                    collections: { accounts: [], categories: [], recurring_rules: [], transactions: [], budgets: [], savings_goals: [], goal_contributions: [], subscriptions: [], subscription_payments: [], loans: [], loan_payments: [], activity_logs: [], app_settings: [] },
                  })}>
                    Download JSON template
                  </Button>
                  <Button fullWidth variant="text" color="inherit" startIcon={<FileDownloadRounded />} component="a" href="/templates/budgetnest-sample-data.json" download>
                    Download sample JSON
                  </Button>
                </Stack>
              </Stack>
            </Paper>

            <GoogleDriveSyncManager />
          </Stack>

          <Alert severity="warning">
            JSON backups replace the complete workspace when restored. Before replacing existing data, MoneyManner requests a safety download of the current workspace. Verify your saved backup before restoring. Portable JSON backups are not encrypted, so store them securely.
          </Alert>
          <Typography variant="caption" color="text.secondary">
            {totalRecords.toLocaleString()} records currently stored on this device across {Object.keys(recordCounts).length} collections. Backups include supported accounts, transactions, budgets, goals, recurring schedules, subscriptions, loans, payments, activity history, and portable preferences.
          </Typography>
        </Stack>
      </Paper>

      {pendingBackup && <BackupRestoreDialog source={pendingBackup.name} preview={pendingBackup.preview} busy={importingBackup} onCancel={() => setPendingBackup(null)} onConfirm={() => void importFullBackup()} />}
    </Stack>
  );
}
