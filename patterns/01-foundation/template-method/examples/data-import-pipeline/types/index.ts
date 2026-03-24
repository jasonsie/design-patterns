// ─── Domain Types ─────────────────────────────────────────────────────────────
// Pure type/interface declarations only — zero implementation logic.

/** Supported import format identifiers */
export type ImportFormat = 'csv' | 'json' | 'xml';

/** A raw input payload to be imported */
export interface RawInput {
  readonly content: string;
  readonly format: ImportFormat;
  readonly source: string;
}

/** A parsed, normalized domain record */
export interface ProductRecord {
  readonly id: string;
  readonly name: string;
  readonly sku: string;
  readonly price: number;
  readonly category: string;
  readonly inStock: boolean;
  readonly tags: readonly string[];
}

/** Statistics collected during the pipeline run */
export interface PipelineStats {
  readonly format: ImportFormat;
  readonly source: string;
  readonly totalRows: number;
  readonly importedRows: number;
  readonly skippedRows: number;
  readonly durationMs: number;
}

/** The final result returned from a full pipeline run */
export interface ImportResult {
  readonly success: boolean;
  readonly stats: PipelineStats;
  readonly records: readonly ProductRecord[];
  readonly report: string;
  readonly errors: readonly string[];
}

/** A single parse error collected during the parse step */
export interface ParseError {
  readonly rowIndex: number;
  readonly message: string;
  readonly rawValue?: string;
}
