# kenkeep Index: app / ui / interactions

↑ Parent: [ui](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Clamp multi-line drag-selection to a single hunk and a single side**](practice-clamp-multi-line-drag-selection-to-a-single-hunk-and-a-single-side.md) to learn about: Drag-to-select for comment ranges cannot cross hunk boundaries; in split view it's locked to the side where it started. #drag-select #hunks #split-view
- Open [**Prefill the suggestion proposed-code editor with the original code**](practice-prefill-the-suggestion-proposed-code-editor-with-the-original-code.md) to learn about: When the user activates a suggestion, prefill the proposed-code field with the original so they can edit in place. #suggestions #ux
- Open [**Restore collapsed panels inside flushSync**](practice-restore-collapsed-panels-inside-flushsync.md) to learn about: react-resizable-panels' expand() only writes to its store; flush the render before measuring rects. #react #panels #dom #keyboard-navigation
- Open [**Use shadcn/ui components instead of raw HTML for UI**](practice-use-shadcn-ui-components-instead-of-raw-html-for-ui.md) to learn about: All buttons, inputs, dropdowns, dialogs, etc. must use shadcn/ui; no raw HTML equivalents. #strikethroo #ui #shadcn

## Components (what exists)
- Open [**Vimium-style keyboard navigation**](map-vimium-style-keyboard-navigation.md) to learn about: f activates line-comment hints, g activates file-jump hints, j/k scroll the diff, Ctrl/Cmd+F opens the desktop find bar, Escape dismisses. #keyboard #navigation #vimium
- Open [**Emoji shortcode support in comments**](map-emoji-shortcode-support-in-comments.md) to learn about: Typing :xx in the comment editor triggers an inline autocomplete; :shortcode: text is converted to Unicode in rendered markdown. #strikethroo #emoji #comments

## By topic

