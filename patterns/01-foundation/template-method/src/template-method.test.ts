import { describe, it, expect, vi } from 'vitest';
import {
  ImportPipeline,
  CsvImporter,
  JsonImporter,
  XmlImporter,
  createImportPipeline,
  type DataRecord,
  type RawData,
  type ImportResult,
} from './template-method.js';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const CSV_CONTENT = [
  'id,name,value,tags',
  'r001,Alpha,42.5,electronics|gadget',
  'r002,Beta,17.0,electronics',
  'r003,Gamma,88.99,tools|hardware',
].join('\n');

const CSV_WITH_ERROR = [
  'id,name,value,tags',
  'r001,Alpha,42.5,electronics',
  'bad-row,only-two-cols',      // malformed — only 2 columns
  'r002,Beta,17.0,tools',
].join('\n');

const JSON_CONTENT = JSON.stringify([
  { id: 'j001', name: 'JSON One', value: 55, tags: ['CAT_A', 'FEATURED'] },
  { id: 'j002', name: 'JSON Two', value: 72.5, tags: ['cat_b'] },
]);

const XML_CONTENT = `<records>
  <record><id>x001</id><name>XML One</name><value>150.0</value><tags>alpha,beta</tags></record>
  <record><id>x002</id><name>XML Two</name><value>2500000</value><tags>gamma</tags></record>
</records>`;

const csvRaw: RawData = { content: CSV_CONTENT, format: 'csv', source: 'test.csv' };
const jsonRaw: RawData = { content: JSON_CONTENT, format: 'json', source: 'test.json' };
const xmlRaw: RawData  = { content: XML_CONTENT,  format: 'xml',  source: 'test.xml'  };

// ─── Test 1: Core behavior — same run() skeleton, different parse() ───────────

describe('Template Method: core behavior — same pipeline skeleton, only parse() differs', () => {
  it('CsvImporter.run() parses 3 records from valid CSV', () => {
    const result = new CsvImporter().run(csvRaw);

    expect(result.success).toBe(true);
    expect(result.stats.validRows).toBe(3);
    expect(result.stats.format).toBe('csv');
    expect(result.stats.source).toBe('test.csv');
  });

  it('JsonImporter.run() parses 2 records from valid JSON', () => {
    const result = new JsonImporter().run(jsonRaw);

    expect(result.success).toBe(true);
    expect(result.stats.validRows).toBe(2);
    expect(result.records[0].id).toBe('j001');
    expect(result.records[1].id).toBe('j002');
  });

  it('XmlImporter.run() parses 2 records from valid XML', () => {
    const result = new XmlImporter().run(xmlRaw);

    expect(result.success).toBe(true);
    expect(result.stats.validRows).toBe(2);
    expect(result.records[0].id).toBe('x001');
    expect(result.records[1].id).toBe('x002');
  });

  it('all three pipelines return the same ImportResult shape', () => {
    const results: ImportResult[] = [
      new CsvImporter().run(csvRaw),
      new JsonImporter().run(jsonRaw),
      new XmlImporter().run(xmlRaw),
    ];

    for (const result of results) {
      expect(typeof result.success).toBe('boolean');
      expect(typeof result.stats.validRows).toBe('number');
      expect(typeof result.stats.skippedRows).toBe('number');
      expect(typeof result.stats.durationMs).toBe('number');
      expect(typeof result.report).toBe('string');
      expect(Array.isArray(result.errors)).toBe(true);
      expect(Array.isArray(result.records)).toBe(true);
    }
  });
});

// ─── Test 2: Validate step — shared concrete step enforced across all formats ──

describe('Template Method: validate step is always enforced (shared concrete step)', () => {
  it('throws on empty content — all importers share this invariant validation', () => {
    const emptyRaw: RawData = { content: '', format: 'csv', source: 'test.csv' };

    expect(() => new CsvImporter().run(emptyRaw)).toThrow(/Validation failed.*empty content/);
    expect(() => new JsonImporter().run({ ...emptyRaw, format: 'json' })).toThrow(/Validation failed/);
    expect(() => new XmlImporter().run({ ...emptyRaw, format: 'xml' })).toThrow(/Validation failed/);
  });

  it('throws on whitespace-only content', () => {
    const wsRaw: RawData = { content: '   \n  ', format: 'csv', source: 'test.csv' };
    expect(() => new CsvImporter().run(wsRaw)).toThrow(/Validation failed/);
  });

  it('CSV format records malformed rows as errors (not thrown exceptions)', () => {
    const raw: RawData = { content: CSV_WITH_ERROR, format: 'csv', source: 'test.csv' };
    const result = new CsvImporter().run(raw);

    expect(result.success).toBe(false);
    expect(result.stats.validRows).toBe(2);
    expect(result.stats.skippedRows).toBe(1);
    expect(result.errors.length).toBe(1);
    expect(result.errors[0]).toMatch(/malformed CSV/);
  });
});

