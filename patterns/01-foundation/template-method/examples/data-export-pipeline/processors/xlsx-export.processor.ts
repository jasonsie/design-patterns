// Concrete Processor: XLSX — renders records as a tab-separated workbook simulation

import type { DataRecord, TransformedRecord } from '../types';
import { DataExportProcessor } from '../services/data-export.service.js';

/**
 * XlsxExportProcessor — ConcreteClass for XLSX format.
 *
 * Implements required primitive operations:
 *   - formatOutput(): tab-separated output simulating an Excel worksheet
 *   - getFormatName(): returns 'XLSX'
 *
 * Overrides hooks for XLSX-specific behavior:
 *   - onBeforeExport(): logs workbook initialization
 *   - buildMetadata(): reports sheet name, column count, row count
 *
 * This demonstrates how a subclass can opt into extra behavior at hook points
 * without touching the pipeline skeleton or other subclasses.
 */
export class XlsxExportProcessor extends DataExportProcessor {
  protected getFormatName(): string {
    return 'XLSX';
  }

  /**
   * Hook override: initialize the workbook before the pipeline runs.
   * In a real implementation this would open an xlsx writer stream.
   */
  protected override onBeforeExport(_source: DataRecord[]): void {
    console.log('  [XLSX] Initializing workbook...');
  }

  /**
   * Primitive operation: render TransformedRecords as tab-separated text.
   *
   * Simulates the cell-grid structure of an Excel worksheet:
   *   Row 0 = column headers in uppercase
   *   Rows 1..N = data values, tab-delimited
   *
   * A real xlsx library (e.g. exceljs, xlsx-js-style) would produce a .xlsx binary;
   * this tab-separated representation preserves the same structural semantics in plain text.
   */
  protected formatOutput(records: TransformedRecord[]): string {
    if (records.length === 0) return '';

    const headers: Array<keyof TransformedRecord> = [
      'id', 'name', 'email', 'department', 'salary', 'hireDate', 'hireDateFormatted',
    ];

    const headerRow = headers.map(h => String(h).toUpperCase()).join('\t');

    const dataRows = records.map(r =>
      headers.map(h => {
        const val = r[h];
        return val === null || val === undefined ? '' : String(val);
      }).join('\t')
    );

    return [headerRow, ...dataRows].join('\n');
  }

  protected override buildMetadata(records: TransformedRecord[]): Readonly<Record<string, string>> {
    const columns = ['id', 'name', 'email', 'department', 'salary', 'hireDate', 'hireDateFormatted'];
    return {
      sheetName: 'Sheet1',
      columnCount: String(columns.length),
      rowCount: String(records.length),
    };
  }
}
