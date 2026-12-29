import type { Table } from "dexie";
import type { LocalRecord } from "../local-database";

export type RecordInput<T extends LocalRecord> = Omit<T, "createdAt" | "updatedAt" | "deletedAt"> & Partial<Pick<T, "createdAt" | "updatedAt">>;

export function timestamp() { return new Date().toISOString(); }

export class LocalRepository<T extends LocalRecord> {
  constructor(private readonly table: Table<T, string>) {}

  async list(includeDeleted = false): Promise<T[]> {
    const rows = await this.table.toArray();
    return includeDeleted ? rows : rows.filter((row) => !row.deletedAt);
  }

  async get(id: string): Promise<T | undefined> {
    const row = await this.table.get(id);
    return row && !row.deletedAt ? row : undefined;
  }

  async put(input: RecordInput<T>): Promise<T> {
    const existing = await this.table.get(input.id);
    const now = timestamp();
    const record = {
      ...input,
      createdAt: existing?.createdAt ?? input.createdAt ?? now,
      updatedAt: now,
      deletedAt: undefined,
    } as T;
    await this.table.put(record);
    return record;
  }

  async update(id: string, patch: Partial<Omit<T, "id" | "createdAt" | "updatedAt">>): Promise<T> {
    const existing = await this.table.get(id);
    if (!existing || existing.deletedAt) throw new Error(`Record not found: ${id}`);
    const record = { ...existing, ...patch, id, updatedAt: timestamp(), deletedAt: undefined } as T;
    await this.table.put(record);
    return record;
  }

  async remove(id: string): Promise<void> {
    const existing = await this.table.get(id);
    if (!existing || existing.deletedAt) return;
    await this.table.put({ ...existing, updatedAt: timestamp(), deletedAt: timestamp() });
  }
}
export function newId() { return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`; }
export function assertValidTransactionDate(value: string, label = "transaction date") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value + "T00:00:00.000Z")) || new Date(value + "T00:00:00.000Z").toISOString().slice(0, 10) !== value) {
    throw new Error("Enter a valid " + label + ".");
  }
}
export function assertPositiveTransactionAmount(value: number) {
  if (!Number.isFinite(value) || value <= 0) throw new Error("Transaction amount must be greater than zero.");
}
