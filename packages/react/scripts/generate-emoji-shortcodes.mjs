// Writes the shortcode -> emoji map that Markdown rendering needs
// synchronously. The full @emoji-mart/data set (names and keywords) loads only for autocomplete.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const data = require('@emoji-mart/data');

const map = {};
for (const [id, emoji] of Object.entries(data.emojis)) map[id] = emoji.skins[0].native;
for (const [alias, id] of Object.entries(data.aliases)) {
  if (map[id] !== undefined && map[alias] === undefined) map[alias] = map[id];
}

const target = fileURLToPath(new URL('../src/utils/emoji-shortcodes.json', import.meta.url));
const contents = `${JSON.stringify(map, null, 2)}\n`;
if (!existsSync(target) || readFileSync(target, 'utf8') !== contents) {
  const temporary = `${target}.${process.pid}.tmp`;
  writeFileSync(temporary, contents);
  renameSync(temporary, target);
}
