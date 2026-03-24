// ─── Domain Types ─────────────────────────────────────────────────────────────
// Pure type/interface declarations only — zero implementation logic.

/** Supported export format identifiers */
export type ExportFormat = 'csv' | 'xlsx' | 'pdf';

/** A raw business record from the data source */
export interface DataRecord {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly department: string;
  readonly salary: number;
  readonly hireDate: string;
  readonly [key: string]: unknown;
}

/** Configuration for an export run */
export interface ExportConfig {
  readonly format: ExportFormat;
  readonly title?: string;
  /** Fields to redact in the output (e.g., for PII compliance) */
  readonly sensitiveFields?: ReadonlyArray<string>;
  /** Optional delimiter override (CSV only) */
  readonly delimiter?: string;
}

/** The result returned after a full pipeline run */
export interface ExportResult {
  readonly format: ExportFormat;
  readonly recordCount: number;
  readonly output: string;
  readonly exportedAt: Date;
  readonly durationMs: number;
  readonly metadata: Readonly<Record<string, string>>;
}

/** Validation outcome from the validate pipeline step */
export interface ValidationResult {
  readonly valid: boolean;
  readonly errors: ReadonlyArray<string>;
}

/** A normalized record after the transform pipeline step */
export interface TransformedRecord {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly department: string;
  readonly salary: number;
  readonly hireDate: string;
  /** ISO date for display */
  readonly hireDateFormatted: string;
  readonly [key: string]: unknown;
}
