// Tests for main-process guide discovery and tolerant loading.
// Path derivation and the invalid-guide fallback are the meaningful
// behaviors; Electron IPC plumbing is deliberately untested (framework
// code), matching the rest of the main-process suite.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileWithinBudget } from './bounded-read';
import { deriveGuidePath, resolveGuidePath, loadGuide } from './guide-loader';
import { MAX_GUIDE_BYTES } from './input-budgets';

vi.mock('./bounded-read');

/** The bounded reader's answer for a guide file holding `text`. */
function guideContent(text: string) {
  return { kind: 'ok' as const, content: Buffer.from(text, 'utf-8') };
}

function fsError(code: string, message: string): NodeJS.ErrnoException {
  const error: NodeJS.ErrnoException = new Error(message);
  error.code = code;
  return error;
}

const VALID_GUIDE_XML = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<guide xmlns="urn:self-review-guide:v2">',
  '  <overview>Adds retry logic; start with the wrapper.</overview>',
  '  <group name="Core change">',
  '    <rationale>The retry wrapper everything else calls.</rationale>',
  '    <slice path="src/retry.ts" new-start="1" new-end="40">',
  '      <description>Adds the retry wrapper.</description>',
  '      <note line="12"><text>Caps the delay.</text><check>Is the cap applied first?</check></note>',
  '    </slice>',
  '  </group>',
  '</guide>',
].join('\n');

describe('deriveGuidePath', () => {
  it('replaces the final extension of the default output name with .guide.xml', () => {
    expect(deriveGuidePath('/work/review.xml')).toBe('/work/review.guide.xml');
  });

  it('handles a custom output filename', () => {
    expect(deriveGuidePath('/work/my-review.xml')).toBe('/work/my-review.guide.xml');
  });

  it('strips only the last extension of a multi-dot filename', () => {
    expect(deriveGuidePath('/work/release.notes.xml')).toBe('/work/release.notes.guide.xml');
  });

  it('appends .guide.xml verbatim when the output filename has no extension', () => {
    expect(deriveGuidePath('/work/review')).toBe('/work/review.guide.xml');
  });
});

describe('resolveGuidePath', () => {
  it('derives from the output path when no guide-file override is set', () => {
    expect(resolveGuidePath('/work/review.xml', {})).toBe('/work/review.guide.xml');
  });

  it('uses the guide-file config override, resolved against cwd', () => {
    expect(
      resolveGuidePath('/work/review.xml', { guideFile: 'walkthrough.xml' }, '/workspace/project')
    ).toBe('/workspace/project/walkthrough.xml');
  });

  it('uses an absolute guide-file override as-is', () => {
    expect(resolveGuidePath('/work/review.xml', { guideFile: '/elsewhere/g.xml' })).toBe(
      '/elsewhere/g.xml'
    );
  });
});

