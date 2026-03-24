// ─── Pure Utility Functions ───────────────────────────────────────────────────
// No class instantiation, no pattern logic — only stateless helpers.

import type { DataRecord, ValidationResult, TransformedRecord } from '../types';

/**
 * Simulate fetching records from a data source (database, API, etc.).
 * Returns a defensive copy of the records array.
 */
export function fetchData(records: DataRecord[]): DataRecord[] {
  return [...records];
}

/**
 * Validate records against required-field and type constraints.
 * Returns a ValidationResult so the pipeline can decide how to handle errors.
 */
export function validateSchema(records: DataRecord[]): ValidationResult {
  const errors: string[] = [];

  if (records.length === 0) {
    errors.push('No records to export');
    return { valid: false, errors };
  }

  for (const record of records) {
    if (!record.id) errors.push(`Record missing 'id': ${JSON.stringify(record)}`);
    if (!record.name) errors.push(`Record ${record.id} missing 'name'`);
    if (!record.email) errors.push(`Record ${record.id} missing 'email'`);
    if (typeof record.salary !== 'number') errors.push(`Record ${record.id}: salary must be a number`);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Transform a raw DataRecord into a TransformedRecord.
 * Normalizes dates and adds computed display fields.
 */
export function transformRecord(record: DataRecord): TransformedRecord {
  return {
    ...record,
    hireDateFormatted: formatDate(record.hireDate),
  };
}

/**
 * Mask a string field for PII redaction.
 * Keeps first 2 chars, replaces the rest with asterisks.
 *
 * Example: 'alice@example.com' → 'al***************'
 */
export function maskField(value: string): string {
  if (value.length <= 2) return '*'.repeat(value.length);
  return value.slice(0, 2) + '*'.repeat(value.length - 2);
}

/**
 * Format a YYYY-MM-DD date string to a human-readable form.
 * e.g. '2021-03-15' → 'Mar 15, 2021'
 */
export function formatDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00Z');
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * Format a salary number as a currency string.
 * e.g. 120000 → 'USD 120,000'
 */
export function formatSalary(amount: number): string {
  return `USD ${amount.toLocaleString('en-US')}`;
}

/**
 * Print a visual section separator to stdout.
 */
export function separator(title: string): void {
  console.log(`\n${'─'.repeat(62)}`);
  console.log(`  ${title}`);
  console.log('─'.repeat(62));
}

/**
 * Simulate a network or I/O delay (for demo realism).
 */
export function simulateDelay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
