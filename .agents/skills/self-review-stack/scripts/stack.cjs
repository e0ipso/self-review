#!/usr/bin/env node
// Generated from packages/skill-scripts/src/stack; do not edit.
// Rebuild with npm run build:skills --workspace @self-review/skill-scripts
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// src/stack/build.ts
var path3 = __toESM(require("path"), 1);

// src/stack/git.ts
var import_child_process = require("child_process");
var import_fs = require("fs");
var import_os = require("os");
var path = __toESM(require("path"), 1);
var StackError = class extends Error {
};
var MAX_BUFFER = 1024 * 1024 * 1024;
var ROOT_PATHS = ["-c", "diff.relative=false"];
function spawnGit(args, options) {
  const result = (0, import_child_process.spawnSync)("git", [...args], {
    env: options.env ? { ...process.env, ...options.env } : process.env,
    input: options.input,
    maxBuffer: MAX_BUFFER
  });
  if (result.error) throw new StackError(`cannot run git: ${result.error.message}`);
  return {
    status: result.status ?? 1,
    stdout: result.stdout,
    stderr: result.stderr.toString()
  };
}
function tryGit(args, options = {}) {
  const result = spawnGit(args, options);
  return { ...result, stdout: result.stdout.toString("utf8") };
}
function failure(args, stderr) {
  return new StackError(`git ${args.join(" ")} failed:
${stderr.trim()}`);
}
function git(args, options = {}) {
  const result = tryGit(args, options);
  if (result.status !== 0) throw failure(args, result.stderr);
  return result.stdout;
}
function gitBytes(args, options = {}) {
  const result = spawnGit(args, options);
  if (result.status !== 0) throw failure(args, result.stderr);
  return result.stdout;
}
function gitValue(args, options = {}) {
  return git(args, options).trim();
}
function nulSplit(text) {
  return text.split("\0").filter((item) => item !== "");
}
function commitOrNull(rev) {
  const result = tryGit([
    "rev-parse",
    "--verify",
    "--quiet",
    "--end-of-options",
    `${rev}^{commit}`
  ]);
  return result.status === 0 ? result.stdout.trim() : null;
}
function commitOf(rev) {
  const sha = commitOrNull(rev);
  if (sha === null) throw new StackError(`${rev} does not name a commit`);
  return sha;
}
function treeOf(commit) {
  return gitValue(["rev-parse", `${commit}^{tree}`]);
}
function shortSha(sha) {
  return gitValue(["rev-parse", "--short", sha]);
}
function withTempDir(work) {
  const dir = (0, import_fs.mkdtempSync)(path.join((0, import_os.tmpdir)(), "self-review-stack-"));
  try {
    return work(dir);
  } finally {
    (0, import_fs.rmSync)(dir, { recursive: true, force: true });
  }
}

// src/stack/resolve.ts
var import_fs2 = require("fs");
var path2 = __toESM(require("path"), 1);

// ../core/src/git-option-policy.ts
var OPTION_POLICY = {
  "--output": { value: "required", writeCapable: true, unsupportedOutput: "always" },
  "--ext-diff": { writeCapable: true },
  "--textconv": { writeCapable: true },
  "--src-prefix": { value: "required" },
  "--dst-prefix": { value: "required" },
  "--line-prefix": { value: "required", unsupportedOutput: "always" },
  "--output-indicator-new": { value: "required", unsupportedOutput: "always" },
  "--output-indicator-old": { value: "required", unsupportedOutput: "always" },
  "--output-indicator-context": { value: "required", unsupportedOutput: "always" },
  "--inter-hunk-context": { value: "required" },
  // Preserve the existing warning policy for these attached stat parameters.
  "--stat-width": { value: "required", unsupportedOutput: "attached" },
  "--stat-name-width": { value: "required", unsupportedOutput: "attached" },
  "--stat-graph-width": { value: "required", unsupportedOutput: "attached" },
  "--stat-count": { value: "required", unsupportedOutput: "attached" },
  "--diff-algorithm": { value: "required" },
  "--word-diff-regex": { value: "required", unsupportedOutput: "always" },
  "--ignore-matching-lines": { value: "required" },
  "--anchored": { value: "required" },
  "--diff-filter": { value: "required" },
  "--find-object": { value: "required" },
  "--rotate-to": { value: "required", rediff: "drop" },
  "--skip-to": { value: "required", rediff: "drop" },
  "--ws-error-highlight": { value: "required" },
  "--color-moved-ws": { value: "required", unsupportedOutput: "always" },
  "-S": { value: "required" },
  "-G": { value: "required" },
  "-O": { value: "required", rediff: "drop" },
  "-I": { value: "required" },
  "-l": { value: "required" },
  "-U": { value: "attached", rediff: "drop" },
  "-B": { value: "attached" },
  "-M": { value: "attached" },
  "-C": { value: "attached" },
  "-W": { rediff: "drop" },
  "--unified": { value: "attached", rediff: "drop" },
  "--function-context": { rediff: "drop" },
  "--no-function-context": { rediff: "drop" },
  "--relative": { value: "attached", rediff: "relative" },
  "--no-relative": { rediff: "relative" },
  "--stat": { value: "attached", unsupportedOutput: "always" },
  "--numstat": { unsupportedOutput: "always" },
  "--shortstat": { unsupportedOutput: "always" },
  "--dirstat": { value: "attached", unsupportedOutput: "always" },
  "--dirstat-by-file": { value: "attached", unsupportedOutput: "always" },
  "--cumulative": { unsupportedOutput: "always" },
  "--summary": { unsupportedOutput: "always" },
  "--name-only": { unsupportedOutput: "always" },
  "--name-status": { unsupportedOutput: "always" },
  "--raw": { unsupportedOutput: "always" },
  "--patch-with-stat": { unsupportedOutput: "always" },
  "--patch-with-raw": { unsupportedOutput: "always" },
  "--compact-summary": { unsupportedOutput: "always" },
  "--word-diff": { value: "attached", unsupportedOutput: "always" },
  "--color-words": { value: "attached", unsupportedOutput: "always" },
  "--color-moved": { value: "attached", unsupportedOutput: "always" },
  "--no-patch": { unsupportedOutput: "always" },
  "-s": { unsupportedOutput: "always" },
  "--exit-code": { unsupportedOutput: "always" },
  "--quiet": { unsupportedOutput: "always" },
  "--check": { unsupportedOutput: "always" }
};
function gitDiffOptionPolicy(name) {
  return Object.prototype.hasOwnProperty.call(OPTION_POLICY, name) ? OPTION_POLICY[name] : {};
}

