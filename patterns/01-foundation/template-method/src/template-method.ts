/**
 * Template Method Pattern — Data Import Pipeline Domain
 *
 * Intent (GoF): Define the skeleton of an algorithm in an operation, deferring
 * some steps to subclasses. Template Method lets subclasses redefine certain
 * steps of an algorithm without changing the algorithm's structure.
 *
 * Participants:
 *   - ImportPipeline      : AbstractClass — defines run() (the template method)
 *                           and abstract primitive operations + hooks
 *   - CsvImporter,
 *     JsonImporter,
 *     XmlImporter         : ConcreteClass — implement format-specific parse()
 *                           and optionally override hook methods
 *
 * Key Nuances:
 *   - CLASS scope: resolved at compile time via inheritance (not runtime composition)
 *   - Hook methods: optional overrideable steps (transform() is a hook here)
 *   - Hollywood Principle: ImportPipeline calls subclass methods — not the other way around
 *   - Contrast with Strategy: Template Method = fixed skeleton + inheritance;
 *     Strategy = swappable algorithm + composition
 */

// ─── Domain value objects ─────────────────────────────────────────────────────

export interface DataRecord {
  readonly id: string;
  readonly name: string;
  readonly value: number;
  readonly tags: readonly string[];
}

export interface RawData {
  readonly content: string;
  readonly format: 'csv' | 'json' | 'xml';
  readonly source: string;
}

export interface ImportStats {
  readonly totalRows: number;
  readonly validRows: number;
  readonly skippedRows: number;
  readonly format: string;
  readonly source: string;
  readonly durationMs: number;
}

export interface ImportResult {
  readonly success: boolean;
  readonly stats: ImportStats;
  readonly records: readonly DataRecord[];
  readonly report: string;
  readonly errors: readonly string[];
}

// ─── AbstractClass: ImportPipeline ───────────────────────────────────────────

/**
 * ImportPipeline — the AbstractClass.
 *
 * Defines the template method `run()` which enforces the invariant sequence:
 *   validate → parse → transform → load → report
 *
 * The Hollywood Principle: "Don't call us, we'll call you."
 * This class calls parse() and transform() on the subclass — the subclass
 * never orchestrates the pipeline itself.
 */
export abstract class ImportPipeline {
  protected readonly loadedRecords: DataRecord[] = [];
  protected readonly errors: string[] = [];

  /**
   * THE TEMPLATE METHOD — the algorithm skeleton.
   *
   * This method MUST NOT be overridden by subclasses.
   * (TypeScript has no `final` keyword — enforce via convention and code review.)
   * It calls abstract primitive operations and hook operations in a fixed order.
   */
  public run(raw: RawData): ImportResult {
    const startTime = Date.now();

    // Step 1: Validate (concrete — shared by all formats)
    this.validate(raw);

    // Step 2: Parse — ABSTRACT OPERATION (primitive operation, must override)
    // This is the only step that truly varies per format
    const parsed = this.parse(raw);

    // Step 3: Transform — HOOK OPERATION (may override, default = identity)
    // The Hollywood Principle: we call your transform(); you don't call ours.
    const transformed = this.transform(parsed);

    // Step 4: Load (concrete — shared by all formats)
    this.load(transformed);

    // Step 5: onAfterLoad — HOOK OPERATION (may override for post-load side effects)
    this.onAfterLoad(this.loadedRecords);

    const durationMs = Date.now() - startTime;

    // Step 6: Report (concrete — shared by all formats)
    return this.buildResult(raw, transformed, durationMs);
  }

  // ── Concrete operations (invariant steps) ───────────────────────────────────

  /**
   * Validate the raw input before any parsing begins.
   * Concrete — same logic for all formats.
   * Throws if the input is structurally invalid (empty, wrong format declared).
   */
  protected validate(raw: RawData): void {
    if (!raw.content || raw.content.trim().length === 0) {
      throw new Error(`[${this.getFormatName()}] Validation failed: empty content from source "${raw.source}"`);
    }
    if (!raw.source) {
      throw new Error(`[${this.getFormatName()}] Validation failed: source identifier is required`);
    }
    console.log(`  [validate] OK — source="${raw.source}" format=${raw.format} bytes=${raw.content.length}`);
  }

  /**
   * Load records into the internal store.
   * In a real system this would write to a database or message queue.
   * Concrete — same for all formats.
   */
  protected load(records: DataRecord[]): void {
    this.loadedRecords.push(...records);
    console.log(`  [load] Stored ${records.length} records`);
  }

