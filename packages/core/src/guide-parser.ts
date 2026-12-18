// packages/core/src/guide-parser.ts
// Parse a v2 walkthrough guide XML string into a typed ReviewGuide, and
// reconcile a guide with the diff's file list into resolved display groups.
//
// Parsing problems are failure VALUES, never exceptions; the caller decides
// what they mean (guide mode makes them a hard error). Reconciliation with
// the diff stays tolerant, as self-review-guide-v2.xsd documents.

import { validateXML } from 'xmllint-wasm';
import type {
  DiffFile,
  GuideGroup,
  GuideLineRange,
  GuideLoadPayload,
  GuideNote,
  GuideProvenance,
  GuideSide,
  GuideSlice,
  ResolvedGuideGroup,
  ReviewGuide,
} from './types';
import { GUIDE_XSD_SCHEMA } from './guide-schema';
import { parseOrderedXml } from './xml-ordered-reader';
import { decodeXmlEntities } from './xml-text';

/** Display name given to the derived trailing group of unmentioned files. */
export const IMPLICIT_GUIDE_GROUP_NAME = 'Everything else';

export type GuideParseResult = { ok: true; guide: ReviewGuide } | { ok: false; reason: string };

/** A schema-valid guide that breaks a rule XSD 1.0 cannot express. */
class GuideContentError extends Error {}

type XmlNode = Record<string, unknown>;

/**
 * Parse and validate a guide XML string.
 *
 * The document is validated against the embedded self-review-guide-v2 XSD
 * (same xmllint-wasm tooling the review serializer uses) before being read,
 * so a successful result is structurally guaranteed by the schema. The
 * reader then enforces the range rules the XSD documents but cannot express:
 * both bounds of a side or neither, and start not after end. Any defect —
 * non-XML input, a v1 or otherwise foreign namespace, schema violations,
 * bad ranges, validator failure — comes back as `{ ok: false, reason }`;
 * this function never throws on bad input.
 */
export async function parseGuideXml(xmlContent: string): Promise<GuideParseResult> {
  try {
    const validationResult = await validateXML({
      xml: [{ fileName: 'guide.xml', contents: xmlContent }],
      schema: [{ fileName: 'self-review-guide-v2.xsd', contents: GUIDE_XSD_SCHEMA }],
    });

    if (!validationResult.valid) {
      const details = (validationResult.errors || [])
        .map(err => (typeof err === 'string' ? err : err.message))
        .join('; ');
      return {
        ok: false,
        reason: `Guide XML does not conform to self-review-guide-v2 schema${details ? `: ${details}` : ''}`,
      };
    }

    return { ok: true, guide: readGuide(xmlContent) };
  } catch (error) {
    if (error instanceof GuideContentError) {
      return { ok: false, reason: `Guide XML is invalid: ${error.message}` };
    }
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, reason: `Failed to parse guide XML: ${message}` };
  }
}

/**
 * Extract the typed guide from a document that already passed XSD
 * validation. Text and attributes are decoded exactly once through
 * xml-text.ts and never coerced. Display text is trimmed of surrounding
 * whitespace (indentation in the authored XML); paths stay verbatim so they
 * match diff paths exactly.
 */
function readGuide(xmlContent: string): ReviewGuide {
  // A bare `<guide/>` reads as empty text rather than a record.
  const root = asNode(parseOrderedXml(xmlContent).guide);
  const guide: ReviewGuide = { groups: asArray(root.group).map(readGroup) };

  const overview = displayText(root.overview);
  if (overview !== '') {
    guide.overview = overview;
  }

  const provenance = readProvenance(root);
  if (provenance) guide.provenance = provenance;

  return guide;
}

const PROVENANCE_ATTRIBUTES = {
  gitDiffArgs: 'git-diff-args',
  repository: 'repository',
  baseSha: 'base-sha',
  headSha: 'head-sha',
  diffFingerprint: 'diff-fingerprint',
  remoteUrl: 'remote-url',
  remoteForge: 'remote-forge',
  remoteBaseSha: 'remote-base-sha',
  remoteHeadSha: 'remote-head-sha',
} as const satisfies Record<keyof GuideProvenance, string>;

/** The root's diff-identity attributes, verbatim; undefined when it has none. */
function readProvenance(root: XmlNode): GuideProvenance | undefined {
  const provenance: Record<string, string> = {};
  for (const [field, name] of Object.entries(PROVENANCE_ATTRIBUTES)) {
    const value = attribute(root, name);
    if (value !== undefined) provenance[field] = value;
  }
  // The XSD restricts remote-forge to RemoteForge values.
  return Object.keys(provenance).length > 0 ? (provenance as GuideProvenance) : undefined;
}