// ../core/src/git-argument-policy.ts
function consumesNextArgument(arg) {
  if (arg.startsWith("--")) return gitDiffOptionPolicy(arg).value === "required";
  if (!arg.startsWith("-")) return false;
  for (let i = 1; i < arg.length; i++) {
    if (gitDiffOptionPolicy(`-${arg[i]}`).value === "required") return i === arg.length - 1;
    if (gitDiffOptionPolicy(`-${arg[i]}`).value === "attached") return false;
  }
  return false;
}
function parseGitDiffArgs(args) {
  const options = [];
  const positionalIndices = [];
  let separatorIndex = null;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (separatorIndex !== null) {
      positionalIndices.push(i);
    } else if (arg === "--") {
      separatorIndex = i;
    } else if (arg.startsWith("--")) {
      const equals = arg.indexOf("=");
      const option = {
        index: i,
        arg,
        name: equals < 0 ? arg : arg.slice(0, equals)
      };
      if (equals >= 0) option.value = arg.slice(equals + 1);
      else if (consumesNextArgument(arg) && i + 1 < args.length) {
        option.value = args[++i];
      }
      options.push(option);
    } else if (arg.startsWith("-")) {
      for (let j = 1; j < arg.length; j++) {
        const name = arg[j];
        const option = { index: i, arg, name: `-${name}` };
        options.push(option);
        if (gitDiffOptionPolicy(`-${name}`).value === "required" || gitDiffOptionPolicy(`-${name}`).value === "attached") {
          if (j + 1 < arg.length) option.value = arg.slice(j + 1);
          else if (gitDiffOptionPolicy(`-${name}`).value === "required" && i + 1 < args.length) {
            option.value = args[++i];
          }
          break;
        }
      }
    } else {
      positionalIndices.push(i);
    }
  }
  return { options, positionalIndices, separatorIndex };
}
function findUnsupportedGitDiffOptions(args) {
  const offending = parseGitDiffArgs(args).options.filter((option) => {
    const output = gitDiffOptionPolicy(option.name).unsupportedOutput;
    return output === "always" || output === "attached" && option.arg.includes("=");
  });
  return [...new Set(offending.map((option) => option.index))].map((index) => args[index]);
}

// ../core/src/git-argument-text.ts
function scanGitDiffArgs(value) {
  const args = [];
  let current = "";
  let started = false;
  let quote = null;
  let danglingEscape = false;
  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    if (quote === "'") {
      if (char === "'") quote = null;
      else current += char;
      continue;
    }
    if (quote === '"') {
      if (char === "\\" && (value[i + 1] === '"' || value[i + 1] === "\\")) {
        current += value[++i];
      } else if (char === '"') {
        quote = null;
      } else {
        current += char;
      }
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      started = true;
      continue;
    }
    if (char === "\\" && i + 1 < value.length) {
      current += value[++i];
      started = true;
      continue;
    }
    if (/\s/.test(char)) {
      if (started) {
        args.push(current);
        current = "";
        started = false;
      }
      continue;
    }
    if (char === "\\") danglingEscape = true;
    current += char;
    started = true;
  }
  if (started) args.push(current);
  const syntaxError = quote !== null ? `unterminated ${quote === "'" ? "single" : "double"} quote` : danglingEscape ? "trailing escape" : null;
  return { args, syntaxError };
}
function tokenizeGitDiffArgs(value) {
  return scanGitDiffArgs(value).args;
}