// ─── Test 3: Hook operations — default no-op vs. subclass override ────────────

describe('Template Method: hooks — subclasses override only what they need', () => {
  it('JsonImporter overrides transform() hook — all tags are lowercased', () => {
    // Input has mixed-case tags: ['CAT_A', 'FEATURED']
    const result = new JsonImporter().run(jsonRaw);

    const tags0 = result.records[0].tags;
    expect(tags0).toContain('cat_a');
    expect(tags0).toContain('featured');
    expect(tags0).not.toContain('CAT_A');
    expect(tags0).not.toContain('FEATURED');
  });

  it('CsvImporter does NOT override transform() — tags are untouched', () => {
    // CSV input has tags: 'electronics|gadget' — no case normalization expected
    const result = new CsvImporter().run(csvRaw);

    // Tags should pass through the default identity transform unchanged
    expect(result.records[0].tags).toContain('electronics');
    expect(result.records[0].tags).toContain('gadget');
  });

  it('XmlImporter overrides transform() hook — value is capped at 999,999', () => {
    // XML fixture has a record with value=2500000, which exceeds the cap
    const result = new XmlImporter().run(xmlRaw);

    const bigRecord = result.records.find(r => r.id === 'x002');
    expect(bigRecord).toBeDefined();
    expect(bigRecord!.value).toBe(999_999); // capped by the transform hook
  });

  it('XmlImporter overrides onAfterLoad() hook — audit log is written', () => {
    const importer = new XmlImporter();
    importer.run(xmlRaw);

    const auditLog = importer.getAuditLog();
    expect(auditLog.length).toBe(1);
    expect(auditLog[0]).toMatch(/XML import.*records loaded/);
  });

  it('CsvImporter does NOT write audit log (inherits default no-op onAfterLoad)', () => {
    const consoleSpy = vi.spyOn(console, 'log');
    new CsvImporter().run(csvRaw);

    const auditCalls = consoleSpy.mock.calls.filter(
      args => typeof args[0] === 'string' && args[0].includes('Audit')
    );
    expect(auditCalls.length).toBe(0);
    consoleSpy.mockRestore();
  });
});

// ─── Test 4: Extensibility — new ConcreteClass without modifying abstract ──────

describe('Template Method: extensibility — new ConcreteClass works without modifying ImportPipeline', () => {
  /**
   * TsvImporter is a NEW format created entirely within this test.
   * It did not exist when ImportPipeline was written.
   * We only implement the two abstract methods (parse + getFormatName).
   * All pipeline steps (validate, load, buildResult) are inherited.
   */
  class TsvImporter extends ImportPipeline {
    protected getFormatName(): string {
      return 'TSV';
    }

    protected parse(raw: RawData): DataRecord[] {
      const lines = raw.content.trim().split('\n').slice(1); // skip header
      const records: DataRecord[] = [];
      for (const line of lines) {
        const [id, name, rawValue, tagsStr] = line.split('\t');
        if (!id || !name || !rawValue) continue;
        const value = parseFloat(rawValue);
        if (isNaN(value)) continue;
        records.push({
          id: id.trim(),
          name: name.trim(),
          value,
          tags: tagsStr ? tagsStr.split('|').map(t => t.trim()) : [],
        });
      }
      return records;
    }
  }

  const TSV_CONTENT = ['id\tname\tvalue\ttags', 'tsv001\tTSV Alpha\t99.9\ttagA|tagB'].join('\n');
  const tsvRaw: RawData = { content: TSV_CONTENT, format: 'csv', source: 'data.tsv' };

  it('new TsvImporter participates in the full pipeline without any ImportPipeline changes', () => {
    const result = new TsvImporter().run(tsvRaw);

    expect(result.stats.validRows).toBe(1);
    expect(result.records[0].id).toBe('tsv001');
    expect(result.records[0].value).toBe(99.9);
    expect(result.records[0].tags).toContain('tagA');
  });

  it('new TsvImporter still enforces shared validate step', () => {
    const emptyRaw: RawData = { content: '', format: 'csv', source: 'empty.tsv' };
    expect(() => new TsvImporter().run(emptyRaw)).toThrow(/Validation failed/);
  });

  it('new TsvImporter inherits default no-op hooks (no transform side effects)', () => {
    const result = new TsvImporter().run(tsvRaw);

    // Default transform = identity, default onAfterLoad = no-op
    // Tags should be unchanged from parse output
    expect(result.records[0].tags).toContain('tagA');
    expect(result.records[0].tags).toContain('tagB');
  });

  it('new TsvImporter with custom transform hook works correctly', () => {
    class TsvWithUppercaseImporter extends TsvImporter {
      protected override transform(records: DataRecord[]): DataRecord[] {
        return records.map(r => ({ ...r, name: r.name.toUpperCase() }));
      }
    }

    const result = new TsvWithUppercaseImporter().run(tsvRaw);
    expect(result.records[0].name).toBe('TSV ALPHA');
  });
});

