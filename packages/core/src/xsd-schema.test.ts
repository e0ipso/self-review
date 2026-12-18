// Guards the XSD contract itself: that the on-disk schema and the copy embedded
// in xml-serializer.ts agree, that the opencode harness still reaches the schema
// through a symlink rather than a duplicate, and that the schema actually accepts
// the documents the serializer emits.
//
// This lives in its own file because xml-serializer.test.ts mocks xmllint-wasm
// away, so validation there is a no-op. Here the real validator runs.

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { validateXML } from 'xmllint-wasm';
import { XSD_SCHEMA, serializeReview } from './xml-serializer';
import { GUIDE_XSD_SCHEMA } from './guide-schema';
import type { ReviewState } from './types';

const REPO_ROOT = path.resolve(__dirname, '../../..');

const CANONICAL_SCHEMA = '.agents/skills/self-review-apply/assets/self-review-v3.xsd';

const CANONICAL_GUIDE_SCHEMA = '.agents/skills/self-review-guide/assets/self-review-guide-v2.xsd';

// opencode discovers skills under .opencode/skills, so those entries are
// symlinks to the .agents originals rather than copies. Byte-comparing them
// would be tautological, so guard the link itself: that is what stops a real
// copy, and the drift it invites, from creeping back in.
const SYMLINKED_SKILLS = [
  'self-review-apply',
  'self-review-critique',
  'self-review-guide',
  'self-review-stack',
];

const SCHEMA_FILE_NAME = 'self-review-v3.xsd';

function readCopy(relativePath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relativePath), 'utf-8');
}

async function validate(xml: string) {
  return validateXML({
    xml: [{ fileName: 'review.xml', contents: xml }],
    schema: [{ fileName: SCHEMA_FILE_NAME, contents: XSD_SCHEMA }],
  });
}

async function validateGuide(xml: string) {
  return validateXML({
    xml: [{ fileName: 'review.guide.xml', contents: xml }],
    schema: [{ fileName: 'self-review-guide-v2.xsd', contents: GUIDE_XSD_SCHEMA }],
  });
}

function reviewXml(comments: string): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<review xmlns="urn:self-review:v3" timestamp="2024-01-15T10:30:00Z">',
    '  <file path="src/main.ts" change-type="modified" viewed="true">',
    comments,
    '  </file>',
    '</review>',
  ].join('\n');
}

describe('XSD schema copies', () => {
  it('matches the schema embedded in xml-serializer.ts', () => {
    // Exact equality, not normalized: the embedded copy is generated from the
    // on-disk file verbatim, so any drift is a mistake rather than formatting.
    expect(readCopy(CANONICAL_SCHEMA)).toBe(`${XSD_SCHEMA}\n`);
  });

  it('matches the guide schema embedded in guide-schema.ts', () => {
    // Same contract as the review schema pair: the embedded copy is the
    // on-disk file verbatim (minus the trailing newline), so any drift is a
    // mistake rather than formatting.
    expect(readCopy(CANONICAL_GUIDE_SCHEMA)).toBe(`${GUIDE_XSD_SCHEMA}\n`);
  });

  it.each(SYMLINKED_SKILLS)(
    '.opencode/skills/%s is a symlink to the .agents copy, not a duplicate',
    name => {
      const link = path.join(REPO_ROOT, '.opencode/skills', name);

      expect(fs.lstatSync(link).isSymbolicLink()).toBe(true);
      expect(path.resolve(path.dirname(link), fs.readlinkSync(link))).toBe(
        path.join(REPO_ROOT, '.agents/skills', name)
      );
    }
  );
});