// ../core/src/git-diff-sides.ts
var WORKING_TREE = { kind: "working-tree" };
var INDEX = { kind: "index" };
var HEAD = { kind: "revision", rev: "HEAD", implicit: true };
function revision(rev) {
  return rev === "" ? HEAD : { kind: "revision", rev, implicit: false };
}
function mergeBase(left, right) {
  return { kind: "merge-base", left: left || "HEAD", right: right || "HEAD" };
}
function unknownSides(reason) {
  return { oldSide: { kind: "unknown", reason }, newSide: { kind: "unknown", reason } };
}
function describeGitDiffSides(argv) {
  const parsed = parseGitDiffArgs(argv);
  const names = new Set(parsed.options.map((option) => option.name));
  if (names.has("--no-index")) return unknownSides("--no-index compares paths, not snapshots");
  const revs = parsed.positionalIndices.filter((index) => parsed.separatorIndex === null || index < parsed.separatorIndex).map((index) => argv[index]);
  const cached = names.has("--cached") || names.has("--staged");
  const reverse = names.has("-R");
  const useMergeBase = names.has("--merge-base");
  const sides = describeRevisionSides(revs, cached, useMergeBase);
  return reverse ? { oldSide: sides.newSide, newSide: sides.oldSide } : sides;
}
function describeRevisionSides(revs, cached, useMergeBase) {
  if (revs.length === 0) {
    if (useMergeBase) return unknownSides("--merge-base requires a revision");
    return cached ? { oldSide: HEAD, newSide: INDEX } : { oldSide: INDEX, newSide: WORKING_TREE };
  }
  if (revs.length === 1) {
    const rev = revs[0];
    const symmetric = rev.indexOf("...");
    if (symmetric !== -1) {
      if (cached) return unknownSides("--cached does not accept a revision range");
      const left = rev.slice(0, symmetric);
      const right = rev.slice(symmetric + 3);
      return { oldSide: mergeBase(left, right), newSide: revision(right) };
    }
    const range = rev.indexOf("..");
    if (range !== -1) {
      if (cached) return unknownSides("--cached does not accept a revision range");
      return { oldSide: revision(rev.slice(0, range)), newSide: revision(rev.slice(range + 2)) };
    }
    const oldSide = useMergeBase ? mergeBase(rev, "HEAD") : revision(rev);
    return { oldSide, newSide: cached ? INDEX : WORKING_TREE };
  }
  if (revs.length === 2) {
    if (cached) return unknownSides("--cached does not accept two revisions");
    const [left, right] = revs;
    return {
      oldSide: useMergeBase ? mergeBase(left, right) : revision(left),
      newSide: revision(right)
    };
  }
  return unknownSides(`a combined diff of ${revs.length} revisions has no single old side`);
}

// src/stack/shell-args.ts
function formatShellArgs(args) {
  return args.map((arg) => /^[A-Za-z0-9_./:=,@+%-]+$/.test(arg) ? arg : `'${arg.replace(/'/g, "'\\''")}'`).join(" ");
}

// src/stack/stats.ts
function shortstat(from, to, paths = []) {
  const text = gitValue([...ROOT_PATHS, "diff", "--shortstat", from, to, "--", ...paths]);
  const count = (kind) => {
    const match = new RegExp(`(\\d+) ${kind}`).exec(text);
    return match ? Number(match[1]) : 0;
  };
  return { files: count("file"), insertions: count("insertion"), deletions: count("deletion") };
}
function diffstat({ files, insertions, deletions }) {
  return `${files} file${files === 1 ? "" : "s"} changed +${insertions} -${deletions}`;
}