describe('loadGuide', () => {
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  it('returns null silently when the guide file is missing', async () => {
    vi.mocked(readFileWithinBudget).mockRejectedValue(
      fsError('ENOENT', 'no such file or directory')
    );

    const payload = await loadGuide('/work/review.xml', {}, ['src/retry.ts']);

    expect(payload).toBeNull();
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('returns null with exactly one stderr warning when the file is unreadable', async () => {
    vi.mocked(readFileWithinBudget).mockRejectedValue(fsError('EACCES', 'permission denied'));

    const payload = await loadGuide('/work/review.xml', {}, ['src/retry.ts']);

    expect(payload).toBeNull();
    expect(errorSpy).toHaveBeenCalledTimes(1);
    const line = String(errorSpy.mock.calls[0][0]);
    expect(line).toContain('/work/review.guide.xml');
    expect(line).toContain('unreadable');
  });

  it('returns null with exactly one stderr warning for an invalid guide', async () => {
    vi.mocked(readFileWithinBudget).mockResolvedValue(guideContent('this is not xml at all'));

    const payload = await loadGuide('/work/review.xml', {}, ['src/retry.ts']);

    expect(payload).toBeNull();
    expect(errorSpy).toHaveBeenCalledTimes(1);
    const line = String(errorSpy.mock.calls[0][0]);
    expect(line).toContain('/work/review.guide.xml');
    expect(line).toContain('invalid');
  });

  it.each([
    [
      'a v1 guide',
      VALID_GUIDE_XML.replace('urn:self-review-guide:v2', 'urn:self-review-guide:v1'),
      'self-review-guide-v2 schema',
    ],
    [
      'a guide with a half-specified range',
      VALID_GUIDE_XML.replace(' new-end="40"', ''),
      'new-start and new-end together',
    ],
  ])('degrades %s to no guide with one stderr warning', async (_label, xml, reason) => {
    vi.mocked(readFileWithinBudget).mockResolvedValue(guideContent(xml));

    const payload = await loadGuide('/work/review.xml', {}, ['src/retry.ts']);

    expect(payload).toBeNull();
    expect(errorSpy).toHaveBeenCalledTimes(1);
    const line = String(errorSpy.mock.calls[0][0]);
    expect(line).toContain('[guide] Ignoring guide at /work/review.guide.xml: invalid');
    expect(line).toContain(reason);
  });

  it('returns the reconciled payload for a valid guide', async () => {
    vi.mocked(readFileWithinBudget).mockResolvedValue(guideContent(VALID_GUIDE_XML));

    const payload = await loadGuide('/work/review.xml', {}, ['src/retry.ts', 'src/unmentioned.ts']);

    expect(errorSpy).not.toHaveBeenCalled();
    expect(payload).toEqual({
      overview: 'Adds retry logic; start with the wrapper.',
      groups: [
        {
          name: 'Core change',
          rationale: 'The retry wrapper everything else calls.',
          implicit: false,
          slices: [
            {
              path: 'src/retry.ts',
              description: 'Adds the retry wrapper.',
              newLines: { start: 1, end: 40 },
              notes: [
                {
                  line: 12,
                  side: 'new',
                  text: 'Caps the delay.',
                  check: 'Is the cap applied first?',
                },
              ],
            },
          ],
        },
        {
          name: 'Everything else',
          implicit: true,
          slices: [{ path: 'src/unmentioned.ts', notes: [] }],
        },
      ],
    });
  });

  it('reads from the guide-file override path when configured', async () => {
    vi.mocked(readFileWithinBudget).mockResolvedValue(guideContent(VALID_GUIDE_XML));

    await loadGuide('/work/review.xml', { guideFile: '/custom/guide.xml' }, ['src/retry.ts']);

    expect(vi.mocked(readFileWithinBudget)).toHaveBeenCalledWith(
      '/custom/guide.xml',
      MAX_GUIDE_BYTES
    );
  });
});

describe('guide host dependencies', () => {
  it('uses an explicit resolution directory and reports one warning to the caller', async () => {
    const reportDiagnostic = vi.fn();
    const stderr = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(readFileWithinBudget).mockRejectedValue(fsError('EACCES', 'permission denied'));
    expect(
      await loadGuide('/output/review.xml', { guideFile: 'guide.xml' }, [], {
        cwd: '/host/project',
        reportDiagnostic,
      })
    ).toBeNull();
    expect(readFileWithinBudget).toHaveBeenCalledWith('/host/project/guide.xml', MAX_GUIDE_BYTES);
    expect(reportDiagnostic).toHaveBeenCalledExactlyOnceWith(
      '[guide] Ignoring guide at /host/project/guide.xml: unreadable (EACCES)'
    );
    expect(stderr).not.toHaveBeenCalled();
    stderr.mockRestore();
  });

  it('keeps a missing guide silent with an injected reporter', async () => {
    const reportDiagnostic = vi.fn();
    vi.mocked(readFileWithinBudget).mockRejectedValue(fsError('ENOENT', 'missing'));
    expect(
      await loadGuide('/output/review.xml', {}, [], { cwd: '/host', reportDiagnostic })
    ).toBeNull();
    expect(reportDiagnostic).not.toHaveBeenCalled();
  });
});
