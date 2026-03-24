// Concrete Processor: CSV — renders records as comma-separated (or custom-delimited) text

import type { TransformedRecord } from '../types';
import { DataExportProcessor } from '../services/data-export.service.js';

/**
 * CsvExportProcessor — ConcreteClass for CSV format.
 *
 * Only implements the required primitive operations:
 *   - formatOutput(): CSV rows with a header line
 *   - getFormatName(): returns 'CSV'
 *
 * Does NOT override any hooks — all pipeline steps use inherited defaults.
 * This is the simplest possible subclass: pure format rendering, nothing else.
 */
export class CsvExportProcessor extends DataExportProcessor {
  constructor(private readonly delimiter: string = ',') {
    super();
  }

  protected getFormatName(): string {
    return 'CSV';
  }

  /**
   * Primitive operation: render TransformedRecords as CSV text.
   *
   * Row 0 = column headers
   * Rows 1..N = data values
   * Cells containing the delimiter or newlines are double-quote escaped.
   */
  protected formatOutput(records: TransformedRecord[]): string {
    if (records.length === 0) return '';

    // Use a stable column order — all export columns for this domain
    const headers: Array<keyof TransformedRecord> = [
      'id', 'name', 'email', 'department', 'salary', 'hireDate', 'hireDateFormatted',
    ];

    const d = this.delimiter;

    const escapeCell = (val: unknown): string => {
      const cell = val === null || val === undefined ? '' : String(val);
      return cell.includes(d) || cell.includes('\n') || cell.includes('"')
        ? `"${cell.replace(/"/g, '""')}"`
        : cell;
    };

    const headerRow = headers.join(d);
    const dataRows = records.map(r =>
      headers.map(h => escapeCell(r[h])).join(d)
    );

    return [headerRow, ...dataRows].join('\n');
  }

  protected override buildMetadata(records: TransformedRecord[]): Readonly<Record<string, string>> {
    const columns = ['id', 'name', 'email', 'department', 'salary', 'hireDate', 'hireDateFormatted'];
    return {
      delimiter: this.delimiter === '\t' ? 'TAB' : this.delimiter,
      columnCount: String(columns.length),
      rowCount: String(records.length),
    };
  }
}