// src/stack/resolve.ts
var STACK_OPTIONS = /* @__PURE__ */ new Set(["--staged", "--cached", "--merge-base"]);
var SELECTING_OPTIONS = /* @__PURE__ */ new Set([
  "--diff-filter",
  "-S",
  "-G",
  "--pickaxe-all",
  "--pickaxe-regex",
  "--find-object",
  "--relative",
  "--skip-to",
  "--ignore-submodules",
  "--ita-invisible-in-index",
  "--ita-visible-in-index"
]);
function classify(argv, parsed) {
  const end = parsed.separatorIndex ?? argv.length;
  const positionals = parsed.positionalIndices.filter((index) => index < end);
  const implicitPaths = positionals.length > 0 ? tokenizeGitDiffArgs(
    git([
      "rev-parse",
      "--no-revs",
      "--no-flags",
      "--sq",
      ...positionals.map((index) => argv[index]),
      ...parsed.separatorIndex === null ? [] : ["--"]
    ])
  ) : [];
  const firstPath = positionals.length - implicitPaths.length;
  if (parsed.separatorIndex === null) {
    const ambiguous = positionals.slice(0, firstPath).map((index) => argv[index]).find(import_fs2.existsSync);
    if (ambiguous !== void 0) {
      throw new StackError(
        `'${ambiguous}' names both a revision and a file. Use -- to separate them.`
      );
    }
  }
  const pathIndices = new Set(positionals.slice(firstPath));
  const positionalIndices = new Set(positionals);
  const paths = [...implicitPaths, ...argv.slice(end + 1)];
  const optionNames = /* @__PURE__ */ new Map();
  for (const option of parsed.options) {
    optionNames.set(option.index, [...optionNames.get(option.index) ?? [], option.name]);
  }
  const passThrough = [];
  let keeping = false;
  for (let i = 0; i < end; i++) {
    const names = optionNames.get(i);
    if (positionalIndices.has(i)) {
      keeping = false;
    } else if (names !== void 0) {
      keeping = !names.some((name) => STACK_OPTIONS.has(name));
      if (keeping) passThrough.push(argv[i]);
    } else if (keeping) {
      passThrough.push(argv[i]);
    }
  }
  const sidesArgv = argv.slice(0, end).filter((_, index) => !pathIndices.has(index));
  return { sidesArgv, paths, passThrough };
}
function refuseUnstackable(argv, parsed) {
  const names = new Set(parsed.options.map((option) => option.name));
  if (names.has("--no-index")) {
    throw new StackError(
      "--no-index compares files outside the repository; there is no history to stack on"
    );
  }
  if (names.has("-R")) {
    throw new StackError("-R reverses the diff; name the same diff in its forward direction");
  }
  const selecting = [...names].filter((name) => SELECTING_OPTIONS.has(name));
  if (selecting.length > 0) {
    throw new StackError(
      `${selecting.join(", ")}: these options select changes and cannot be stacked. To limit the stack to specific paths, name them after --`
    );
  }
  const unsupported = findUnsupportedGitDiffOptions(argv);
  if (unsupported.length > 0) {
    throw new StackError(
      `${unsupported.join(" ")}: self-review cannot load this output format; leave it out`
    );
  }
}
function snapshot(worktree) {
  const realIndex = path2.resolve(gitValue(["rev-parse", "--git-path", "index"]));
  return withTempDir((dir) => {
    const copy = path2.join(dir, "index");
    if ((0, import_fs2.existsSync)(realIndex)) (0, import_fs2.copyFileSync)(realIndex, copy);
    const env = { GIT_INDEX_FILE: copy };
    if (worktree) {
      git(["-C", gitValue(["rev-parse", "--show-toplevel"]), "add", "--update"], { env });
    }
    const result = tryGit(["write-tree"], { env });
    if (result.status !== 0) {
      throw new StackError(`cannot snapshot the index:
${result.stderr.trim()}`);
    }
    return result.stdout.trim();
  });
}
function indexCommit() {
  const head = commitOf("HEAD");
  const tree = snapshot(false);
  if (tree === treeOf(head)) return head;
  return gitValue(["commit-tree", tree, "-p", head], {
    input: "The index this stack builds on\n"
  });
}
function mergeBase2(left, right) {
  const result = tryGit(["merge-base", commitOf(left), commitOf(right)]);
  if (result.status !== 0) throw new StackError(`${left} and ${right} have no merge base`);
  return result.stdout.trim();
}
function unstackableSide(side) {
  const reason = side.kind === "unknown" ? side.reason : `the ${side.kind} cannot be that side`;
  return new StackError(`cannot stack this diff: ${reason}`);
}
function resolveBase(side) {
  switch (side.kind) {
    case "revision":
      return commitOf(side.rev);
    case "merge-base":
      return mergeBase2(side.left, side.right);
    case "index":
      return indexCommit();
    default:
      throw unstackableSide(side);
  }
}
function resolveTarget(side) {
  switch (side.kind) {
    case "revision":
      return treeOf(commitOf(side.rev));
    case "index":
      return snapshot(false);
    case "working-tree":
      return snapshot(true);
    default:
      throw unstackableSide(side);
  }
}
function describeSide(side) {
  switch (side.kind) {
    case "revision":
      return side.rev;
    case "merge-base":
      return `the merge base of ${side.left} and ${side.right}`;
    case "index":
      return "the index";
    case "working-tree":
      return "the working tree";
    case "unknown":
      return side.reason;
  }
}
function resolveDiff(argv) {
  const parsed = parseGitDiffArgs(argv);
  refuseUnstackable(argv, parsed);
  const { sidesArgv, paths, passThrough } = classify(argv, parsed);
  const { oldSide, newSide } = describeGitDiffSides(sidesArgv);
  const base = resolveBase(oldSide);
  const target = resolveTarget(newSide);
  return {
    base,
    target,
    paths,
    passThrough,
    summary: `${describeSide(newSide)} against ${describeSide(oldSide)}`
  };
}
function changedPaths(base, target, paths) {
  const tokens = nulSplit(
    git([
      ...ROOT_PATHS,
      "diff",
      "--name-status",
      "--no-renames",
      "-z",
      base,
      target,
      "--",
      ...paths
    ])
  );
  const changes = [];
  for (let i = 0; i + 1 < tokens.length; i += 2) {
    changes.push({ status: tokens[i], path: tokens[i + 1] });
  }
  return changes;
}
function rawDiff(base, target, paths = []) {
  return gitBytes([
    ...ROOT_PATHS,
    "diff",
    "--raw",
    "--no-renames",
    "--no-abbrev",
    "-z",
    base,
    target,
    "--",
    ...paths
  ]);
}
var NO_CHANGES = "No changes to stack.";
function cmdResolve(argv) {
  const { base, target, paths, passThrough, summary } = resolveDiff(argv);
  const changes = changedPaths(base, target, paths);
  if (changes.length === 0) {
    process.stdout.write(`${NO_CHANGES}
`);
    return 3;
  }
  const lines = [`base     ${base}`, `target   ${target}  (${summary})`];
  if (paths.length > 0) lines.push(`paths    ${formatShellArgs(paths)}`);
  lines.push(`options  ${passThrough.length > 0 ? formatShellArgs(passThrough) : "(none)"}`);
  lines.push(`diff     ${diffstat(shortstat(base, target, paths))}`);
  for (const change of changes) lines.push(`${change.status}	${change.path}`);
  process.stdout.write(`${lines.join("\n")}
`);
  return 0;
}

