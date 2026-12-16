---
id: 10
group: "documentation"
dependencies: [2]
status: "completed"
created: 2026-12-16
skills:
  - technical-writing
  - markdown
complexity_score: 4
execution_profile: "docs-and-config"
---
# Update the guide skill and project docs for v2

## Objective
Teach the `self-review-guide` skill to author v2 guides and update repository docs to describe v2 and the new Guided mode.

## Skills Required
Technical writing; Markdown.

## Acceptance Criteria
- [ ] `.agents/skills/self-review-guide/SKILL.md` documents `urn:self-review-guide:v2`, when to split a file across chapters with `<slice>` ranges, how to write neutral `<note>` text and `<check>` prompts (no verdicts, no suppression), a v2 example, and `xmllint --noout --schema assets/self-review-guide-v2.xsd`.
- [ ] The SKILL.md example validates with that xmllint command (exit 0).
- [ ] `AGENTS.md` references `self-review-guide-v2.xsd`.
- [ ] `docs/PRD.md` and `README.md` Guided mode sections describe sub-file slicing, inline notes and local checks, Chapter Stage, and the floating dock with Journey/Checks sheet.
- [ ] Kenkeep node `.ai/kenkeep/nodes/review-xml/schema/practice-keep-the-xsd-schema-in-sync-across-its-two-locations.md` names the v2 path.
- [ ] `grep -rn "guide-v1" --exclude-dir=node_modules --exclude-dir=.git . | grep -v strikethroo` prints nothing outside frozen historical docs.
- [ ] `.agents/skills/self-review-stack/` and `packages/skill-scripts/src` checked for guide v1 references; if any inlined core module changed, run `npm run build:skills --workspace @self-review/skill-scripts` and commit the bundle. `npx prettier --check` on changed files exits 0.

## Technical Requirements
Follow `.prettierignore` (do not reformat vendored skills or managed knowledge).

## Input Dependencies
Task 2 (final vocabulary and behavior).

## Output Artifacts
Updated docs and skill.

## Implementation Notes
<details>
- Write plainly and briefly. Match existing doc voice.
- `packages/react/AGENTS.md` token docs belong to task 4; do not duplicate.
</details>