function readGroup(raw: unknown): GuideGroup {
  const group = asNode(raw);
  return {
    name: displayText(attribute(group, 'name')),
    rationale: displayText(group.rationale),
    slices: asArray(group.slice).map(readSlice),
  };
}

function readSlice(raw: unknown): GuideSlice {
  const node = asNode(raw);
  const path = attribute(node, 'path') ?? '';
  const slice: GuideSlice = {
    path,
    description: displayText(node.description),
    notes: asArray(node.note).map(readNote),
  };
  const newLines = readRange(node, 'new', path);
  if (newLines) slice.newLines = newLines;
  const oldLines = readRange(node, 'old', path);
  if (oldLines) slice.oldLines = oldLines;
  return slice;
}

function readNote(raw: unknown): GuideNote {
  const node = asNode(raw);
  const side: GuideSide = attribute(node, 'side') === 'old' ? 'old' : 'new';
  const note: GuideNote = {
    line: readLineNumber(attribute(node, 'line') ?? ''),
    side,
    text: displayText(node.text),
  };
  const check = displayText(node.check);
  if (check !== '') note.check = check;
  return note;
}

/** A side's range, or undefined when the slice gives neither bound. */
function readRange(node: XmlNode, side: GuideSide, path: string): GuideLineRange | undefined {
  const startRaw = attribute(node, `${side}-start`);
  const endRaw = attribute(node, `${side}-end`);
  if (startRaw === undefined && endRaw === undefined) return undefined;
  const slice = `slice ${JSON.stringify(path)}`;
  if (startRaw === undefined || endRaw === undefined) {
    throw new GuideContentError(
      `${slice} gives half a range; give ${side}-start and ${side}-end together`
    );
  }
  const start = readLineNumber(startRaw);
  const end = readLineNumber(endRaw);
  if (start > end) {
    throw new GuideContentError(
      `${slice} range ${side}-start ${start} is after ${side}-end ${end}`
    );
  }
  return { start, end };
}

/** The XSD guarantees a positive integer; reject one a number cannot hold exactly. */
function readLineNumber(raw: string): number {
  const value = Number(raw.trim());
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new GuideContentError(`line number ${JSON.stringify(raw)} is out of range`);
  }
  return value;
}

/** Decoded attribute value, or undefined when absent. */
function attribute(node: XmlNode, name: string): string | undefined {
  const raw = node[`@_${name}`];
  if (raw === undefined || raw === null) return undefined;
  return decodeXmlEntities(String(raw));
}

/** Element text (already decoded by the reader) or a decoded attribute, trimmed. */
function displayText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asNode(value: unknown): XmlNode {
  return typeof value === 'object' && value !== null ? (value as XmlNode) : {};
}

/** Repeated elements arrive as an array, a single one as a bare value; normalize. */
function asArray(value: unknown): unknown[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

/**
 * Merge a parsed guide with the diff's file list into resolved display
 * groups, tolerantly:
 *
 * - Slices whose path is not in the diff are dropped (stale guide); a group
 *   left with no surviving slices is dropped entirely.
 * - Every surviving slice is kept, including several slices of one file in
 *   the same or different groups (a sub-file split). Which slice owns which
 *   hunk is the consumer's hunk-level partition to decide.
 * - Diff files no slice mentions land, as whole-file slices, in a terminal
 *   implicit "Everything else" group, preserving the diff's file order,
 *   marked `implicit: true` so the UI can label it.
 * - Guide group order and in-group slice order are preserved.
 */
export function reconcileGuide(guide: ReviewGuide, diffFilePaths: string[]): ResolvedGuideGroup[] {
  const diffPaths = new Set(diffFilePaths);
  const mentioned = new Set<string>();
  const resolved: ResolvedGuideGroup[] = [];

  for (const group of guide.groups) {
    const slices = group.slices.filter(slice => diffPaths.has(slice.path));
    if (slices.length === 0) continue;
    slices.forEach(slice => mentioned.add(slice.path));
    resolved.push({
      name: group.name,
      rationale: group.rationale,
      implicit: false,
      slices: slices.map(slice => ({ ...slice })),
    });
  }

  const leftover = diffFilePaths.filter(path => !mentioned.has(path));
  if (leftover.length > 0) {
    resolved.push({
      name: IMPLICIT_GUIDE_GROUP_NAME,
      implicit: true,
      slices: leftover.map(path => ({ path, notes: [] })),
    });
  }

  return resolved;
}

/** The display payload for a validated guide reconciled against the loaded diff files. */
export function guidePayloadForFiles(
  guide: ReviewGuide,
  files: readonly DiffFile[]
): GuideLoadPayload {
  const payload: GuideLoadPayload = {
    groups: reconcileGuide(
      guide,
      files.map(file => file.newPath || file.oldPath)
    ),
  };
  if (guide.overview !== undefined) payload.overview = guide.overview;
  return payload;
}
