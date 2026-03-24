/*
 * Problem: Your data export pipeline supports CSV, XLSX, and PDF. Steps are
 * always: fetch → validate → transform → format → deliver. Only 'format'
 * differs per type. Duplicating the pipeline for each format is causing bugs
 * when steps are updated in one but not others.
 *
 * Without Template Method, you'd write three separate pipeline functions:
 *
 *   async function exportCsv(records: DataRecord[]) {
 *     fetchData(records);
 *     validateSchema(records);
 *     const transformed = records.map(transformRecord);
 *     const output = renderCsv(transformed);       // <-- only this differs
 *     deliver(output);
 *   }
 *
 *   async function exportXlsx(records: DataRecord[]) {
 *     fetchData(records);
 *     validateSchema(records);
 *     const transformed = records.map(transformRecord);
 *     const output = renderXlsx(transformed);      // <-- only this differs
 *     deliver(output);
 *   }
 *
 *   // ... and again for PDF. 3 copies of the same pipeline.
 *
 * When you add an "audit log" step after delivery for GDPR compliance,
 * you must remember to add it to all three. When you fix a validation bug,
 * you must fix it in all three. The pipeline is duplicated — and the
 * duplication is the bug factory.
 *
 * Solution: Template Method puts the invariant pipeline skeleton in an
 * abstract class. Each format subclass implements ONLY the format step.
 * The pipeline is written once and never duplicated.
 */

import type { DataRecord, ExportResult } from './types/index.js';
import { DataExportProcessor } from './services/index.js';
import { CsvExportProcessor, XlsxExportProcessor, PdfExportProcessor } from './processors/index.js';
import { separator } from './utils/index.js';

// ─── Sample Data ──────────────────────────────────────────────────────────────

const employees: DataRecord[] = [
  {
    id: 'EMP-001',
    name: 'Alice Chen',
    email: 'alice.chen@corp.example',
    department: 'Engineering',
    salary: 145000,
    hireDate: '2019-03-15',
  },
  {
    id: 'EMP-002',
    name: 'Bob Tanaka',
    email: 'bob.tanaka@corp.example',
    department: 'Product',
    salary: 128000,
    hireDate: '2020-07-01',
  },
  {
    id: 'EMP-003',
    name: 'Carol Wu',
    email: 'carol.wu@corp.example',
    department: 'Engineering',
    salary: 152000,
    hireDate: '2018-11-20',
  },
  {
    id: 'EMP-004',
    name: 'David Park',
    email: 'david.park@corp.example',
    department: 'Design',
    salary: 118000,
    hireDate: '2021-02-08',
  },
  {
    id: 'EMP-005',
    name: 'Eva Martinez',
    email: 'eva.martinez@corp.example',
    department: 'Engineering',
    salary: 160000,
    hireDate: '2017-09-12',
  },
];

// ─── Helper ───────────────────────────────────────────────────────────────────

function printResult(result: ExportResult): void {
  console.log(`\n  Format:    ${result.format}`);
  console.log(`  Records:   ${result.recordCount}`);
  console.log(`  Duration:  ${result.durationMs}ms`);
  console.log(`  Metadata:  ${JSON.stringify(result.metadata, null, 0)}`);

  // Show a preview of the output (first 300 chars)
  const preview = result.output.slice(0, 300).replace(/\n/g, '\n    ');
  console.log(`\n  Output preview:\n    ${preview}${result.output.length > 300 ? '\n    ...' : ''}`);
}

// ─── Main Demo ────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║   Template Method Pattern — Data Export Pipeline Demo        ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');

  // ── Scene 1: CSV Export (internal reporting) ───────────────────────────────

  separator('Scene 1: CSV Export — Internal Reporting (no masking needed)');

  const csvProcessor = new CsvExportProcessor(',');
  const csvResult = csvProcessor.export(employees);
  printResult(csvResult);

  // ── Scene 2: XLSX Export (finance team spreadsheet) ───────────────────────

  separator('Scene 2: XLSX Export — Finance Team Spreadsheet (row numbers added)');

  const xlsxProcessor = new XlsxExportProcessor();
  const xlsxResult = xlsxProcessor.export(employees);
  printResult(xlsxResult);

  // ── Scene 3: PDF Export (external distribution — PII masked, audit logged) ─

  separator('Scene 3: PDF Export — External Distribution (PII masked + audit log)');

  const pdfProcessor = new PdfExportProcessor(
    'Q1 2024 Employee Roster',
    ['email', 'salary'],   // fields to redact for external recipients
  );
  const pdfResult = pdfProcessor.export(employees);
  printResult(pdfResult);

  // ── Scene 4: All three share the SAME pipeline steps ──────────────────────

  separator('Scene 4: Prove the pipeline is identical — polymorphic dispatch');

  console.log(`
  All three processors are called identically:
    processor.export(employees)

  The abstract class DataExportProcessor controls:
    ✓ fetch        — same for all
    ✓ validate     — same for all (throws on missing id, empty list)
    ✓ transform    — base logic shared; hooks add format-specific enrichment
    ✓ deliver      — same for all
    ✓ ExportResult — same return shape for all

  What differs per subclass:
    • CsvExportProcessor:  formatOutput() only — no hooks overridden
    • XlsxExportProcessor: formatOutput() + transformRecord + onBeforeExport
    • PdfExportProcessor:  formatOutput() + transformRecord (masking) + onAfterDeliver (audit)
  `);

  const processors: DataExportProcessor[] = [
    new CsvExportProcessor(),
    new XlsxExportProcessor(),
    new PdfExportProcessor('Roster', ['email']),
  ];

  const results = processors.map(p => p.export(employees));

  console.log('  Results from all three processors:');
  results.forEach(r => {
    console.log(`    ${r.format.padEnd(6)} — ${r.recordCount} records in ${r.durationMs}ms`);
  });

  // ── Scene 5: Validate step is always enforced ──────────────────────────────

  separator('Scene 5: Shared validate step — try exporting empty data');

  try {
    new CsvExportProcessor().export([]);
  } catch (err) {
    console.log(`  CSV: caught → ${(err as Error).message}`);
  }

  try {
    new PdfExportProcessor().export([]);
  } catch (err) {
    console.log(`  PDF: caught → ${(err as Error).message}`);
  }

  console.log(`
  Both threw the SAME error from the SAME validate() step.
  Validation is defined once in DataExportProcessor — never duplicated.
  `);

  // ── Summary ────────────────────────────────────────────────────────────────

  separator('Summary — What Template Method achieved');

  console.log(`
  DataExportProcessor (the template) was written ONCE and never modified.

  Adding a new format (e.g., JSON, XML, Parquet):
    1. Create a new class extending DataExportProcessor
    2. Implement formatOutput() and getFormatName()
    3. Optionally override hooks for format-specific behavior
    4. Done — the full pipeline works automatically

  Zero lines in DataExportProcessor change.
  The fetch → validate → transform → format → deliver sequence is permanent.
  Bugs fixed in validate() are fixed for ALL formats simultaneously.
  `);
}

main().catch(console.error);
