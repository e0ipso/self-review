import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

// Components style themselves with the tokens in styles.css. This test scans
// the class strings of the shared UI and the desktop renderer for the three
// ways around them: raw palette colors (`text-red-500`, `bg-white`), hex
// values in arbitrary classes (`bg-[#fff]`) and type sizes off the ramp
// (`text-xs`, `text-[11px]`). It also refuses `outline-none` beside
// `focus-ring`, which would hide the focus outline. Only string literals are
// read, so comments may name the forbidden forms.

const packageSource = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(packageSource, '../../..');
const scannedRoots = [packageSource, path.join(repositoryRoot, 'src/renderer')];

const PALETTE_HUES =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const COLOR_UTILITIES =
  'bg|text|border(?:-[xytrblse])?|ring|ring-offset|outline|divide|fill|stroke|from|via|to|decoration|shadow|accent|caret|placeholder';
const RULES: Array<[name: string, pattern: RegExp]> = [
  [
    'raw palette color',
    new RegExp(`^(?:${COLOR_UTILITIES})-(?:(?:${PALETTE_HUES})-\\d{2,3}|white|black)(?:/\\S+)?$`),
  ],
  ['hex color', /\[[^\]]*#[0-9a-f]{3,8}\b[^\]]*\]/i],
  ['type size off the ramp', /^text-(?:xs|sm|base|lg|xl|[2-9]xl|\[[^\]]+\])(?:\/\S+)?$/],
];

/** The utility of a class token: the part after its variants, without `!` or `-`. */
function utilityOf(token: string): string {
  let depth = 0;
  let start = 0;
  for (let index = 0; index < token.length; index++) {
    const char = token[index];
    if (char === '[' || char === '(') depth++;
    else if (char === ']' || char === ')') depth--;
    else if (char === ':' && depth === 0) start = index + 1;
  }
  return token.slice(start).replace(/^!?-?/, '');
}

function tokenViolation(token: string): string | null {
  const utility = utilityOf(token);
  const rule = RULES.find(([, pattern]) => pattern.test(utility));
  return rule ? rule[0] : null;
}

/** `focus-ring` draws an outline; `outline-none` in the same class string removes it. */
function focusRingViolation(tokens: string[]): string | null {
  const ring = tokens.includes('focus-ring');
  return ring && tokens.some(token => utilityOf(token) === 'outline-none')
    ? 'outline-none hides focus-ring'
    : null;
}

function sourceFiles(directory: string): string[] {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === 'vendor' ? [] : sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !/\.test\.|\.d\.ts$/.test(entry.name) ? [full] : [];
  });
}

interface Hit {
  file: string;
  line: number;
  token: string;
  rule: string;
}

function hitsIn(file: string): Hit[] {
  const text = fs.readFileSync(file, 'utf8');
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const relative = path.relative(repositoryRoot, file).split(path.sep).join('/');
  const hits: Hit[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart());
      const tokens = node.text.split(/\s+/);
      for (const token of tokens) {
        const rule = token && tokenViolation(token);
        if (rule) hits.push({ file: relative, line: line + 1, token, rule });
      }
      const rule = focusRingViolation(tokens);
      if (rule) hits.push({ file: relative, line: line + 1, token: 'outline-none', rule });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return hits;
}

let scanned: Hit[] | undefined;
/** Every hit in the scanned roots. */
function allHits(): Hit[] {
  scanned ??= scannedRoots.flatMap(root => sourceFiles(root).flatMap(hitsIn));
  return scanned;
}

describe('design token usage', () => {
  it.each([
    ['text-red-500', 'raw palette color'],
    ['dark:bg-blue-900/40', 'raw palette color'],
    ['hover:text-white', 'raw palette color'],
    ['[&_svg]:fill-black', 'raw palette color'],
    ['bg-[#fafafa]', 'hex color'],
    ['shadow-[0_0_0_1px_#000]', 'hex color'],
    ['text-[11px]', 'type size off the ramp'],
    ['md:text-xs', 'type size off the ramp'],
    ['text-sm', 'type size off the ramp'],
  ])('flags %s as a %s', (token, rule) => {
    expect(tokenViolation(token)).toBe(rule);
  });

  it.each([
    'text-label-secondary',
    'bg-tint/50',
    'dark:bg-diff-add',
    'text-caption',
    'stroke-guide-3/45',
    '[&_svg]:size-4',
    'top-(--sr-sheet-top)',
    'text-start',
    'to-do',
  ])('accepts %s', token => {
    expect(tokenViolation(token)).toBeNull();
  });

  it.each([
    [['focus-ring', 'outline-none'], 'outline-none hides focus-ring'],
    [['focus-ring', 'focus-visible:outline-none'], 'outline-none hides focus-ring'],
    [['focus-ring', 'outline-hidden'], null],
    [['outline-none', 'focus-visible:ring-2'], null],
  ])('checks %j for a hidden focus ring', (tokens, rule) => {
    expect(focusRingViolation(tokens)).toBe(rule);
  });

  it('keeps raw colors and off-ramp sizes out of component class strings', () => {
    const hits = allHits();
    const report = hits.map(hit => `${hit.file}:${hit.line} ${hit.token} (${hit.rule})`);
    expect(report).toEqual([]);
  });
});
