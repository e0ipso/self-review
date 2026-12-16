// The reading half of the xml-text.ts contract, shared by the review and guide decoders. Ordered
// parsing keeps CDATA distinct from text, so element text is decoded exactly once and CDATA stays
// literal. No value is coerced: `00123`, `1e3` and `false` stay text. Attribute values come back
// raw under `@_`-prefixed keys; callers decode them with decodeXmlEntities.

import { XMLParser } from 'fast-xml-parser';
import { decodeXmlEntities } from './xml-text';

type OrderedNode = { [key: string]: OrderedNode[] | string | Record<string, unknown> };

/**
 * Parse an XML document into nested records keyed by local element name. Repeated siblings
 * become an array; an element with attributes or child elements becomes a record that also holds
 * its raw attributes; any other element becomes its decoded text. Namespace prefixes are removed.
 * Throws on input the underlying parser cannot read; check well-formedness first.
 */
export function parseOrderedXml(xmlContent: string): Record<string, unknown> {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    allowBooleanAttributes: true,
    trimValues: false,
    parseTagValue: false,
    parseAttributeValue: false,
    processEntities: false,
    preserveOrder: true,
    cdataPropName: '#cdata',
    removeNSPrefix: true,
  });
  return orderedChildren(parser.parse(xmlContent) as OrderedNode[]);
}

function orderedChildren(children: OrderedNode[]): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const child of children) {
    const name = Object.keys(child).find(key => key !== ':@');
    if (!name || name.startsWith('#') || name.startsWith('?')) continue;
    // The parser drops comments but keeps processing instructions as `?`-keyed segments. Drop
    // those too, so they neither make an element a record nor split its text.
    const segments = (child[name] as OrderedNode[]).filter(
      segment => !Object.keys(segment).some(key => key.startsWith('?'))
    );
    const attributes = child[':@'] as Record<string, unknown> | undefined;
    const hasElements = segments.some(segment =>
      Object.keys(segment).some(key => key !== '#text' && key !== '#cdata')
    );
    const value =
      hasElements || attributes
        ? { ...orderedChildren(segments), ...attributes }
        : segments
            .map(segment => {
              if ('#cdata' in segment) {
                return (segment['#cdata'] as OrderedNode[]).map(part => part['#text']).join('');
              }
              return decodeXmlEntities(String(segment['#text'] ?? ''));
            })
            .join('');
    if (name in result) {
      const previous = result[name];
      if (Array.isArray(previous)) previous.push(value);
      else result[name] = [previous, value];
    } else {
      result[name] = value;
    }
  }
  return result;
}