// src/stack/spec.ts
var import_fs3 = require("fs");
function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isStringArray(value) {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}
function isNonEmptyString(value) {
  return typeof value === "string" && value.trim() !== "";
}
function stepProblems(step, index) {
  const where = `steps[${index}]`;
  if (!isObject(step)) return [`${where} must be an object`];
  const problems = [];
  if (!isNonEmptyString(step.slug)) problems.push(`${where}: "slug" must be a non-empty string`);
  if (!isNonEmptyString(step.subject) || step.subject.includes("\n")) {
    problems.push(`${where}: "subject" must be a non-empty single line`);
  }
  if (step.description !== void 0 && typeof step.description !== "string") {
    problems.push(`${where}: "description" must be a string`);
  }
  if (!isStringArray(step.files) || step.files.length === 0) {
    problems.push(`${where}: "files" must be a non-empty array of paths`);
  }
  return problems;
}
function specProblems(spec) {
  if (!isObject(spec)) return ["the spec must be a JSON object"];
  const problems = [];
  if (!isStringArray(spec.diff_args)) problems.push('"diff_args" must be an array of strings');
  if (!isNonEmptyString(spec.prefix)) problems.push('"prefix" must be a non-empty string');
  if (spec.trailers !== void 0 && !isStringArray(spec.trailers)) {
    problems.push('"trailers" must be an array of strings');
  }
  if (!Array.isArray(spec.steps) || spec.steps.length === 0) {
    problems.push('"steps" must be a non-empty array');
  } else {
    spec.steps.forEach((step, index) => problems.push(...stepProblems(step, index)));
  }
  return problems;
}
function loadSpec(file) {
  let parsed;
  try {
    parsed = JSON.parse((0, import_fs3.readFileSync)(file, "utf8"));
  } catch (error) {
    throw new StackError(`${file}: ${error.message}`);
  }
  const problems = specProblems(parsed);
  if (problems.length > 0) throw new StackError(`${file}:
  ${problems.join("\n  ")}`);
  const json = parsed;
  return {
    diffArgs: json.diff_args,
    prefix: json.prefix,
    trailers: json.trailers ?? [],
    steps: json.steps.map((step) => ({
      slug: step.slug,
      subject: step.subject,
      description: step.description ?? "",
      files: step.files
    }))
  };
}
function branchName(spec, step) {
  return `${spec.prefix}/${step.slug}`;
}
function stackBase(spec) {
  return gitValue(["rev-parse", "--verify", `refs/heads/${branchName(spec, spec.steps[0])}^`]);
}