// ─── Test 5: Functional variant ───────────────────────────────────────────────

describe('Template Method: functional variant via createImportPipeline()', () => {
  it('runs the same validate → parse → transform → report skeleton', () => {
    const pipeline = createImportPipeline({
      parse: () => [
        { id: 'fn001', name: 'Functional One', value: 10, tags: ['test'] },
      ],
    });

    const result = pipeline({ content: 'any-content', format: 'json', source: 'fn-test' });

    expect(result.stats.validRows).toBe(1);
    expect(result.records[0].id).toBe('fn001');
    expect(result.success).toBe(true);
  });

  it('functional pipeline applies optional transform when provided', () => {
    const pipeline = createImportPipeline({
      parse: (raw) => {
        const items = JSON.parse(raw.content) as Array<{ id: string; name: string; value: number; tags: string[] }>;
        return items.map(i => ({ id: i.id, name: i.name, value: i.value, tags: i.tags }));
      },
      transform: (records) => records.map(r => ({ ...r, value: r.value * 2 })),
    });

    const result = pipeline(jsonRaw);
    // value was 55 → should be 110 after 2x transform
    expect(result.records[0].value).toBe(110);
  });

  it('functional pipeline uses identity transform when none is provided', () => {
    const pipeline = createImportPipeline({
      parse: () => [{ id: 'x', name: 'X', value: 7, tags: [] }],
    });

    const result = pipeline({ content: 'x', format: 'json', source: 'x' });
    expect(result.records[0].value).toBe(7); // unchanged
  });

  it('functional pipeline throws on empty content (validate step enforced)', () => {
    const pipeline = createImportPipeline({
      parse: () => [],
    });

    expect(() => pipeline({ content: '', format: 'json', source: 'empty' })).toThrow(/Validation failed/);
  });
});

// ─── Test 6: ImportResult shape is always complete ────────────────────────────

describe('Template Method: ImportResult always has a complete shape', () => {
  it('ImportResult from CsvImporter has all required fields', () => {
    const result: ImportResult = new CsvImporter().run(csvRaw);

    expect(typeof result.success).toBe('boolean');
    expect(result.stats).toBeDefined();
    expect(typeof result.stats.totalRows).toBe('number');
    expect(typeof result.stats.validRows).toBe('number');
    expect(typeof result.stats.skippedRows).toBe('number');
    expect(typeof result.stats.durationMs).toBe('number');
    expect(result.stats.durationMs).toBeGreaterThanOrEqual(0);
    expect(typeof result.report).toBe('string');
    expect(result.report.length).toBeGreaterThan(0);
    expect(Array.isArray(result.errors)).toBe(true);
    expect(Array.isArray(result.records)).toBe(true);
  });

  it('report string includes format and source', () => {
    const result = new CsvImporter().run(csvRaw);
    expect(result.report).toContain('CSV');
    expect(result.report).toContain('test.csv');
  });
});