  /**
   * Build the final ImportResult with stats and a human-readable report.
   * Concrete — same for all formats.
   */
  protected buildResult(raw: RawData, records: DataRecord[], durationMs: number): ImportResult {
    const stats: ImportStats = {
      totalRows: records.length + this.errors.length,
      validRows: records.length,
      skippedRows: this.errors.length,
      format: raw.format,
      source: raw.source,
      durationMs,
    };

    const report = [
      `Import Report — ${raw.format.toUpperCase()} from "${raw.source}"`,
      `  Valid rows:   ${stats.validRows}`,
      `  Skipped rows: ${stats.skippedRows}`,
      `  Duration:     ${durationMs}ms`,
      this.errors.length > 0 ? `  Errors: ${this.errors.join('; ')}` : '  No errors.',
    ].join('\n');

    console.log(`  [report] ${stats.validRows} valid, ${stats.skippedRows} skipped`);

    return {
      success: this.errors.length === 0,
      stats,
      records,
      report,
      errors: [...this.errors],
    };
  }

  // ── Abstract primitive operation — MUST be overridden ───────────────────────

  /**
   * parse() — AbstractClass PRIMITIVE OPERATION.
   *
   * Each format subclass MUST implement this method.
   * This is the only step that varies across CSV, JSON, and XML.
   *
   * The template method guarantees parse() is only called after validate()
   * succeeds — subclasses can assume raw.content is non-empty.
   */
  protected abstract parse(raw: RawData): DataRecord[];

  // ── Hook operations — MAY be overridden ─────────────────────────────────────

  /**
   * transform() — HOOK OPERATION.
   *
   * Default implementation: identity (return records unchanged).
   * Subclasses may override to apply format-specific data cleaning,
   * field mapping, or enrichment. Called by the template method after parse().
   *
   * This is the Hollywood Principle in action: the abstract class calls us,
   * we don't call the abstract class.
   */
  protected transform(records: DataRecord[]): DataRecord[] {
    return records; // default: pass-through
  }

  /**
   * onAfterLoad() — HOOK OPERATION.
   *
   * Called after load() completes. Default: no-op.
   * Subclasses may override to trigger side effects (e.g., send webhook,
   * update cache, write audit log) after successful loading.
   */
  protected onAfterLoad(_records: readonly DataRecord[]): void {
    // hook: no-op by default
  }

  // ── Helper ───────────────────────────────────────────────────────────────────

  /** Returns the format name for log messages. Must be implemented by subclasses. */
  protected abstract getFormatName(): string;
}

// ─── ConcreteClass 1: CsvImporter ────────────────────────────────────────────

/**
 * CsvImporter — ConcreteClass.
 *
 * Implements parse() for CSV format.
 * Does NOT override transform() (uses the default identity hook).
 * Demonstrates the minimal subclass: only the required primitive operation.
 */
export class CsvImporter extends ImportPipeline {
  protected getFormatName(): string {
    return 'CSV';
  }

  /**
   * parse() — Primitive operation implementation for CSV.
   *
   * Parses "id,name,value,tags" CSV lines into DataRecord objects.
   * Skips malformed rows and records errors for the final report.
   */
  protected parse(raw: RawData): DataRecord[] {
    console.log(`  [parse:CSV] Parsing CSV content...`);
    const lines = raw.content.trim().split('\n');
    const records: DataRecord[] = [];

    // Skip header line (first line)
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const parts = line.split(',');
      if (parts.length < 4) {
        this.errors.push(`Row ${i}: malformed CSV — expected 4 columns, got ${parts.length}`);
        continue;
      }

      const [id, name, rawValue, tagsStr] = parts;
      const value = parseFloat(rawValue);
      if (isNaN(value)) {
        this.errors.push(`Row ${i}: invalid numeric value "${rawValue}"`);
        continue;
      }

      records.push({
        id: id.trim(),
        name: name.trim(),
        value,
        tags: tagsStr.split('|').map(t => t.trim()).filter(Boolean),
      });
    }

    console.log(`  [parse:CSV] Parsed ${records.length} records (${this.errors.length} errors)`);
    return records;
  }
}

// ─── ConcreteClass 2: JsonImporter ───────────────────────────────────────────

/**
 * JsonImporter — ConcreteClass.
 *
 * Implements parse() for JSON format.
 * Overrides the transform() hook to normalize tag strings to lowercase —
 * a JSON-specific concern (APIs often return tags in mixed case).
 *
 * Demonstrates: optional hook override. The transform() step is called
 * by the template method regardless; the subclass opts into customizing it.
 */