// src/stack/build.ts
function partitionProblems(spec, changes) {
  const problems = [];
  const slugs = /* @__PURE__ */ new Set();
  const owner = /* @__PURE__ */ new Map();
  for (const step of spec.steps) {
    if (slugs.has(step.slug)) problems.push(`slug '${step.slug}' is used twice`);
    slugs.add(step.slug);
    for (const file of step.files) {
      const previous = owner.get(file);
      if (previous !== void 0) problems.push(`${file}: in both ${previous} and ${step.slug}`);
      else if (!changes.has(file)) {
        problems.push(`${file}: in ${step.slug}, but the diff does not touch it`);
      }
      if (previous === void 0) owner.set(file, step.slug);
    }
  }
  for (const file of [...changes.keys()].sort()) {
    if (!owner.has(file)) problems.push(`${file}: changed, but in no step`);
  }
  return problems;
}
function branchNameProblems(spec) {
  const problems = [];
  const names = spec.steps.map((step) => branchName(spec, step));
  for (const name of new Set(names)) {
    if (tryGit(["check-ref-format", "--branch", name]).status !== 0) {
      problems.push(`'${name}' is not a valid branch name`);
    }
    const parent = names.find((other) => name.startsWith(`${other}/`));
    if (parent !== void 0)
      problems.push(`'${name}' cannot be a branch while '${parent}' is one`);
  }
  return problems;
}
function takenBranchProblems(spec) {
  const existing = git(["for-each-ref", "--format=%(refname)", "refs/heads/"]).split("\n").filter((ref) => ref !== "").map((ref) => ref.slice("refs/heads/".length));
  const under = existing.filter((name) => name === spec.prefix || name.startsWith(`${spec.prefix}/`));
  const problems = [];
  if (under.length > 0) {
    problems.push(`branches already exist under the prefix:
    ${under.join("\n    ")}`);
  }
  const names = spec.steps.map((step) => branchName(spec, step));
  for (const name of existing) {
    if (!under.includes(name) && names.some((branch) => branch.startsWith(`${name}/`))) {
      problems.push(`branch '${name}' exists, so no branch can be created under it`);
    }
  }
  return problems;
}
function treeEntries(tree) {
  const entries = /* @__PURE__ */ new Map();
  for (const line of nulSplit(git(["ls-tree", "-r", "--full-tree", "-z", tree]))) {
    const tab = line.indexOf("	");
    const [mode, , oid] = line.slice(0, tab).split(" ");
    entries.set(line.slice(tab + 1), { mode, oid });
  }
  return entries;
}
function commitMessage(spec, step) {
  const trailers = spec.trailers.length > 0 ? `
${spec.trailers.join("\n")}
` : "";
  return `${step.subject}
${trailers}`;
}
function indexInfo(step, changes, entries, zero) {
  return step.files.map((file) => {
    if (changes.get(file) === "D") return `0 ${zero}	${file}\0`;
    const entry = entries.get(file);
    if (entry === void 0) throw new StackError(`${file}: not in the target tree`);
    return `${entry.mode} ${entry.oid}	${file}\0`;
  }).join("");
}
function buildCommits(spec, base, target, changes) {
  const entries = treeEntries(target);
  const zero = "0".repeat(base.length);
  return withTempDir((dir) => {
    const env = { GIT_INDEX_FILE: path3.join(dir, "index") };
    git(["read-tree", base], { env });
    let parent = base;
    return spec.steps.map((step) => {
      git(["update-index", "-z", "--index-info"], {
        env,
        input: indexInfo(step, changes, entries, zero)
      });
      const tree = gitValue(["write-tree"], { env });
      parent = gitValue(["commit-tree", tree, "-p", parent], {
        input: commitMessage(spec, step)
      });
      return { branch: branchName(spec, step), commit: parent, subject: step.subject };
    });
  });
}
function createBranches(steps) {
  git(["update-ref", "-m", "self-review-stack build", "--stdin"], {
    input: steps.map((step) => `create refs/heads/${step.branch} ${step.commit}
`).join("")
  });
}
function report(spec, base, passThrough, summary, steps) {
  const baseShort = shortSha(base);
  const width = Math.max(...steps.map((step) => step.branch.length));
  const lines = [
    `Built ${steps.length} steps on ${baseShort} for \`${formatShellArgs(["git", "diff", ...spec.diffArgs])}\`:`,
    ...steps.map(
      (step) => `  ${step.branch.padEnd(width)}  ${shortSha(step.commit)}  ${step.subject}`
    ),
    `The stack reproduces the diff: ${summary}.`,
    "Diff args for each step's guide:"
  ];
  let previous = baseShort;
  for (const step of steps) {
    lines.push(`  ${formatShellArgs([`${previous}..${step.branch}`])}`);
    previous = step.branch;
  }
  if (passThrough.length > 0) {
    lines.push(`Guide mode shows each step without: ${formatShellArgs(passThrough)}`);
  }
  return `${lines.join("\n")}
`;
}
function cmdBuild(specFile) {
  const spec = loadSpec(specFile);
  const { base, target, paths, passThrough, summary } = resolveDiff(spec.diffArgs);
  const changes = new Map(changedPaths(base, target, paths).map((c) => [c.path, c.status]));
  if (changes.size === 0) throw new StackError(NO_CHANGES);
  const problems = [
    ...partitionProblems(spec, changes),
    ...branchNameProblems(spec),
    ...takenBranchProblems(spec)
  ];
  if (problems.length > 0) throw new StackError(`refusing to build:
  ${problems.join("\n  ")}`);
  const steps = buildCommits(spec, base, target, changes);
  const top = steps[steps.length - 1].commit;
  if (!rawDiff(base, top).equals(rawDiff(base, target, paths))) {
    throw new StackError("the stack does not reproduce the diff; no branches were created");
  }
  createBranches(steps);
  process.stdout.write(report(spec, base, passThrough, summary, steps));
  return 0;
}

