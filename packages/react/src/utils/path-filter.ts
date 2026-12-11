/**
 * Matches file paths against a filter the way a source-list search does: a substring that
 * ignores case and, for non-ASCII text, accents and other base-letter differences.
 */
export function createPathFilter(query: string, locale?: string): (path: string) => boolean {
  const needle = query.trim();
  if (!needle) return () => true;
  const lowerNeedle = needle.toLowerCase();
  const asciiOnly = /^[\x20-\x7e]*$/;
  const collator = new Intl.Collator(locale, { usage: 'search', sensitivity: 'base' });
  return path => {
    // ASCII case folding agrees with base sensitivity and keeps large file lists fast.
    if (path.toLowerCase().includes(lowerNeedle)) return true;
    if (asciiOnly.test(path) && asciiOnly.test(needle)) return false;
    const haystack = path.normalize('NFC');
    const target = needle.normalize('NFC');
    for (let start = 0; start + target.length <= haystack.length; start++) {
      if (collator.compare(haystack.slice(start, start + target.length), target) === 0) return true;
    }
    return false;
  };
}