export class JsonImporter extends ImportPipeline {
  protected getFormatName(): string {
    return 'JSON';
  }

  /**
   * parse() — Primitive operation implementation for JSON.
   *
   * Accepts an array of objects or a { data: [...] } wrapper.
   */
  protected parse(raw: RawData): DataRecord[] {
    console.log(`  [parse:JSON] Parsing JSON content...`);

    let items: unknown[];
    try {
      const parsed: unknown = JSON.parse(raw.content);
      if (Array.isArray(parsed)) {
        items = parsed;
      } else if (
        parsed !== null &&
        typeof parsed === 'object' &&
        'data' in parsed &&
        Array.isArray((parsed as { data: unknown }).data)
      ) {
        items = (parsed as { data: unknown[] }).data;
      } else {
        throw new Error('Expected JSON array or { data: [...] } object');
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new Error(`[JSON] Parse error: ${msg}`);
    }

    const records: DataRecord[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (typeof item !== 'object' || item === null) {
        this.errors.push(`Item ${i}: expected object, got ${typeof item}`);
        continue;
      }

      const obj = item as Record<string, unknown>;
      const id = String(obj['id'] ?? obj['record_id'] ?? '');
      const name = String(obj['name'] ?? obj['record_name'] ?? '');
      const value = Number(obj['value'] ?? obj['amount'] ?? 0);
      const rawTags = obj['tags'] ?? obj['tag_list'] ?? [];
      const tags = Array.isArray(rawTags) ? rawTags.map(String) : [String(rawTags)];

      if (!id) {
        this.errors.push(`Item ${i}: missing required field "id"`);
        continue;
      }

      records.push({ id, name, value, tags });
    }

    console.log(`  [parse:JSON] Parsed ${records.length} records (${this.errors.length} errors)`);
    return records;
  }

  /**
   * transform() — HOOK OVERRIDE.
   *
   * JSON-specific transformation: normalizes all tag strings to lowercase.
   * The template method calls this after parse() — we don't call it ourselves.
   * This is the Hollywood Principle: the abstract class calls us.
   */
  protected override transform(records: DataRecord[]): DataRecord[] {
    console.log(`  [transform:JSON] Normalizing ${records.length} records (lowercasing tags)...`);
    return records.map(r => ({
      ...r,
      tags: r.tags.map(t => t.toLowerCase()),
      name: r.name.trim(),
    }));
  }
}

// ─── ConcreteClass 3: XmlImporter ────────────────────────────────────────────

/**
 * XmlImporter — ConcreteClass.
 *
 * Implements parse() for XML format (regex-based for demo simplicity;
 * production code would use fast-xml-parser or similar).
 *
 * Overrides both transform() (hook) and onAfterLoad() (hook) to demonstrate
 * multiple hook overrides for a format with extra requirements.
 */
export class XmlImporter extends ImportPipeline {
  private auditLog: string[] = [];

  protected getFormatName(): string {
    return 'XML';
  }

  /**
   * parse() — Primitive operation implementation for XML.
   *
   * Extracts <record>...</record> elements via regex.
   */
  protected parse(raw: RawData): DataRecord[] {
    console.log(`  [parse:XML] Parsing XML content...`);
    const records: DataRecord[] = [];
    const recordMatches = raw.content.matchAll(/<record>([\s\S]*?)<\/record>/g);

    let i = 0;
    for (const match of recordMatches) {
      const block = match[1];
      const idMatch = block.match(/<id>(.*?)<\/id>/);
      const nameMatch = block.match(/<name>(.*?)<\/name>/);
      const valueMatch = block.match(/<value>(.*?)<\/value>/);
      const tagsMatch = block.match(/<tags>(.*?)<\/tags>/);

      if (!idMatch || !nameMatch || !valueMatch) {
        this.errors.push(`Record ${i}: missing required XML element (id, name, or value)`);
        i++;
        continue;
      }

      const value = parseFloat(valueMatch[1]);
      if (isNaN(value)) {
        this.errors.push(`Record ${i}: invalid numeric value "${valueMatch[1]}"`);
        i++;
        continue;
      }

      records.push({
        id: idMatch[1].trim(),
        name: nameMatch[1].trim(),
        value,
        tags: tagsMatch ? tagsMatch[1].split(',').map(t => t.trim()).filter(Boolean) : [],
      });
      i++;
    }

    console.log(`  [parse:XML] Parsed ${records.length} records (${this.errors.length} errors)`);
    return records;
  }