// src/stack/check-imports.ts
var path4 = __toESM(require("path"), 1);
var SOURCE = /\.(?:[cm]?[jt]sx?|svelte|vue)$/;
var FROM = /\b(?:import|export)\s+(?:type\s+)?([\p{L}\p{N}_$*{}\s,]*?)\s*from\s*(['"])([^'"\n]+)\2/gu;
var BARE = /\bimport\s*(?:\(\s*)?(['"])([^'"\n]+)\1/g;
var DECLARED = /\bexport\s+(?:declare\s+)?(?:default\s+)?(?:async\s+)?(?:abstract\s+)?(?:const|let|var|function\*?|class|type|interface|enum|namespace)\s+([\p{L}\p{N}_$]+)/gu;
var LISTED = /\bexport\s+(?:type\s+)?\{([^}]*)\}/g;
var STAR = /\bexport\s+\*\s+from\b/;
var COMPONENT = /\.(?:svelte|vue)$/;
var EMITTED_JS = /^(.*)(\.[cm]?js)$/s;
var SOURCE_SUFFIXES = {
  ".js": [".ts", ".tsx", ".d.ts"],
  ".mjs": [".mts", ".d.mts"],
  ".cjs": [".cts", ".d.cts"]
};
var RESOLUTION_SUFFIXES = [
  "",
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".svelte",
  ".vue",
  ".d.ts",
  ".mts",
  ".cts",
  ".d.mts",
  ".d.cts",
  "/index.ts",
  "/index.tsx",
  "/index.js",
  "/index.jsx",
  "/index.svelte"
];
function bracedNames(clause, side) {
  const match = /\{([^}]*)\}/.exec(clause);
  if (!match) return [];
  const names = [];
  for (let item of match[1].split(",")) {
    item = item.trim();
    if (item.startsWith("type ")) item = item.slice(5).trim();
    if (item === "") continue;
    const parts = item.split(" as ");
    names.push(parts[side === 0 ? 0 : parts.length - 1].trim());
  }
  return names;
}
function exportedNames(text) {
  const names = /* @__PURE__ */ new Set();
  for (const match of text.matchAll(DECLARED)) names.add(match[1]);
  for (const match of text.matchAll(LISTED)) {
    for (const name of bracedNames(`{${match[1]}}`, -1)) names.add(name);
  }
  return { names, hasStar: STAR.test(text) };
}
function normalize(file) {
  const normal = path4.posix.normalize(file);
  return normal.length > 1 && normal.endsWith("/") ? normal.slice(0, -1) : normal;
}
function resolveImport(source, importer, aliases, tree) {
  let target;
  if (source.startsWith(".")) {
    target = normalize(path4.posix.join(path4.posix.dirname(importer), source));
  } else {
    const alias = aliases.find((candidate) => source.startsWith(candidate.prefix));
    if (!alias) return { target: null, found: true };
    const directory = alias.directory.replace(/\/+$/, "");
    const rest = source.slice(alias.prefix.length);
    target = normalize(directory === "" ? rest : `${directory}/${rest}`);
  }
  const emitted = EMITTED_JS.exec(target);
  const candidates = emitted ? [target, ...SOURCE_SUFFIXES[emitted[2]].map((suffix) => emitted[1] + suffix)] : RESOLUTION_SUFFIXES.map((suffix) => target + suffix);
  const match = candidates.find((candidate) => tree.has(candidate));
  return match === void 0 ? { target, found: false } : { target: match, found: true };
}
function compileIgnores(patterns) {
  return patterns.map((pattern) => {
    try {
      return new RegExp(pattern);
    } catch (error) {
      throw new StackError(`--ignore ${pattern}: ${error.message}`);
    }
  });
}
function importsOf(text) {
  return [
    ...[...text.matchAll(FROM)].map((match) => ({ clause: match[1], source: match[3] })),
    ...[...text.matchAll(BARE)].map((match) => ({ clause: "", source: match[2] }))
  ];
}
function show(ref, file) {
  return git(["show", `${ref}:${file}`]);
}
function fileProblems(ref, file, tree, changed, aliases, ignores) {
  const problems = [];
  for (const { clause, source } of importsOf(show(ref, file))) {
    if (ignores.some((pattern) => pattern.test(source))) continue;
    const { target, found } = resolveImport(source, file, aliases, tree);
    if (!found) {
      problems.push(`${ref}: ${file} imports ${source}, which does not exist at this step`);
      continue;
    }
    if (target === null || !changed.has(target) || COMPONENT.test(target)) continue;
    const wanted = bracedNames(clause, 0);
    if (wanted.length === 0) continue;
    const { names, hasStar } = exportedNames(show(ref, target));
    if (hasStar) continue;
    for (const name of wanted) {
      if (!names.has(name)) {
        problems.push(
          `${ref}: ${file} imports ${name} from ${source}, which ${target} does not export at this step`
        );
      }
    }
  }
  return problems;
}
function cmdCheckImports({ specFile, aliases, ignores }) {
  const patterns = compileIgnores(ignores);
  const spec = loadSpec(specFile);
  const base = stackBase(spec);
  const top = branchName(spec, spec.steps[spec.steps.length - 1]);
  const changed = new Set(changedPaths(base, top, []).map((change) => change.path));
  let problems = 0;
  for (const step of spec.steps) {
    const ref = branchName(spec, step);
    const tree = new Set(nulSplit(git(["ls-tree", "-r", "--full-tree", "--name-only", "-z", ref])));
    const files = [...changed].filter((file) => tree.has(file) && SOURCE.test(file)).sort();
    for (const file of files) {
      for (const line of fileProblems(ref, file, tree, changed, aliases, patterns)) {
        process.stdout.write(`${line}
`);
        problems += 1;
      }
    }
  }
  process.stdout.write(`${problems} problem(s)
`);
  return problems > 0 ? 1 : 0;
}

// src/stack/table.ts
var import_fs4 = require("fs");
var path5 = __toESM(require("path"), 1);
var REVIEW_EVENT = /^\[serve\] (?:Review ready at (\S+)|Review complete\b)|^\[main\] Review written to (.+)$/gm;
function reviewStatus(specDir, slug) {
  const review = `${slug}.review.xml`;
  let log;
  try {
    log = (0, import_fs4.readFileSync)(path5.join(specDir, `${slug}.review.log`), "utf8");
  } catch (error) {
    return error.code === "ENOENT" ? "not started" : "cannot read review log";
  }
  const last = [...log.matchAll(REVIEW_EVENT)].pop();
  if (last === void 0) return "no save or review URL, see log";
  const [, url, desktopPath] = last;
  if (url !== void 0) return url;
  if (desktopPath !== void 0 && desktopPath !== path5.join(specDir, review)) {
    return "saved to another file, see log";
  }
  return `completed (\`${review}\`)`;
}
function cell(text) {
  return text.replace(/\|/g, "\\|").replace(/\s*\r?\n\s*/g, " ");
}
function cmdTable(specFile) {
  const spec = loadSpec(specFile);
  const specDir = path5.dirname(path5.resolve(specFile));
  const base = stackBase(spec);
  const rows = ["| # | Step | Description | Diff | Review |", "|---|---|---|---|---|"];
  let previous = base;
  spec.steps.forEach((step, index) => {
    const ref = branchName(spec, step);
    const size = diffstat(shortstat(previous, ref));
    const status = reviewStatus(specDir, step.slug);
    rows.push(`| ${index + 1} | \`${ref}\` | ${cell(step.description)} | ${size} | ${status} |`);
    previous = ref;
  });
  rows.push(`| | **Total** | | **${diffstat(shortstat(base, previous))}** | |`);
  process.stdout.write(`${rows.join("\n")}
`);
  return 0;
}

// src/stack/cli.ts
var USAGE = `usage: stack.cjs resolve <git-diff-args...>
       stack.cjs build <spec.json>
       stack.cjs check-imports <spec.json> [--alias PREFIX=DIR]... [--ignore REGEX]...
       stack.cjs table <spec.json>

Run inside the repository.
  resolve        Report the base, target, options and changed paths.
  build          Validate the spec and create all step branches together.
  check-imports  Check relative and aliased JS/TS imports in each step.
  table          Print step sizes and review status.

A spec contains "diff_args", "prefix" and "steps". Each step needs "slug",
"subject" and "files" from the repository root. "trailers" and "description"
are optional. See the self-review-stack skill for a complete example.

Exit status:
  0  Success
  1  Error or import check findings
  2  Usage error
  3  No changes to stack (resolve only)`;
var UsageError = class extends Error {
};
function parseCheckImports(args) {
  const specs = [];
  const aliases = [];
  const ignores = [];
  for (let i = 0; i < args.length; i += 1) {
    const option = /^(--alias|--ignore)(?:=(.*))?$/s.exec(args[i]);
    if (!option) {
      if (args[i].startsWith("-")) throw new UsageError(`unknown option ${args[i]}`);
      specs.push(args[i]);
      continue;
    }
    const [, name, inline] = option;
    const value = inline ?? args[i += 1];
    if (value === void 0) throw new UsageError(`${name} needs a value`);
    if (name === "--ignore") {
      ignores.push(value);
      continue;
    }
    const separator = value.indexOf("=");
    if (separator < 1) throw new UsageError(`--alias needs PREFIX=DIR, got '${value}'`);
    aliases.push({ prefix: value.slice(0, separator), directory: value.slice(separator + 1) });
  }
  if (specs.length !== 1) throw new UsageError("check-imports takes one spec file");
  return { specFile: specs[0], aliases, ignores };
}
function main(argv) {
  const [command, ...args] = argv;
  try {
    if (command === "resolve") return cmdResolve(args);
    if (command === "build" && args.length === 1) return cmdBuild(args[0]);
    if (command === "check-imports") return cmdCheckImports(parseCheckImports(args));
    if (command === "table" && args.length === 1) return cmdTable(args[0]);
  } catch (error) {
    if (error instanceof UsageError) {
      process.stderr.write(`stack.cjs ${command}: ${error.message}

${USAGE}
`);
      return 2;
    }
    if (!(error instanceof StackError)) throw error;
    process.stderr.write(`${error.message}
`);
    return 1;
  }
  const help = command === "-h" || command === "--help";
  (help ? process.stdout : process.stderr).write(`${USAGE}
`);
  return help ? 0 : 2;
}
process.exitCode = main(process.argv.slice(2));