### #strikethroo
- Open [**PRE_PLAN hook**](../../../planning/authoring/map-pre-plan-hook.md) — Pre-planning hook that establishes scope control, simplicity principles, and PRD-only output before plan creation.
- Open [**POST_PHASE hook**](../../../planning/execution/map-post-phase-hook.md) — Create a phase commit and update blueprint progress before advancing.
- Open [**POST_PLAN hook**](../../../planning/authoring/map-post-plan-hook.md) — Require self-validation steps and decide whether docs or AGENTS.md need updates.
### #comments
- Open [**Comment author attribution**](../../../review-xml/comments/map-comment-author-attribution.md) — An author attribute (the model name) marks a comment or reply as AI-written; without it the UI shows 'You' with a person icon.
- Open [**Treat every review comment as actionable, including questions**](../../../skills/apply/practice-treat-every-review-comment-as-actionable-including-questions.md) — Question-category comments often imply a code change is needed; answer purely informational ones in the summary.
- Open [**Pair line-number attributes correctly in review comments**](../../../review-xml/line-anchors/practice-pair-line-number-attributes-correctly-in-review-comments.md) — Line comments carry exactly one complete new-line or old-line pair; file-level comments carry neither. The app enforces this, not the XSD.
### #dom
- Open [**Restore collapsed panels inside flushSync**](practice-restore-collapsed-panels-inside-flushsync.md) — react-resizable-panels' expand() only writes to its store; flush the render before measuring rects.
### #drag-select
- Open [**Clamp multi-line drag-selection to a single hunk and a single side**](practice-clamp-multi-line-drag-selection-to-a-single-hunk-and-a-single-side.md) — Drag-to-select for comment ranges cannot cross hunk boundaries; in split view it's locked to the side where it started.
### #emoji
- Open [**Emoji shortcode support in comments**](map-emoji-shortcode-support-in-comments.md) — Typing :xx in the comment editor triggers an inline autocomplete; :shortcode: text is converted to Unicode in rendered markdown.
### #hunks
- Open [**Clamp multi-line drag-selection to a single hunk and a single side**](practice-clamp-multi-line-drag-selection-to-a-single-hunk-and-a-single-side.md) — Drag-to-select for comment ranges cannot cross hunk boundaries; in split view it's locked to the side where it started.
### #keyboard
- Open [**Vimium-style keyboard navigation**](map-vimium-style-keyboard-navigation.md) — f activates line-comment hints, g activates file-jump hints, j/k scroll the diff, Ctrl/Cmd+F opens the desktop find bar, Escape dismisses.
### #keyboard-navigation
- Open [**Restore collapsed panels inside flushSync**](practice-restore-collapsed-panels-inside-flushsync.md) — react-resizable-panels' expand() only writes to its store; flush the render before measuring rects.
### #navigation
- Open [**Vimium-style keyboard navigation**](map-vimium-style-keyboard-navigation.md) — f activates line-comment hints, g activates file-jump hints, j/k scroll the diff, Ctrl/Cmd+F opens the desktop find bar, Escape dismisses.
### #panels
- Open [**Restore collapsed panels inside flushSync**](practice-restore-collapsed-panels-inside-flushsync.md) — react-resizable-panels' expand() only writes to its store; flush the render before measuring rects.
- Open [**Drive resizable panels through the imperative handle in jsdom**](../../../engineering/testing/practice-drive-resizable-panels-through-the-imperative-handle-in-jsdom.md) — react-resizable-panels needs a ResizeObserver stub under jsdom and never fires onResize there.
### #react
- Open [**Restore collapsed panels inside flushSync**](practice-restore-collapsed-panels-inside-flushsync.md) — react-resizable-panels' expand() only writes to its store; flush the render before measuring rects.
- Open [**Drive resizable panels through the imperative handle in jsdom**](../../../engineering/testing/practice-drive-resizable-panels-through-the-imperative-handle-in-jsdom.md) — react-resizable-panels needs a ResizeObserver stub under jsdom and never fires onResize there.
- Open [**@self-review/react package**](../../../packages/architecture/boundaries/map-self-review-react-package.md) — Embeddable React UI layer: diff viewer, file tree, commenting, syntax highlighting.
### #shadcn
- Open [**Use shadcn/ui components instead of raw HTML for UI**](practice-use-shadcn-ui-components-instead-of-raw-html-for-ui.md) — All buttons, inputs, dropdowns, dialogs, etc. must use shadcn/ui; no raw HTML equivalents.
### #split-view
- Open [**Clamp multi-line drag-selection to a single hunk and a single side**](practice-clamp-multi-line-drag-selection-to-a-single-hunk-and-a-single-side.md) — Drag-to-select for comment ranges cannot cross hunk boundaries; in split view it's locked to the side where it started.
### #suggestions
- Open [**Apply review suggestions bottom-to-top by line number**](../../../skills/apply/practice-apply-review-suggestions-bottom-to-top-by-line-number.md) — Sort suggestions by line number descending before applying so earlier edits don't invalidate later line references.
- Open [**Copy original-code verbatim from the source file**](../../../skills/critique/suggestions/practice-copy-original-code-verbatim-from-the-source-file.md) — The <original-code> in a suggestion must match the file content exactly; the applying agent locates the replacement target via text matching.
- Open [**Use <suggestion> blocks whenever a concrete fix can be proposed**](../../../skills/critique/suggestions/practice-use-suggestion-blocks-whenever-a-concrete-fix-can-be-proposed.md) — For each comment with an actionable fix, include a <suggestion> so the human reviewer can accept or reject the change individually.
### #ui
- Open [**Force unified view for added and deleted files**](../previews/practice-force-unified-view-for-added-and-deleted-files.md) — Files with changeType added or deleted always render in unified view regardless of the user's selected mode.
- Open [**@self-review/react package**](../../../packages/architecture/boundaries/map-self-review-react-package.md) — Embeddable React UI layer: diff viewer, file tree, commenting, syntax highlighting.
- Open [**Use shadcn/ui components instead of raw HTML for UI**](practice-use-shadcn-ui-components-instead-of-raw-html-for-ui.md) — All buttons, inputs, dropdowns, dialogs, etc. must use shadcn/ui; no raw HTML equivalents.
### #ux
- Open [**Prefill the suggestion proposed-code editor with the original code**](practice-prefill-the-suggestion-proposed-code-editor-with-the-original-code.md) — When the user activates a suggestion, prefill the proposed-code field with the original so they can edit in place.
- Open [**Trigger large-payload guard at configurable file/line thresholds**](../../architecture/practice-trigger-large-payload-guard-at-configurable-file-line-thresholds.md) — When a diff exceeds \`max-files\` (default 500) or \`max-total-lines\` (default 100000), prompt the user; continuing enables lazy loading.
- Open [**Differentiate Finish Review from window close**](../lifecycle/practice-differentiate-finish-review-from-window-close.md) — Finish Review saves and exits after publication succeeds. Closing the window via OS shows a Save & Quit / Discard / Cancel dialog when there is unsaved work.
### #vimium
- Open [**Vimium-style keyboard navigation**](map-vimium-style-keyboard-navigation.md) — f activates line-comment hints, g activates file-jump hints, j/k scroll the diff, Ctrl/Cmd+F opens the desktop find bar, Escape dismisses.