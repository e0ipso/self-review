import type { Emoji, EmojiMartData } from '@emoji-mart/data';
import shortcodes from './emoji-shortcodes.json';

export interface EmojiMatch {
  id: string;
  name: string;
  native: string;
}

const MAX_RESULTS = 8;
const EMOJI_SHORTCODES: Readonly<Record<string, string>> = shortcodes;

// The full set, with names and keywords, is 430 KB, so it loads on the first autocomplete
// trigger instead of with the page. Shortcode rendering uses the generated compact map.
let searchIndex: Emoji[] | null = null;
let loading: Promise<void> | null = null;

/** Loads the autocomplete index once. A failed load can be retried by calling again. */
export function loadEmojiSearch(): Promise<void> {
  loading ??= import('@emoji-mart/data').then(
    module => {
      // A JSON module: bundlers expose the document as the default export.
      const data = (module as unknown as { default: EmojiMartData }).default;
      searchIndex = Object.values(data.emojis);
    },
    error => {
      loading = null;
      throw error;
    }
  );
  return loading;
}

/** Matches for a query, or null while the index is not loaded yet. */
export function searchEmojis(query: string): EmojiMatch[] | null {
  if (!query) return [];
  if (!searchIndex) return null;

  const q = query.toLowerCase();
  const results: EmojiMatch[] = [];

  for (const emoji of searchIndex) {
    if (results.length >= MAX_RESULTS) break;

    const matches =
      emoji.id.startsWith(q) ||
      emoji.name.toLowerCase().includes(q) ||
      emoji.keywords.some(kw => kw.includes(q));

    if (matches) {
      results.push({
        id: emoji.id,
        name: emoji.name,
        native: emoji.skins[0].native,
      });
    }
  }

  return results;
}

export function resolveShortcode(shortcode: string): string | null {
  return Object.prototype.hasOwnProperty.call(EMOJI_SHORTCODES, shortcode)
    ? EMOJI_SHORTCODES[shortcode]
    : null;
}
