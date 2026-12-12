import { beforeAll, describe, it, expect } from 'vitest';
import data from '@emoji-mart/data';
import { searchEmojis, resolveShortcode, loadEmojiSearch } from './emoji-data';
import shortcodes from './emoji-shortcodes.json';

const EMOJI_SHORTCODES: Readonly<Record<string, string>> = shortcodes;

describe('searchEmojis', () => {
  beforeAll(() => loadEmojiSearch());

  it('returns matching emojis for a valid prefix', () => {
    const results = searchEmojis('rock')!;
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]).toHaveProperty('native');
    expect(results[0]).toHaveProperty('id');
    expect(results[0]).toHaveProperty('name');
  });

  it('returns empty array for nonsense query', () => {
    expect(searchEmojis('xyzzynotanemoji')).toEqual([]);
  });

  it('returns at most 8 results', () => {
    expect(searchEmojis('sm')!.length).toBeLessThanOrEqual(8);
  });

  it('returns empty array for empty query', () => {
    expect(searchEmojis('')).toEqual([]);
  });
});

describe('resolveShortcode', () => {
  it.each(['constructor', '__proto__', 'toString', 'hasOwnProperty'])(
    'ignores inherited dictionary key %s',
    shortcode => expect(resolveShortcode(shortcode)).toBeNull()
  );

  it('resolves known shortcode to Unicode emoji', () => {
    expect(resolveShortcode('rocket')).toBe('🚀');
  });

  it('resolves another known shortcode', () => {
    expect(resolveShortcode('heart')).toBe('❤️');
  });

  it('returns null for unknown shortcode', () => {
    expect(resolveShortcode('not_a_real_emoji_xyz')).toBeNull();
  });

  it('resolves aliases', () => {
    const [alias, id] = Object.entries(data.aliases)[0];
    expect(resolveShortcode(alias)).toBe(data.emojis[id].skins[0].native);
  });
});

it('keeps the generated shortcode map in step with @emoji-mart/data', () => {
  for (const [id, emoji] of Object.entries(data.emojis))
    expect(EMOJI_SHORTCODES[id], id).toBe(emoji.skins[0].native);
  for (const alias of Object.keys(data.aliases))
    expect(EMOJI_SHORTCODES[alias], alias).toBeDefined();
});
