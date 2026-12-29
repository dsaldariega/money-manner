"use client";
import { Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack, Typography } from "@mui/material";
import { useState } from "react";
import type { CanonicalBackupPreview } from "@/sync/backup-preview";

const labels: Record<string, string> = {
  accounts: "Accounts", categories: "Categories", recurring_rules: "Recurring schedules",
  transactions: "Transactions", budgets: "Budgets", savings_goals: "Savings goals",
  goal_contributions: "Goal contributions", subscriptions: "Subscriptions",
  subscription_payments: "Subscription payments", loans: "Loans", loan_payments: "Loan payments",
  activity_logs: "Activity history", app_settings: "Portable settings",
};

export function BackupRestoreDialog({ source, preview, busy, onCancel, onConfirm }: {
  source: string; preview: CanonicalBackupPreview; busy: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  const [confirmed, setConfirmed] = useState(false);
  return (
    <Dialog open onClose={() => { if (!busy) onCancel(); }} fullWidth maxWidth="sm">
      <DialogTitle>Review backup</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.5}>
          <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}><strong>Source:</strong> {source}</Typography>
          <Typography variant="body2"><strong>Backup date:</strong> {new Date(preview.exportedAt).toLocaleString()}</Typography>
          <Typography variant="body2"><strong>Total records:</strong> {preview.totalRecords.toLocaleString()}</Typography>
          {preview.collections.length ? preview.collections.map(item => (
            <Stack key={item.name} direction="row" justifyContent="space-between">
              <Typography variant="body2">{labels[item.name] ?? item.name}</Typography>
              <Typography variant="body2" fontWeight={600}>{item.count.toLocaleString()}</Typography>
            </Stack>
          )) : <Alert severity="warning">This is an empty backup.</Alert>}
          <Alert severity="warning">Restoring replaces the entire local workspace. Keep a separate verified JSON backup of any existing data before continuing. MoneyManner also requests a safety download before replacement; browsers may block it.</Alert>
          <FormControlLabel control={<Checkbox checked={confirmed} disabled={busy} onChange={(_, checked) => setConfirmed(checked)} />} label="I understand that restoring replaces my current workspace, and have backed up any existing data." />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={onCancel}>Cancel</Button>
        <Button variant="contained" disabled={busy || !confirmed} onClick={onConfirm}>{busy ? "Restoring…" : "Restore workspace"}</Button>
      </DialogActions>
    </Dialog>
  );
}
