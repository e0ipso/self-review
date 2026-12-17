// Tests for the walkthrough guide parser and the tolerant reconciliation
// with the diff file list. The real xmllint-wasm validator runs here (no
// mocks): defective documents are an expected real-world state, and the
// tolerance contract — failures are values, never exceptions — is the
// behavior under test. If parseGuideXml is ever changed to throw on bad
// input, the failure-mode tests below fail.

import { describe, it, expect } from 'vitest';
import type { ReviewGuide } from './types';
import { parseGuideXml, reconcileGuide } from './guide-parser';

function guideXml(body: string, namespace = 'urn:self-review-guide:v2'): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<guide xmlns="${namespace}">`,
    body,
    '</guide>',
  ].join('\n');
}

/** A one-group guide around a single slice element. */
function sliceGuide(slice: string): string {
  return guideXml(
    ['  <group name="Only">', '    <rationale>r</rationale>', slice, '  </group>'].join('\n')
  );
}

const VALID_GUIDE = guideXml(
  [
    '  <overview>Adds retry logic; start with the wrapper.</overview>',
    '  <group name="Core change">',
    '    <rationale>The retry wrapper everything else calls.</rationale>',
    '    <slice path="src/retry.ts">',
    '      <description>Adds the retry wrapper.</description>',
    '      <note line="12">',
    '        <text>Caps the delay before adding jitter.</text>',
    '        <check>Is the cap applied before the jitter?</check>',
    '      </note>',
    '      <note line="30"><text>Gives up after the last attempt.</text></note>',
    '    </slice>',
    '    <slice path="src/client.ts" new-start="10" new-end="24">',
    '      <description>Switches the client onto the wrapper.</description>',
    '    </slice>',
    '  </group>',
    '  <group name="Cleanup">',
    '    <rationale>Removes what the wrapper replaces.</rationale>',
    '    <slice path="src/client.ts" new-start="40" new-end="60" old-start="38" old-end="51">',
    '      <description>Drops the hand-rolled retry loop.</description>',
    '      <note line="44" side="old"><text>The old loop retried forever.</text></note>',
    '    </slice>',
    '    <slice path="src/retry.test.ts"><description>Unit tests for backoff timing.</description></slice>',
    '  </group>',
  ].join('\n')
);

describe('parseGuideXml', () => {
  it('parses a valid v2 guide, preserving group, slice and note order', async () => {
    const result = await parseGuideXml(VALID_GUIDE);

    expect(result).toEqual({
      ok: true,
      guide: {
        overview: 'Adds retry logic; start with the wrapper.',
        groups: [
          {
            name: 'Core change',
            rationale: 'The retry wrapper everything else calls.',
            slices: [
              {
                path: 'src/retry.ts',
                description: 'Adds the retry wrapper.',
                notes: [
                  {
                    line: 12,
                    side: 'new',
                    text: 'Caps the delay before adding jitter.',
                    check: 'Is the cap applied before the jitter?',
                  },
                  { line: 30, side: 'new', text: 'Gives up after the last attempt.' },
                ],
              },
              {
                path: 'src/client.ts',
                description: 'Switches the client onto the wrapper.',
                newLines: { start: 10, end: 24 },
                notes: [],
              },
            ],
          },
          {
            name: 'Cleanup',
            rationale: 'Removes what the wrapper replaces.',
            slices: [
              {
                path: 'src/client.ts',
                description: 'Drops the hand-rolled retry loop.',
                newLines: { start: 40, end: 60 },
                oldLines: { start: 38, end: 51 },
                notes: [{ line: 44, side: 'old', text: 'The old loop retried forever.' }],
              },
              {
                path: 'src/retry.test.ts',
                description: 'Unit tests for backoff timing.',
                notes: [],
              },
            ],
          },
        ],
      },
    });
  });

  it('keeps a file split across two groups as separate ranged slices', async () => {
    const result = await parseGuideXml(VALID_GUIDE);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const clientSlices = result.guide.groups.flatMap(group =>
      group.slices.filter(slice => slice.path === 'src/client.ts').map(slice => [group.name, slice])
    );
    expect(clientSlices).toEqual([
      ['Core change', expect.objectContaining({ newLines: { start: 10, end: 24 } })],
      ['Cleanup', expect.objectContaining({ newLines: { start: 40, end: 60 } })],
    ]);
  });

  it('reads a slice without line attributes as a whole-file slice', async () => {
    const result = await parseGuideXml(
      sliceGuide('<slice path="a.ts"><description>d</description></slice>')
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const [slice] = result.guide.groups[0].slices;
    expect(slice).toEqual({ path: 'a.ts', description: 'd', notes: [] });
    expect(slice).not.toHaveProperty('newLines');
    expect(slice).not.toHaveProperty('oldLines');
  });

  it('parses a minimal guide with no overview and no groups', async () => {
    const result = await parseGuideXml(
      '<?xml version="1.0" encoding="UTF-8"?>\n<guide xmlns="urn:self-review-guide:v2" />'
    );

    expect(result).toEqual({ ok: true, guide: { groups: [] } });
  });

  it('normalizes singular group, slice and note elements into arrays', async () => {
    // fast-xml-parser yields a bare value for singular elements; this pins
    // the normalization.
    const result = await parseGuideXml(
      sliceGuide(
        '<slice path="a.ts"><description>d</description><note line="1"><text>t</text></note></slice>'
      )
    );

    expect(result).toEqual({
      ok: true,
      guide: {
        groups: [
          {
            name: 'Only',
            rationale: 'r',
            slices: [
              { path: 'a.ts', description: 'd', notes: [{ line: 1, side: 'new', text: 't' }] },
            ],
          },
        ],
      },
    });
  });

  it('decodes text and attributes exactly once and keeps CDATA literal', async () => {
    const result = await parseGuideXml(
      guideXml(
        [
          '  <overview>Keep <![CDATA[&amp;]]> as typed</overview>',
          '  <group name="R&amp;D">',
          '    <rationale>Writes &amp;lt; literally</rationale>',
          '    <slice path="docs/a&amp;b.md">',
          '      <description>Line one&#13;&#10;line two</description>',
          '      <note line="&#51;"><text>&lt;T&gt;</text><check>Is &quot;x&quot; set?</check></note>',
          '    </slice>',
          '  </group>',
        ].join('\n')
      )
    );

    expect(result).toEqual({
      ok: true,
      guide: {
        overview: 'Keep &amp; as typed',
        groups: [
          {
            name: 'R&D',
            rationale: 'Writes &lt; literally',
            slices: [
              {
                path: 'docs/a&b.md',
                description: 'Line one\r\nline two',
                notes: [{ line: 3, side: 'new', text: '<T>', check: 'Is "x" set?' }],
              },
            ],
          },
        ],
      },
    });
  });

  it('keeps the text around processing instructions and comments', async () => {
    const result = await parseGuideXml(
      sliceGuide(
        [
          '<slice path="a.ts">',
          '<description>Before <?note here?> after</description>',
          '<note line="1"><text>One <!-- c --> two</text><check>Is <?pi?>it?</check></note>',
          '</slice>',
        ].join('')
      )
    );

    expect(result).toEqual({
      ok: true,
      guide: {
        groups: [
          {
            name: 'Only',
            rationale: 'r',
            slices: [
              {
                path: 'a.ts',
                description: 'Before  after',
                notes: [{ line: 1, side: 'new', text: 'One  two', check: 'Is it?' }],
              },
            ],
          },
        ],
      },
    });
  });

  it('keeps values verbatim as strings and trims only surrounding whitespace of display text', async () => {
    const result = await parseGuideXml(
      guideXml(
        [
          '  <overview>',
          '    true',
          '  </overview>',
          '  <group name="007">',
          '    <rationale>  1e3  </rationale>',
          '    <slice path=" spaced.ts ">',
          '      <description>',
          '        00123',
          '      </description>',
          '    </slice>',
          '  </group>',
        ].join('\n')
      )
    );

    expect(result).toEqual({
      ok: true,
      guide: {
        overview: 'true',
        groups: [
          {
            name: '007',
            rationale: '1e3',
            slices: [{ path: ' spaced.ts ', description: '00123', notes: [] }],
          },
        ],
      },
    });
  });

  it('treats an empty check as no check', async () => {
    const result = await parseGuideXml(
      sliceGuide(
        [
          '<slice path="a.ts"><description>d</description>',
          '  <note line="2"><text>t</text><check>   </check></note>',
          '  <note line="3"><text>u</text><check/></note>',
          '</slice>',
        ].join('\n')
      )
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.guide.groups[0].slices[0].notes).toEqual([
      { line: 2, side: 'new', text: 't' },
      { line: 3, side: 'new', text: 'u' },
    ]);
  });

  it.each([
    ['new-start without new-end', 'new-start="3"', /new-start and new-end together/],
    ['new-end without new-start', 'new-end="3"', /new-start and new-end together/],
    [
      'old-start without old-end',
      'new-start="1" new-end="2" old-start="3"',
      /old-start and old-end/,
    ],
    ['old-end without old-start', 'old-end="3"', /old-start and old-end together/],
  ])('rejects a half-specified range (%s)', async (_label, attributes, reason) => {
    const result = await parseGuideXml(
      sliceGuide(`<slice path="a.ts" ${attributes}><description>d</description></slice>`)
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toMatch(reason);
      expect(result.reason).toContain('"a.ts"');
    }
  });

  it.each([
    ['new', 'new-start="9" new-end="3"'],
    ['old', 'old-start="9" old-end="3"'],
  ])('rejects a %s-side range whose start is after its end', async (side, attributes) => {
    const result = await parseGuideXml(
      sliceGuide(`<slice path="a.ts" ${attributes}><description>d</description></slice>`)
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toContain(`${side}-start 9 is after ${side}-end 3`);
    }
  });

  it('accepts a one-line range whose start equals its end', async () => {
    const result = await parseGuideXml(
      sliceGuide(
        '<slice path="a.ts" old-start="4" old-end="4"><description>d</description></slice>'
      )
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.guide.groups[0].slices[0].oldLines).toEqual({ start: 4, end: 4 });
    }
  });

  it('rejects a line number too large to represent exactly', async () => {
    const result = await parseGuideXml(
      sliceGuide(
        '<slice path="a.ts"><description>d</description><note line="99999999999999999999"><text>t</text></note></slice>'
      )
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toContain('99999999999999999999');
    }
  });

  it('returns a failure value for a v1 guide so the review degrades to the flat view', async () => {
    const result = await parseGuideXml(
      guideXml(
        [
          '  <group name="Core change">',
          '    <rationale>r</rationale>',
          '    <file path="src/retry.ts"><description>d</description></file>',
          '  </group>',
        ].join('\n'),
        'urn:self-review-guide:v1'
      )
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toContain('self-review-guide-v2 schema');
    }
  });

  it('returns a failure value for a v1 <file> element inside a v2 guide', async () => {
    const result = await parseGuideXml(
      sliceGuide('<file path="a.ts"><description>d</description></file>')
    );

    expect(result.ok).toBe(false);
  });

  it('returns a failure value for non-XML garbage instead of throwing', async () => {
    const result = await parseGuideXml('this is not XML at all <<<%%%');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toEqual(expect.any(String));
      expect(result.reason.length).toBeGreaterThan(0);
    }
  });

  it('returns a failure value for an empty string', async () => {
    const result = await parseGuideXml('');

    expect(result.ok).toBe(false);
  });

  it('returns a failure value for well-formed XML that violates the schema', async () => {
    // A group without a rationale is schema-invalid.
    const result = await parseGuideXml(
      guideXml(
        [
          '  <group name="Core change">',
          '    <slice path="src/retry.ts"><description>d</description></slice>',
          '  </group>',
        ].join('\n')
      )
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toEqual(expect.any(String));
    }
  });

  it('parses a guide that binds the correct namespace to a prefix', async () => {
    // Schema-valid: XSD validation is namespace-based, not prefix-based. An
    // LLM authoring from the schema alone may well emit this form.
    const result = await parseGuideXml(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<sg:guide xmlns:sg="urn:self-review-guide:v2">',
        '  <sg:overview>o</sg:overview>',
        '  <sg:group name="Core change">',
        '    <sg:rationale>r</sg:rationale>',
        '    <sg:slice path="a.ts" new-start="1" new-end="2">',
        '      <sg:description>d</sg:description>',
        '      <sg:note line="2" side="old"><sg:text>t</sg:text><sg:check>c</sg:check></sg:note>',
        '    </sg:slice>',
        '  </sg:group>',
        '</sg:guide>',
      ].join('\n')
    );

    expect(result).toEqual({
      ok: true,
      guide: {
        overview: 'o',
        groups: [
          {
            name: 'Core change',
            rationale: 'r',
            slices: [
              {
                path: 'a.ts',
                description: 'd',
                newLines: { start: 1, end: 2 },
                notes: [{ line: 2, side: 'old', text: 't', check: 'c' }],
              },
            ],
          },
        ],
      },
    });
  });

  it('reads every diff-identity attribute on the root into provenance', async () => {
    const base = '1'.repeat(40);
    const head = '2'.repeat(40);
    const fingerprint = 'f'.repeat(64);
    const result = await parseGuideXml(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        `<guide xmlns="urn:self-review-guide:v2" timestamp="2026-08-01T10:30:00Z"`,
        `  git-diff-args="main..feature" repository="/repo &amp; co"`,
        `  base-sha="${base}" head-sha="${head}" diff-fingerprint="${fingerprint}"`,
        `  remote-url="https://gitlab.com/o/r/-/merge_requests/7" remote-forge="gitlab"`,
        `  remote-base-sha="${base}" remote-head-sha="${head}" />`,
      ].join('\n')
    );

    expect(result).toEqual({
      ok: true,
      guide: {
        groups: [],
        provenance: {
          gitDiffArgs: 'main..feature',
          repository: '/repo & co',
          baseSha: base,
          headSha: head,
          diffFingerprint: fingerprint,
          remoteUrl: 'https://gitlab.com/o/r/-/merge_requests/7',
          remoteForge: 'gitlab',
          remoteBaseSha: base,
          remoteHeadSha: head,
        },
      },
    });
  });

  it('records only the provenance attributes present', async () => {
    const result = await parseGuideXml(
      guideXml('').replace('<guide ', `<guide base-sha="${'a'.repeat(64)}" `)
    );

    expect(result).toEqual({
      ok: true,
      guide: { groups: [], provenance: { baseSha: 'a'.repeat(64) } },
    });
  });

  it('leaves provenance out of an older v2 guide that has none', async () => {
    const result = await parseGuideXml(
      guideXml('').replace('<guide ', '<guide timestamp="2026-08-01T10:30:00Z" ')
    );

    expect(result).toEqual({ ok: true, guide: { groups: [] } });
  });

  it('returns a failure value for a malformed commit SHA', async () => {
    const result = await parseGuideXml(guideXml('').replace('<guide ', '<guide head-sha="HEAD" '));

    expect(result.ok).toBe(false);
  });

  it('returns a failure value for a document in the wrong namespace', async () => {
    const result = await parseGuideXml(
      '<?xml version="1.0" encoding="UTF-8"?>\n<guide xmlns="urn:self-review:v2" />'
    );

    expect(result.ok).toBe(false);
  });
});

describe('reconcileGuide', () => {
  const guide: ReviewGuide = {
    overview: 'o',
    groups: [
      {
        name: 'Core change',
        rationale: 'core',
        slices: [
          {
            path: 'src/retry.ts',
            description: 'wrapper',
            notes: [{ line: 3, side: 'new', text: 'caps the delay', check: 'capped?' }],
          },
          {
            path: 'src/client.ts',
            description: 'caller',
            newLines: { start: 1, end: 20 },
            notes: [],
          },
        ],
      },
      {
        name: 'Tests',
        rationale: 'tests',
        slices: [{ path: 'src/retry.test.ts', description: 'unit tests', notes: [] }],
      },
    ],
  };

  it('preserves group and slice order with their ranges and notes, appending unmentioned diff files to a terminal implicit group in diff order', () => {
    const resolved = reconcileGuide(guide, [
      'README.md',
      'src/client.ts',
      'src/retry.test.ts',
      'src/retry.ts',
      'zzz/last.ts',
    ]);

    expect(resolved).toEqual([
      {
        name: 'Core change',
        rationale: 'core',
        implicit: false,
        slices: [
          {
            path: 'src/retry.ts',
            description: 'wrapper',
            notes: [{ line: 3, side: 'new', text: 'caps the delay', check: 'capped?' }],
          },
          {
            path: 'src/client.ts',
            description: 'caller',
            newLines: { start: 1, end: 20 },
            notes: [],
          },
        ],
      },
      {
        name: 'Tests',
        rationale: 'tests',
        implicit: false,
        slices: [{ path: 'src/retry.test.ts', description: 'unit tests', notes: [] }],
      },
      {
        name: 'Everything else',
        implicit: true,
        slices: [
          { path: 'README.md', notes: [] },
          { path: 'zzz/last.ts', notes: [] },
        ],
      },
    ]);
  });

  it('drops slices whose path is not in the diff, and drops groups left empty', () => {
    const resolved = reconcileGuide(guide, ['src/client.ts']);

    expect(resolved).toEqual([
      {
        name: 'Core change',
        rationale: 'core',
        implicit: false,
        slices: [
          {
            path: 'src/client.ts',
            description: 'caller',
            newLines: { start: 1, end: 20 },
            notes: [],
          },
        ],
      },
    ]);
  });

  it('keeps every slice of a file split across groups and leaves the file out of the implicit group', () => {
    const split: ReviewGuide = {
      groups: [
        {
          name: 'First',
          rationale: 'r1',
          slices: [
            { path: 'a.ts', description: 'top half', newLines: { start: 1, end: 9 }, notes: [] },
          ],
        },
        {
          name: 'Second',
          rationale: 'r2',
          slices: [
            {
              path: 'a.ts',
              description: 'bottom half',
              newLines: { start: 10, end: 30 },
              notes: [],
            },
            {
              path: 'a.ts',
              description: 'deleted tail',
              oldLines: { start: 40, end: 45 },
              notes: [],
            },
          ],
        },
      ],
    };

    const resolved = reconcileGuide(split, ['a.ts', 'b.ts']);

    expect(resolved).toEqual([
      {
        name: 'First',
        rationale: 'r1',
        implicit: false,
        slices: [
          { path: 'a.ts', description: 'top half', newLines: { start: 1, end: 9 }, notes: [] },
        ],
      },
      {
        name: 'Second',
        rationale: 'r2',
        implicit: false,
        slices: [
          { path: 'a.ts', description: 'bottom half', newLines: { start: 10, end: 30 }, notes: [] },
          {
            path: 'a.ts',
            description: 'deleted tail',
            oldLines: { start: 40, end: 45 },
            notes: [],
          },
        ],
      },
      { name: 'Everything else', implicit: true, slices: [{ path: 'b.ts', notes: [] }] },
    ]);
  });

  it('puts every diff file into the implicit group when the guide has no groups', () => {
    const resolved = reconcileGuide({ groups: [] }, ['b.ts', 'a.ts']);

    expect(resolved).toEqual([
      {
        name: 'Everything else',
        implicit: true,
        slices: [
          { path: 'b.ts', notes: [] },
          { path: 'a.ts', notes: [] },
        ],
      },
    ]);
  });

  it('omits the implicit group when the guide accounts for every diff file', () => {
    const resolved = reconcileGuide(guide, ['src/retry.ts', 'src/client.ts', 'src/retry.test.ts']);

    expect(resolved).toHaveLength(2);
    expect(resolved.every(group => !group.implicit)).toBe(true);
  });

  it('returns an empty result for an empty diff', () => {
    expect(reconcileGuide(guide, [])).toEqual([]);
  });
});