describe('XSD conformance', () => {
  it('accepts every severity and confidence value', async () => {
    const severities = ['critical', 'major', 'minor', 'info'];
    const confidences = ['high', 'medium', 'low'];
    const comments = severities
      .flatMap(severity =>
        confidences.map(
          confidence =>
            `    <comment new-line-start="1" new-line-end="1" severity="${severity}" confidence="${confidence}"><body>b</body><category>bug</category></comment>`
        )
      )
      .join('\n');

    const result = await validate(reviewXml(comments));

    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('accepts comments that omit both signals, since absent is a valid position', async () => {
    const result = await validate(
      reviewXml('    <comment><body>b</body><category>bug</category></comment>')
    );

    expect(result.valid).toBe(true);
  });

  it('rejects a severity value outside the enumeration', async () => {
    const result = await validate(
      reviewXml('    <comment severity="blocker"><body>b</body><category>bug</category></comment>')
    );

    expect(result.valid).toBe(false);
  });

  it('rejects a confidence value outside the enumeration', async () => {
    const result = await validate(
      reviewXml(
        '    <comment confidence="certain"><body>b</body><category>bug</category></comment>'
      )
    );

    expect(result.valid).toBe(false);
  });

  it('accepts a comment carrying an ordered list of replies', async () => {
    const result = await validate(
      reviewXml(
        [
          '    <comment new-line-start="1" new-line-end="1">',
          '      <body>b</body>',
          '      <category>bug</category>',
          '      <reply><body>first turn</body></reply>',
          '      <reply author="Claude Opus 5"><body>second turn</body></reply>',
          '    </comment>',
        ].join('\n')
      )
    );

    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it.each([
    ['nested', '<reply><body>r</body><reply><body>nested</body></reply></reply>'],
    ['categorized', '<reply><body>r</body><category>bug</category></reply>'],
    ['thresholded', '<reply severity="major"><body>r</body></reply>'],
    [
      'suggesting',
      '<reply><body>r</body><suggestion><original-code>a</original-code><proposed-code>b</proposed-code></suggestion></reply>',
    ],
  ])(
    'rejects a %s reply, since a reply is a flat turn without its own metadata',
    async (_label, reply) => {
      const result = await validate(
        reviewXml(`    <comment><body>b</body><category>bug</category>${reply}</comment>`)
      );

      expect(result.valid).toBe(false);
    }
  );

  it('accepts an attachment on a reply, in the same position it takes on a comment', async () => {
    const result = await validate(
      reviewXml(
        [
          '    <comment>',
          '      <body>b</body>',
          '      <category>bug</category>',
          '      <reply>',
          '        <body>see the capture</body>',
          '        <attachment path=".self-review-assets/c1-r-r1-0.png" media-type="image/png" />',
          '      </reply>',
          '    </comment>',
        ].join('\n')
      )
    );

    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('rejects a reply whose attachment precedes its body, since the sequence is fixed', async () => {
    const result = await validate(
      reviewXml(
        [
          '    <comment><body>b</body><category>bug</category>',
          '      <reply>',
          '        <attachment path="a.png" media-type="image/png" />',
          '        <body>see the capture</body>',
          '      </reply>',
          '    </comment>',
        ].join('\n')
      )
    );

    expect(result.valid).toBe(false);
  });

  it('accepts the remote provenance attributes on the review root', async () => {
    const result = await validate(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<review xmlns="urn:self-review:v3" timestamp="2024-01-15T10:30:00Z"',
        '  remote-url="https://github.com/owner/repo/pull/42"',
        '  remote-base-sha="a94a8fe5ccb19ba61c4c0873d391e987982fbbd3"',
        '  remote-head-sha="de9f2c7fd25e1b3afad3e85a0bd17d9b100db4b3"',
        '  remote-forge="github">',
        '  <file path="src/main.ts" change-type="modified" viewed="true" />',
        '</review>',
      ].join('\n')
    );

    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('accepts both remote-forge enumeration values', async () => {
    for (const forge of ['github', 'gitlab']) {
      const result = await validate(
        [
          '<?xml version="1.0" encoding="UTF-8"?>',
          `<review xmlns="urn:self-review:v3" timestamp="2024-01-15T10:30:00Z" remote-forge="${forge}" />`,
        ].join('\n')
      );

      expect(result.valid).toBe(true);
    }
  });

  it('rejects a remote-forge value outside the enumeration', async () => {
    const result = await validate(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<review xmlns="urn:self-review:v3" timestamp="2024-01-15T10:30:00Z" remote-forge="bitbucket" />',
      ].join('\n')
    );

    expect(result.valid).toBe(false);
  });

  it('accepts remote-id on a comment and on a reply', async () => {
    const result = await validate(
      reviewXml(
        [
          '    <comment new-line-start="1" new-line-end="1" remote-id="PRRT_kwDOAbc123">',
          '      <body>b</body>',
          '      <category>bug</category>',
          '      <reply remote-id="PRRC_kwDOAbc456"><body>turn</body></reply>',
          '    </comment>',
        ].join('\n')
      )
    );

    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  // Both amendments are additive on v3: a document written before them, with
  // no remote attributes and no review-level comments, must keep validating
  // against the amended schema without any change.
  it('accepts a pre-amendment v3 document from the previous release', async () => {
    const previousReleaseFixture = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<review xmlns="urn:self-review:v3" timestamp="2026-07-01T09:00:00Z" git-diff-args="main..feature" repository="/home/user/project">',
      '  <file path="src/untouched.ts" change-type="added" viewed="false" />',
      '  <file path="src/main.ts" change-type="modified" viewed="true">',
      '    <comment new-line-start="5" new-line-end="7" author="Claude Opus 5" severity="major" confidence="medium">',
      '      <body>Traced defect</body>',
      '      <category>bug</category>',
      '      <suggestion>',
      '        <original-code>const x = foo();</original-code>',
      '        <proposed-code>const x = bar();</proposed-code>',
      '      </suggestion>',
      '      <attachment path=".self-review-assets/c1-0.png" media-type="image/png" />',
      '      <reply><body>Fixed in the follow-up.</body></reply>',
      '      <reply author="Claude Opus 5"><body>Confirmed.</body></reply>',
      '    </comment>',
      '    <comment>',
      '      <body>Human note with no signals</body>',
      '      <category>note</category>',
      '    </comment>',
      '  </file>',
      '</review>',
    ].join('\n');

    const result = await validate(previousReleaseFixture);

    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('rejects a v2-namespaced document, so the version bump is observable', async () => {
    const result = await validate(
      reviewXml('    <comment><body>b</body><category>bug</category></comment>').replace(
        'urn:self-review:v3',
        'urn:self-review:v2'
      )
    );

    expect(result.valid).toBe(false);
  });
});

describe('review-level comment XSD conformance', () => {
  // Verbatim from issue #229, the document the amendment was designed against.
  const ISSUE_229_EXAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="2026-12-18T10:00:00Z" git-diff-args="main..feature" repository="/home/dev/app">
  <!-- Proposed: review-level comments, direct children of <review>, no line attributes -->
  <comment author="reviewer" severity="major" confidence="high">
    <body>The retry policy in utils/retry.ts:40 ignores the new timeout, so a slow upstream still blocks for the old 30 s.</body>
    <category>bug</category>
    <reply author="agent">
      <body>Agreed. I will pass the timeout through to retry().</body>
    </reply>
  </comment>
  <comment>
    <body>Overall: split the config migration into its own commit before merging.</body>
    <category>suggestion</category>
  </comment>
  <!-- Unchanged: file-level and line comments stay inside <file> -->
  <file path="src/client.ts" change-type="modified" viewed="true">
    <comment new-line-start="12" new-line-end="14">
      <body>Name this constant after its unit.</body>
      <category>note</category>
    </comment>
  </file>
</review>
`;

  const FILE = '  <file path="src/main.ts" change-type="modified" viewed="true" />';

  function reviewLevelXml(...children: string[]): string {
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<review xmlns="urn:self-review:v3" timestamp="2024-01-15T10:30:00Z">',
      ...children,
      '</review>',
    ].join('\n');
  }

  function reviewLevelComment(attributes: string, ...children: string[]): string {
    return `  <comment${attributes}><body>b</body><category>bug</category>${children.join('')}</comment>`;
  }

  it('accepts the issue #229 example: review-level comments before the files', async () => {
    const result = await validate(ISSUE_229_EXAMPLE);

    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('accepts a review with only review-level comments, carrying attachments, replies and provenance', async () => {
    const result = await validate(
      reviewLevelXml(
        reviewLevelComment(
          ' author="Claude Opus 5" severity="minor" confidence="low" remote-id="note_1"',
          '<attachment path=".self-review-assets/c1-0.png" media-type="image/png" />',
          '<reply remote-id="note_2"><body>r</body>',
          '<attachment path=".self-review-assets/c1-r-r1-0.png" media-type="image/png" />',
          '</reply>'
        ),
        reviewLevelComment('')
      )
    );

    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it.each([
    ['after the only file', [FILE, reviewLevelComment('')]],
    ['between two files', [FILE, reviewLevelComment(''), FILE]],
  ])(
    'rejects a review-level comment %s, since comments precede every file',
    async (_label, children) => {
      const result = await validate(reviewLevelXml(...children));

      expect(result.valid).toBe(false);
    }
  );

  // The rejections below name the offending part, so they cannot pass merely
  // because <review> refuses every <comment>.
  it.each([
    ['new-line attributes', ' new-line-start="1" new-line-end="1"', "'new-line-start'"],
    ['old-line attributes', ' old-line-start="1" old-line-end="1"', "'old-line-start'"],
  ])(
    'rejects %s on a review-level comment, since it has no anchor',
    async (_label, attributes, offender) => {
      const result = await validate(reviewLevelXml(reviewLevelComment(attributes), FILE));

      expect(result.valid).toBe(false);
      expect(result.errors.map(error => error.message).join('\n')).toContain(offender);
    }
  );

  it('rejects a suggestion on a review-level comment, since it has no code to replace', async () => {
    const result = await validate(
      reviewLevelXml(
        reviewLevelComment(
          '',
          '<suggestion><original-code>a</original-code><proposed-code>b</proposed-code></suggestion>'
        )
      )
    );

    expect(result.valid).toBe(false);
    expect(result.errors.map(error => error.message).join('\n')).toContain(
      "'{urn:self-review:v3}suggestion'"
    );
  });
});

describe('guide XSD conformance', () => {
  // The sync test alone would not catch a schema that is itself malformed
  // or wrongly permissive, so exercise the real validator against it.
  function guideXml(...body: string[]): string {
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<guide xmlns="urn:self-review-guide:v2">',
      ...body,
      '</guide>',
    ].join('\n');
  }

  it('accepts a full guide with overview, sliced groups, notes, and provenance', async () => {
    const result = await validateGuide(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<guide xmlns="urn:self-review-guide:v2" timestamp="2026-08-01T10:30:00Z" git-diff-args="--staged" repository="/repo">',
        '  <overview>Adds retry logic.\n\n```mermaid\ngraph TD; A-->B;\n```</overview>',
        '  <group name="Core change">',
        '    <rationale>The retry wrapper everything else calls.</rationale>',
        '    <slice path="src/retry.ts" new-start="1" new-end="40">',
        '      <description>Adds the retry wrapper.</description>',
        '      <note line="12"><text>Backoff doubles per attempt.</text><check>Is the cap applied before the jitter?</check></note>',
        '      <note line="30" side="old"><text>The old loop retried forever.</text></note>',
        '    </slice>',
        '    <slice path="src/client.ts"><description>Switches the client onto the wrapper.</description></slice>',
        '  </group>',
        '  <group name="Tests">',
        '    <rationale>Coverage for the new wrapper.</rationale>',
        '    <slice path="src/retry.ts" new-start="41" new-end="90" old-start="20" old-end="60">',
        '      <description>Exports used only by the tests.</description>',
        '    </slice>',
        '  </group>',
        '</guide>',
      ].join('\n')
    );

    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('accepts a minimal guide with no overview and no groups', async () => {
    const result = await validateGuide(guideXml());

    expect(result.valid).toBe(true);
  });

  it.each([
    [
      'a group without a rationale',
      '<group name="g"><slice path="a.ts"><description>d</description></slice></group>',
    ],
    [
      'an empty group, since a group exists to hold slices',
      '<group name="g"><rationale>r</rationale></group>',
    ],
    [
      'a slice without a description',
      '<group name="g"><rationale>r</rationale><slice path="a.ts" /></group>',
    ],
    [
      'a v1 file entry',
      '<group name="g"><rationale>r</rationale><file path="a.ts"><description>d</description></file></group>',
    ],
    [
      'a zero line bound',
      '<group name="g"><rationale>r</rationale><slice path="a.ts" new-start="0" new-end="3"><description>d</description></slice></group>',
    ],
    [
      'a note without text',
      '<group name="g"><rationale>r</rationale><slice path="a.ts"><description>d</description><note line="2"><check>c</check></note></slice></group>',
    ],
    [
      'a note with an unknown side',
      '<group name="g"><rationale>r</rationale><slice path="a.ts"><description>d</description><note line="2" side="both"><text>t</text></note></slice></group>',
    ],
    [
      'a note without a line',
      '<group name="g"><rationale>r</rationale><slice path="a.ts"><description>d</description><note><text>t</text></note></slice></group>',
    ],
    [
      'a note with two checks',
      '<group name="g"><rationale>r</rationale><slice path="a.ts"><description>d</description><note line="2"><text>t</text><check>a</check><check>b</check></note></slice></group>',
    ],
    [
      'a suppression attribute on a slice',
      '<group name="g"><rationale>r</rationale><slice path="a.ts" hidden="true"><description>d</description></slice></group>',
    ],
  ])('rejects %s', async (_label, body) => {
    const result = await validateGuide(guideXml(body));

    expect(result.valid).toBe(false);
  });

  function rootGuide(attributes: string): string {
    return `<?xml version="1.0" encoding="UTF-8"?>\n<guide xmlns="urn:self-review-guide:v2" ${attributes} />`;
  }

  const SHA1 = 'a'.repeat(40);
  const SHA256 = 'b'.repeat(64);

  it.each([
    ['SHA-1 commit SHAs', `base-sha="${SHA1}" head-sha="${SHA1}"`],
    ['SHA-256 commit SHAs', `base-sha="${SHA256}" head-sha="${SHA256}"`],
    ['an uncommitted pin', `base-sha="${SHA1}" diff-fingerprint="${SHA256}"`],
    [
      'remote provenance',
      `remote-url="https://github.com/o/r/pull/1" remote-forge="gitlab" remote-base-sha="${SHA1}" remote-head-sha="${SHA1}"`,
    ],
  ])('accepts diff-identity provenance: %s', async (_label, attributes) => {
    const result = await validateGuide(rootGuide(attributes));

    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it.each([
    ['a short base-sha', 'base-sha="abc123"'],
    ['a SHA-1-length fingerprint', `diff-fingerprint="${SHA1}"`],
    ['an unknown forge', 'remote-forge="gitea"'],
  ])('rejects provenance with %s', async (_label, attributes) => {
    const result = await validateGuide(rootGuide(attributes));

    expect(result.valid).toBe(false);
  });

  it('rejects a v1-namespaced guide, since v2 replaces it', async () => {
    const result = await validateGuide(
      '<?xml version="1.0" encoding="UTF-8"?>\n<guide xmlns="urn:self-review-guide:v1" />'
    );

    expect(result.valid).toBe(false);
  });

  it('rejects a review-namespaced document, so the vocabularies stay distinct', async () => {
    const result = await validateGuide(
      '<?xml version="1.0" encoding="UTF-8"?>\n<guide xmlns="urn:self-review:v2" />'
    );

    expect(result.valid).toBe(false);
  });
});

describe('serializer output conforms to the schema', () => {
  // serializeReview validates internally, and nothing is mocked in this file,
  // so this exercises the real emitter against the real validator.
  it('emits a valid v3 document carrying both signals', async () => {
    const state: ReviewState = {
      timestamp: '2024-01-15T10:30:00Z',
      source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
      files: [
        {
          path: 'src/main.ts',
          changeType: 'modified',
          viewed: true,
          comments: [
            {
              id: 'c1',
              filePath: 'src/main.ts',
              lineRange: { side: 'new', start: 5, end: 7 },
              body: 'Traced defect',
              category: 'bug',
              suggestion: { originalCode: 'a', proposedCode: 'b' },
              author: 'Claude Opus 5',
              severity: 'critical',
              confidence: 'high',
            },
            {
              id: 'c2',
              filePath: 'src/main.ts',
              lineRange: null,
              body: 'Human note with no signals',
              category: 'note',
              suggestion: null,
            },
          ],
        },
      ],
    };

    const { xml } = await serializeReview(state, '/tmp/test-review.xml');

    expect(xml).toContain('xmlns="urn:self-review:v3"');
    expect(xml).toContain('severity="critical" confidence="high"');
    expect((await validate(xml)).valid).toBe(true);
  });

  it('emits a valid v3 document carrying a three-reply thread', async () => {
    const state: ReviewState = {
      timestamp: '2024-01-15T10:30:00Z',
      source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
      files: [
        {
          path: 'src/main.ts',
          changeType: 'modified',
          viewed: true,
          comments: [
            {
              id: 'c1',
              filePath: 'src/main.ts',
              lineRange: { side: 'new', start: 5, end: 7 },
              body: 'Traced defect',
              category: 'bug',
              suggestion: { originalCode: 'a', proposedCode: 'b' },
              author: 'Claude Opus 5',
              severity: 'major',
              confidence: 'medium',
              replies: [
                { id: 'r1', body: 'reply 1' },
                { id: 'r2', body: 'reply 2', author: 'Claude Opus 5' },
                { id: 'r3', body: 'reply 3' },
              ],
            },
          ],
        },
      ],
    };

    const { xml } = await serializeReview(state, '/tmp/test-review-replies.xml');

    expect((await validate(xml)).valid).toBe(true);
    // Document order is conversation order, and it is the only ordering signal.
    expect([...xml.matchAll(/<body>(reply [123])<\/body>/g)].map(m => m[1])).toEqual([
      'reply 1',
      'reply 2',
      'reply 3',
    ]);
    expect(xml).toContain('<reply>');
    expect(xml).toContain('<reply author="Claude Opus 5">');
  });

  it('emits a valid document when a reply body carries a fenced code block', async () => {
    // Replies are where a human pastes a counter-proposal, since a reply has no
    // suggestion element. A single unescaped & or < here would leave the
    // document unparseable, so validity is the assertion that matters.
    const state: ReviewState = {
      timestamp: '2024-01-15T10:30:00Z',
      source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
      files: [
        {
          path: 'src/main.ts',
          changeType: 'modified',
          viewed: true,
          comments: [
            {
              id: 'c1',
              filePath: 'src/main.ts',
              lineRange: null,
              body: 'Root finding',
              category: 'bug',
              suggestion: null,
              replies: [
                {
                  id: 'r1',
                  body: ['```ts', 'if (a < b && c > d) emit("<x>");', '```'].join('\n'),
                },
              ],
            },
          ],
        },
      ],
    };

    const { xml } = await serializeReview(state, '/tmp/test-review-fenced-reply.xml');

    expect((await validate(xml)).valid).toBe(true);
    expect(xml).toContain('if (a &lt; b &amp;&amp; c &gt; d) emit(&quot;&lt;x&gt;&quot;);');
  });
});
