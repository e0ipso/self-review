import { describe, it, expect } from 'vitest';
import { parseOrderedXml } from './xml-ordered-reader';

describe('parseOrderedXml', () => {
  it('reads an element with a processing instruction as text, as it does a comment', () => {
    expect(
      parseOrderedXml('<r><a>Before <?note here?> after</a><b>Before <!-- c --> after</b></r>')
    ).toEqual({ r: { a: 'Before  after', b: 'Before  after' } });
  });

  it('decodes text once and keeps CDATA literal on both sides of a processing instruction', () => {
    expect(parseOrderedXml('<r><a>&amp;lt;<?pi?><![CDATA[&amp;]]></a></r>')).toEqual({
      r: { a: '&lt;&amp;' },
    });
  });

  it('ignores processing instructions among child elements', () => {
    expect(parseOrderedXml('<r><?pi?><a>x</a><?pi?><a>y</a></r>')).toEqual({
      r: { a: ['x', 'y'] },
    });
  });
});
