// Concrete Processor: PDF — renders records as a padded text table simulating PDF layout

import type { DataRecord, TransformedRecord } from '../types';
import { DataExportProcessor } from '../services/data-export.service.js';
import { maskField } from '../utils/index.js';

/**
 * PdfExportProcessor — ConcreteClass for PDF format.
 *
 * Implements required primitive operations:
 *   - formatOutput(): fixed-width padded text table simulating PDF page layout
 *   - getFormatName(): returns 'PDF'
 *
 * Overrides hooks for PDF-specific behavior:
 *   - onAfterDeliver(): logs page footer embedding after pipeline completes
 *   - buildMetadata(): reports title, page count, records per page
 *
 * This is a hook-driven subclass: the pipeline skeleton is untouched,
 * the format is implemented once in formatOutput(), and post-delivery
 * concerns are handled cleanly via onAfterDeliver().
 */
export class PdfExportProcessor extends DataExportProcessor {
  private static readonly RECORDS_PER_PAGE = 20;

  constructor(
    private readonly reportTitle: string = 'Data Export Report',
    private readonly sensitiveFields: ReadonlyArray<string> = [],
  ) {
    super();
  }

  protected getFormatName(): string {
    return 'PDF';
  }

  /**
   * Hook override: mask PII/sensitive fields before rendering.
   * PDF exports may be distributed externally; CSV/XLSX stay in internal systems.
   * The base transformRecord() runs first (date normalization), then we mask.
   */
  protected override transformRecord(record: DataRecord): TransformedRecord {
    const base = super.transformRecord(record);
    if (this.sensitiveFields.length === 0) return base;
    const masked: Record<string, unknown> = { ...base };
    for (const field of this.sensitiveFields) {
      if (typeof masked[field] === 'string') {
        masked[field] = maskField(masked[field] as string);
      } else if (typeof masked[field] === 'number') {
        masked[field] = '***';
      }
    }
    return masked as TransformedRecord;
  }

  /**
   * Hook override: finalize the PDF and embed page footers after delivery.
   * In a real implementation this would flush a pdfkit document stream.
   */
  protected override onAfterDeliver(_output: string, _records: TransformedRecord[]): void {
    console.log('  [PDF] PDF finalized, embedding page footers...');
  }

  /**
   * Primitive operation: render records as a padded, fixed-width text table.
   *
   * Simulates a PDF page layout with:
   *   - A titled header section with generation timestamp
   *   - Padded column headers and data rows (fixed widths per column)
   *   - Page-break markers for multi-page reports
   *
   * A real PDF library (e.g. pdfkit, puppeteer) would emit binary PDF;
   * this text table preserves the same visual structure in plain text.
   */
  protected formatOutput(records: TransformedRecord[]): string {
    const BORDER = '═'.repeat(72);
    const LINE   = '─'.repeat(72);
    const totalPages = Math.ceil(records.length / PdfExportProcessor.RECORDS_PER_PAGE);

    // Column widths (characters)
    const COL = { id: 8, name: 22, email: 28, department: 14, salary: 10, hired: 14 };

    const formatHeader = (): string => {
      return [
        String('ID').padEnd(COL.id),
        String('NAME').padEnd(COL.name),
        String('EMAIL').padEnd(COL.email),
        String('DEPARTMENT').padEnd(COL.department),
        String('SALARY').padEnd(COL.salary),
        String('HIRED'),
      ].join('  ');
    };

    const formatRow = (r: TransformedRecord): string => {
      return [
        String(r.id).padEnd(COL.id),
        String(r.name).padEnd(COL.name),
        String(r.email).padEnd(COL.email),
        String(r.department).padEnd(COL.department),
        String(r.salary).padEnd(COL.salary),
        String(r.hireDateFormatted),
      ].join('  ');
    };

    const pages: string[] = [];

    for (let page = 0; page < totalPages; page++) {
      const pageRecords = records.slice(
        page * PdfExportProcessor.RECORDS_PER_PAGE,
        (page + 1) * PdfExportProcessor.RECORDS_PER_PAGE,
      );

      const pageHeader = [
        BORDER,
        `  ${this.reportTitle}`,
        `  Generated: ${new Date().toISOString()}   |   Page ${page + 1} of ${totalPages}`,
        BORDER,
        '',
        formatHeader(),
        LINE,
      ].join('\n');

      const body = pageRecords.map(r => formatRow(r)).join('\n');

      pages.push(`${pageHeader}\n${body}`);
    }

    return pages.join(`\n\n${BORDER}\n  [PAGE BREAK]\n${BORDER}\n\n`);
  }

  protected override buildMetadata(records: TransformedRecord[]): Readonly<Record<string, string>> {
    const pageCount = Math.ceil(records.length / PdfExportProcessor.RECORDS_PER_PAGE);
    return {
      title: this.reportTitle,
      pageCount: String(pageCount),
      recordsPerPage: String(PdfExportProcessor.RECORDS_PER_PAGE),
      ...(this.sensitiveFields.length > 0 && { maskedFields: this.sensitiveFields.join(', ') }),
    };
  }
}