  /**
   * transform() — HOOK OVERRIDE.
   *
   * XML payloads often contain extra whitespace and business-rule violations.
   * This hook strips whitespace and enforces a maximum value cap.
   */
  protected override transform(records: DataRecord[]): DataRecord[] {
    console.log(`  [transform:XML] Sanitizing XML records...`);
    const MAX_VALUE = 999_999;
    return records.map(r => ({
      ...r,
      name: r.name.replace(/\s+/g, ' ').trim(),
      value: Math.min(r.value, MAX_VALUE),
    }));
  }

  /**
   * onAfterLoad() — HOOK OVERRIDE.
   *
   * XML imports from legacy systems require a compliance audit trail.
   * This hook records that a load occurred — without modifying the template method.
   * The abstract class calls us; we don't manage the pipeline.
   */
  protected override onAfterLoad(records: readonly DataRecord[]): void {
    const timestamp = new Date().toISOString();
    this.auditLog.push(`[${timestamp}] XML import: ${records.length} records loaded`);
    console.log(`  [onAfterLoad:XML] Audit entry written (${records.length} records at ${timestamp})`);
  }

  /** Expose the audit log for inspection or compliance reporting */
  public getAuditLog(): readonly string[] {
    return this.auditLog;
  }
}

// ─── Functional Variant ───────────────────────────────────────────────────────

/**
 * Functional variant of Template Method using higher-order functions.
 *
 * NOTE: This HOF approach is technically closer to Strategy than Template Method
 * because parse() is injected as a parameter (composition), not inherited.
 * The skeleton is still fixed by the factory — but the "must not bypass"
 * guarantee of inheritance is traded for runtime flexibility.
 *
 * Use class-based Template Method when:
 *   - The skeleton MUST be invariant (framework contract, no exceptions)
 *   - The Hollywood Principle must be structurally enforced
 * Use functional variant when:
 *   - You want to swap the parse function at runtime
 *   - You prefer composition over inheritance for testability
 */

export type ParseFn = (raw: RawData) => DataRecord[];
export type TransformFn = (records: DataRecord[]) => DataRecord[];

export interface PipelineSteps {
  readonly parse: ParseFn;
  readonly transform?: TransformFn;
}

/**
 * createImportPipeline — functional template method factory.
 *
 * Returns a `run` function with the same skeleton (validate → parse →
 * transform → load → report) as ImportPipeline.run(), but accepts injected
 * step functions instead of using inheritance.
 */
export function createImportPipeline(steps: PipelineSteps): (raw: RawData) => ImportResult {
  const { parse, transform = (r: DataRecord[]) => r } = steps;

  return function run(raw: RawData): ImportResult {
    const startTime = Date.now();
    const errors: string[] = [];

    // Step 1: validate (shared invariant)
    if (!raw.content?.trim()) {
      throw new Error('Validation failed: empty content');
    }

    // Step 2: parse (injected — the "abstract operation" as a function parameter)
    const parsed = parse(raw);

    // Step 3: transform (injected hook — optional, defaults to identity)
    const transformed = transform(parsed);

    const durationMs = Date.now() - startTime;

    // Step 4: report (shared invariant)
    const stats: ImportStats = {
      totalRows: transformed.length + errors.length,
      validRows: transformed.length,
      skippedRows: errors.length,
      format: raw.format,
      source: raw.source,
      durationMs,
    };

    return {
      success: errors.length === 0,
      stats,
      records: transformed,
      report: `Imported ${transformed.length} records from ${raw.source} in ${durationMs}ms`,
      errors: [...errors],
    };
  };
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

const CSV_SAMPLE = `id,name,value,tags
rec-001,Alpha Widget,42.5,electronics|gadget
rec-002,Beta Gadget,17.0,electronics
rec-003,Gamma Tool,88.99,tools|hardware|pro
bad-row,missing-fields
rec-004,Delta Device,12.0,devices`;

const JSON_SAMPLE = JSON.stringify([
  { id: 'j001', name: 'JSON Item One', value: 55, tags: ['CATEGORY_A', 'FEATURED'] },
  { id: 'j002', name: 'JSON Item Two  ', value: 72.5, tags: ['category_b'] },
  { id: 'j003', name: 'JSON Item Three', value: 9, tags: ['clearance', 'SALE'] },
]);

const XML_SAMPLE = `<?xml version="1.0"?>
<records>
  <record>
    <id>x001</id>
    <name>  XML Record One  </name>
    <value>150.0</value>
    <tags>alpha,beta</tags>
  </record>
  <record>
    <id>x002</id>
    <name>XML Record Two</name>
    <value>2500000</value>
    <tags>gamma,delta,epsilon</tags>
  </record>
  <record>
    <id>x003</id>
    <name>XML Record Three</name>
    <value>not-a-number</value>
  </record>
</records>`;

async function demo(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('  Template Method Pattern Demo — Data Import Pipeline');
  console.log('═══════════════════════════════════════════════════════════════');
  console.log();
  console.log('The SAME run() skeleton is called on all three processors.');
  console.log('Only parse() (and optionally transform/onAfterLoad) differ.\n');

  const cases: Array<{ label: string; pipeline: ImportPipeline; raw: RawData }> = [
    {
      label: 'CSV Import (primitive op only — no hook overrides)',
      pipeline: new CsvImporter(),
      raw: { content: CSV_SAMPLE, format: 'csv', source: 'products.csv' },
    },
    {
      label: 'JSON Import (parse + transform hook override)',
      pipeline: new JsonImporter(),
      raw: { content: JSON_SAMPLE, format: 'json', source: 'api-export.json' },
    },
    {
      label: 'XML Import (parse + transform + onAfterLoad hooks)',
      pipeline: new XmlImporter(),
      raw: { content: XML_SAMPLE, format: 'xml', source: 'legacy-system.xml' },
    },
  ];

  for (const { label, pipeline, raw } of cases) {
    const bar = '─'.repeat(Math.max(0, 58 - label.length));
    console.log(`─── ${label} ${bar}`);
    const result = pipeline.run(raw);
    console.log(result.report);
    if (result.errors.length > 0) {
      console.log(`  Parse errors: ${result.errors.join(' | ')}`);
    }
    console.log();
  }

  // Demonstrate the onAfterLoad audit log from XmlImporter
  const xmlPipeline = cases[2].pipeline as XmlImporter;
  console.log('─── XML Audit Log (from onAfterLoad hook) ───────────────────────');
  xmlPipeline.getAuditLog().forEach(entry => console.log(' ', entry));
  console.log();

  // Functional variant
  console.log('─── Functional Variant ──────────────────────────────────────────');
  const fnPipeline = createImportPipeline({
    parse: (raw) => {
      const items = JSON.parse(raw.content) as Array<{ id: string; name: string; value: number; tags: string[] }>;
      return items.map(item => ({ id: item.id, name: item.name, value: item.value, tags: item.tags }));
    },
    transform: (records) => records.map(r => ({ ...r, value: r.value * 1.1 })), // 10% markup
  });
  const fnResult = fnPipeline({ content: JSON_SAMPLE, format: 'json', source: 'fn-demo' });
  console.log(`Functional pipeline: ${fnResult.stats.validRows} records`);
  console.log(`First record value after 10% markup: ${fnResult.records[0]?.value.toFixed(2)}`);

  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log('  Key observation: run() was called identically on all three.');
  console.log('  The skeleton never changed. Only parse() differed per format.');
  console.log('  XmlImporter added audit logging via the onAfterLoad() hook.');
  console.log('═══════════════════════════════════════════════════════════════');
}

demo().catch(console.error);

// ─── Export-Domain Variant (matches test suite) ────────────────────────────────

/** Domain value object for export records. */
export type ExportRecord = { id: string; [key: string]: unknown };

export interface ExportResult {
  format: string;
  recordCount: number;
  output: string;
  exportedAt: Date;
  durationMs: number;
  metadata: { [key: string]: string };
}

/**
 * DataExporter — Abstract class with template method `export()`.
 *
 * Fixed steps: validate → (hook) transformRecord → formatOutput → (hook) onAfterDeliver
 * Abstract primitive: formatOutput(), getFormatName()
 * Hook operations: transformRecord(), onAfterDeliver(), buildMetadata()
 */
export abstract class DataExporter {
  /** Template method — pipeline skeleton, sealed by convention. */
  public export(records: ExportRecord[]): ExportResult {
    const start = Date.now();
    this.validate(records);
    this.onBeforeExport();
    const transformed = records.map(r => this.transformRecord(r));
    const output = this.formatOutput(transformed);
    const result: ExportResult = {
      format: this.getFormatName(),
      recordCount: records.length,
      output,
      exportedAt: new Date(),
      durationMs: Date.now() - start,
      metadata: this.buildMetadata(records, output),
    };
    this.onAfterDeliver(result);
    return result;
  }

  private validate(records: ExportRecord[]): void {
    if (records.length === 0) throw new Error('no records to export');
    for (const r of records) {
      if (!r['id']) throw new Error("missing required 'id' field");
    }
  }

  protected abstract getFormatName(): string;
  protected abstract formatOutput(records: ExportRecord[]): string;

  // Hook operations — default no-ops
  protected onBeforeExport(): void {}
  protected transformRecord(record: ExportRecord): ExportRecord { return record; }
  protected onAfterDeliver(_result: ExportResult): void {}
  protected buildMetadata(_records: ExportRecord[], _output: string): { [key: string]: string } { return {}; }
}

// ─── Concrete Exporters ───────────────────────────────────────────────────────

export class CsvExporter extends DataExporter {
  constructor(private readonly delimiter: string = ',') { super(); }

  protected getFormatName(): string { return 'CSV'; }

  protected formatOutput(records: ExportRecord[]): string {
    if (records.length === 0) return '';
    const keys = Object.keys(records[0]).filter(k => k !== '__row') as Array<keyof typeof records[0]>;
    const d = this.delimiter;
    const escape = (v: unknown): string => {
      const s = String(v ?? '');
      return s.includes(d) || s.includes('\n') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = keys.join(d);
    const rows = records.map(r => keys.map(k => escape(r[k])).join(d));
    return [header, ...rows].join('\n');
  }

  protected override buildMetadata(records: ExportRecord[], _output: string): { [key: string]: string } {
    const keys = records.length > 0 ? Object.keys(records[0]).filter(k => k !== '__row') : [];
    return { delimiter: this.delimiter, columnCount: String(keys.length) };
  }
}

export class XlsxExporter extends DataExporter {
  private _rowIndex = 0;

  protected getFormatName(): string { return 'XLSX'; }

  protected override onBeforeExport(): void { this._rowIndex = 0; }

  protected override transformRecord(record: ExportRecord): ExportRecord {
    this._rowIndex++;
    return { ...record, __row: this._rowIndex };
  }

  protected formatOutput(records: ExportRecord[]): string {
    const dataKeys = Object.keys(records[0] ?? {}).filter(k => k !== '__row');
    const cellsForRow = (r: ExportRecord) =>
      dataKeys.map(k => `    <cell col="${k}">${r[k]}</cell>`).join('\n');

    const rows = records.map(r =>
      `  <row index="${r['__row']}">\n${cellsForRow(r)}\n  </row>`
    ).join('\n');

    return `<workbook>\n<sheet name="Export">\n${rows}\n</sheet>\n</workbook>`;
  }

  protected override buildMetadata(records: ExportRecord[], _output: string): { [key: string]: string } {
    const columnCount = records.length > 0
      ? Object.keys(records[0]).filter(k => k !== '__row').length
      : 0;
    return { sheetName: 'Export', rowCount: String(records.length), columnCount: String(columnCount) };
  }
}

export class PdfExporter extends DataExporter {
  constructor(
    private readonly title: string = 'Export',
    private readonly sensitiveFields: string[] = [],
  ) { super(); }

  protected getFormatName(): string { return 'PDF'; }

  protected override transformRecord(record: ExportRecord): ExportRecord {
    if (this.sensitiveFields.length === 0) return record;
    const masked: ExportRecord = { ...record };
    for (const field of this.sensitiveFields) {
      const val = String(masked[field] ?? '');
      masked[field] = val.length > 2 ? val.slice(0, 2) + '*'.repeat(val.length - 2) : val;
    }
    return masked;
  }

  protected formatOutput(records: ExportRecord[]): string {
    const border = '═'.repeat(50);
    const lines: string[] = [border, `  ${this.title}`, border];
    records.forEach((r, i) => {
      lines.push(`Record ${i + 1}:`);
      for (const [k, v] of Object.entries(r)) {
        lines.push(`  ${k}: ${v}`);
      }
    });
    lines.push(border);
    return lines.join('\n');
  }

  protected override onAfterDeliver(result: ExportResult): void {
    console.log(`[Audit log] PDF export "${this.title}" — ${result.recordCount} records at ${result.exportedAt.toISOString()}`);
  }

  protected override buildMetadata(records: ExportRecord[], _output: string): { [key: string]: string } {
    return {
      title: this.title,
      ...(this.sensitiveFields.length > 0 ? { maskedFields: this.sensitiveFields.join(',') } : {}),
    };
  }
}
