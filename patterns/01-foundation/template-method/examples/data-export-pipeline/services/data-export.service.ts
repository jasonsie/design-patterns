import type { DataRecord, ExportResult, TransformedRecord, ValidationResult } from '../types';
import { fetchData, validateSchema, transformRecord } from '../utils';

/**
 * DataExportProcessor — AbstractClass (the Template Method holder).
 *
 * Defines the invariant export pipeline skeleton in `export()`.
 * Every export, regardless of format, always runs these steps in order:
 *
 *   fetch → validate → transform → format → deliver
 *
 * Only the `format` step (and optional hooks) differ per concrete subclass.
 * This class controls the calling sequence — subclasses cannot reorder steps.
 *
 * The Hollywood Principle: "Don't call us, we'll call you."
 * The abstract class drives execution; concrete subclasses fill in the blanks.
 */
export abstract class DataExportProcessor {
  /**
   * Template Method — the invariant pipeline skeleton.
   *
   * This method is sealed by convention: subclasses MUST NOT override it.
   * TypeScript has no `final` keyword, so we enforce this via documentation
   * and code review. The method name is intentionally `export` (public API)
   * while all primitive/hook operations are `protected`.
   */
  public export(source: DataRecord[]): ExportResult {
    const start = Date.now();

    // Hook: pre-pipeline setup (e.g., initialize workbook, open file handle)
    this.onBeforeExport(source);

    // Step 1: Fetch — pull records from the data source
    const fetched = this.fetch(source);

    // Step 2: Validate — enforce schema and data quality rules
    const validation = this.validate(fetched);
    if (!validation.valid) {
      throw new Error(
        `Export validation failed:\n${validation.errors.map(e => `  - ${e}`).join('\n')}`
      );
    }

    // Step 3: Transform — normalize and enrich each record
    const transformed: TransformedRecord[] = fetched.map(r => this.transformRecord(r));

    // Step 4: Format — render into the target output format (abstract — varies)
    const output = this.formatOutput(transformed);

    // Step 5: Deliver — write output to destination
    this.deliver(output);

    // Hook: post-pipeline cleanup (e.g., audit log, close file handle)
    this.onAfterDeliver(output, transformed);

    return {
      format: this.getFormatName(),
      recordCount: transformed.length,
      output,
      exportedAt: new Date(),
      durationMs: Date.now() - start,
      metadata: this.buildMetadata(transformed),
    };
  }

  // ─── Primitive operations (abstract — MUST override) ────────────────────────

  /**
   * Render transformed records into the target output format.
   * This is the core variation point between CSV, XLSX, and PDF.
   */
  protected abstract formatOutput(records: TransformedRecord[]): string;

  /**
   * Return a human-readable name for this export format.
   */
  protected abstract getFormatName(): string;

  // ─── Hook operations (MAY override — have sensible defaults) ─────────────────

  /**
   * Hook: transform a single raw record before formatting.
   * Default: delegates to the shared transformRecord utility (date normalization).
   * Override to add field masking, column reordering, or format-specific enrichment.
   */
  protected transformRecord(record: DataRecord): TransformedRecord {
    return transformRecord(record);
  }

  /**
   * Hook: called before the pipeline starts.
   * Default: no-op. Override for logging, metrics, or resource initialization.
   */
  protected onBeforeExport(_source: DataRecord[]): void {
    // no-op by default
  }

  /**
   * Hook: called after delivery, at the end of the pipeline.
   * Default: no-op. Override for audit logging, notifications, or cleanup.
   */
  protected onAfterDeliver(_output: string, _records: TransformedRecord[]): void {
    // no-op by default
  }

  /**
   * Hook: produce format-specific metadata for the ExportResult.
   * Default: empty object. Override to add e.g. column count, page count.
   */
  protected buildMetadata(_records: TransformedRecord[]): Readonly<Record<string, string>> {
    return {};
  }

  // ─── Concrete operations (invariant — shared by all subclasses) ──────────────

  /**
   * Fetch records from a data source.
   * Private — not overridable. All subclasses share the same fetch logic.
   */
  private fetch(source: DataRecord[]): DataRecord[] {
    return fetchData(source);
  }

  /**
   * Validate records against schema rules.
   * Private — not overridable. All subclasses share the same validation contract.
   */
  private validate(records: DataRecord[]): ValidationResult {
    return validateSchema(records);
  }

  /**
   * Deliver the formatted output to its destination.
   * Private — not overridable. In production: write to S3, SFTP, email, etc.
   */
  private deliver(output: string): void {
    const preview = output.slice(0, 80).replace(/\n/g, '↵');
    const more = output.length > 80 ? `... (+${output.length - 80} chars)` : '';
    console.log(`  [${this.getFormatName()}] Delivered: ${preview}${more}`);
  }
}
