// `table`: the Markdown summary of a built stack, one row per step with its diff size and
// where its review stands, read from the files the skill keeps beside the spec.

import { readFileSync } from 'fs';
import * as path from 'path';
import { branchName, loadSpec, stackBase } from './spec';
import { diffstat, shortstat } from './stats';

const REVIEW_EVENT =
  /^\[serve\] (?:Review ready at (\S+)|Review complete\b)|^\[main\] Review written to (.+)$/gm;

/**
 * The last launch or save event in the host's log. A critique can pre-seed the output
 * file before either host opens.
 */
export function reviewStatus(specDir: string, slug: string): string {
  const review = `${slug}.review.xml`;
  let log: string;
  try {
    log = readFileSync(path.join(specDir, `${slug}.review.log`), 'utf8');
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ENOENT'
      ? 'not started'
      : 'cannot read review log';
  }
  const last = [...log.matchAll(REVIEW_EVENT)].pop();
  if (last === undefined) return 'no save or review URL, see log';
  const [, url, desktopPath] = last;
  if (url !== undefined) return url;
  if (desktopPath !== undefined && desktopPath !== path.join(specDir, review)) {
    return 'saved to another file, see log';
  }
  return `completed (\`${review}\`)`;
}

/** A description as one table cell: pipes escaped, line breaks folded. */
function cell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\s*\r?\n\s*/g, ' ');
}

/** `table <spec>`: print the summary; always 0. */
export function cmdTable(specFile: string): number {
  const spec = loadSpec(specFile);
  const specDir = path.dirname(path.resolve(specFile));
  const base = stackBase(spec);
  const rows = ['| # | Step | Description | Diff | Review |', '|---|---|---|---|---|'];
  let previous = base;
  spec.steps.forEach((step, index) => {
    const ref = branchName(spec, step);
    const size = diffstat(shortstat(previous, ref));
    const status = reviewStatus(specDir, step.slug);
    rows.push(`| ${index + 1} | \`${ref}\` | ${cell(step.description)} | ${size} | ${status} |`);
    previous = ref;
  });
  rows.push(`| | **Total** | | **${diffstat(shortstat(base, previous))}** | |`);
  process.stdout.write(`${rows.join('\n')}\n`);
  return 0;
}
