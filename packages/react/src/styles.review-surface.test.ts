import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// jsdom does not apply the stylesheet, so these read the rules themselves.
const css = readFileSync(resolve(__dirname, 'styles.css'), 'utf8');

function ruleFor(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|[},\\n])\\s*${escaped}\\s*[,{][^}]*}`, 'm').exec(css);
  if (!match) throw new Error(`No rule for ${selector}`);
  return match[0];
}

describe('review surface styles', () => {
  it.each(['.self-review .rendered-markdown-view', '.self-review .guide-overview-prose'])(
    'renders inline code in %s without the literal backticks typography adds',
    surface => {
      for (const pseudo of ['::before', '::after']) {
        expect(ruleFor(`${surface} code${pseudo}`)).toMatch(/content:\s*none/);
      }
    }
  );

  it('derives every diff row metric from one row height', () => {
    expect(css).toMatch(
      /--sr-row-height:\s*max\(22px, calc\(var\(--sr-font-size, 14px\) \* 1\.5\)\)/
    );
    expect(ruleFor('.self-review .sr-diff-code')).toMatch(/line-height:\s*var\(--sr-row-height\)/);
    expect(ruleFor('@utility leading-row')).toMatch(/line-height:\s*var\(--sr-row-height\)/);
  });
});
