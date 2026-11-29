---
type: map
title: self-review
description: >-
  Local review app with a GitHub-style PR review UI for git diffs, files,
  directories, and remote GitHub PRs or GitLab MRs; desktop (Electron) and
  loopback HTTP CLI hosts write feedback as XML.
tags:
  - strikethroo
  - app
  - overview
kk_schema_version: 3
kk_id: map-self-review
kk_derived_from:
  - AGENTS.md
  - docs/PRD.md
  - README.md
kk_relates_to:
  - practice-limit-file-writes-to-the-review-xml-and-assets-directory
  - practice-make-no-network-connections-at-runtime
  - map-testing-layers-unit-e2e
  - practice-do-not-install-or-use-webpack
  - practice-run-the-webapp-e2e-project-in-the-dev-container
  - practice-don-t-support-windows
  - practice-exclude-generated-assistant-tooling-from-eslint
  - practice-extract-shared-logic-before-duplicating-across-call-sites
  - practice-favor-simple-maintainable-solutions-over-clever-ones
  - practice-fix-the-root-cause-in-tests-never-write-test-specific-code-in-production
  - practice-implement-only-what-the-user-explicitly-requests
  - practice-lead-each-platform-installation-section-with-homebrew
  - practice-upload-release-zips-using-the-makerzip-filenames
  - practice-use-conventional-commit-naming-for-pr-titles
kk_depends_on: []
kk_confidence: high
---
`self-review` is a local review app with a GitHub-style PR review UI, built for solo developers
checking AI-generated code. It reviews git diffs, single files, directories (all files treated as
new when there is no git context), and remote GitHub PRs or GitLab MRs by URL. The Electron desktop
app and the loopback HTTP CLI (`packages/serve`) share the same core engine and React UI. Supported
platforms are macOS and Linux.

The workflow is CLI-first and one-shot: open → review → close → XML written to a file (default
`./review.xml`). The XML is meant mainly for AI agents to consume. No state persists between runs;
serve mode runs a loopback listener only for the duration of one review.

When launched outside a git repo without a directory argument (for example, from an app launcher),
the desktop app shows a welcome screen with a directory picker and a remote URL field instead of
exiting.

<!-- kk:citations:start -->
# Citations

[1] [AGENTS.md](../../../../AGENTS.md)
[2] [docs/PRD.md](../../../../docs/PRD.md)
[3] [README.md](../../../../README.md)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [practice-limit-file-writes-to-the-review-xml-and-assets-directory](practice-limit-file-writes-to-the-review-xml-and-assets-directory.md)
- Related: [practice-make-no-network-connections-at-runtime](practice-make-no-network-connections-at-runtime.md)
- Related: [map-testing-layers-unit-e2e](../engineering/testing/map-testing-layers-unit-e2e.md)
- Related: [practice-do-not-install-or-use-webpack](../engineering/build-and-release/practice-do-not-install-or-use-webpack.md)
- Related: [practice-run-the-webapp-e2e-project-in-the-dev-container](../engineering/testing/practice-run-the-webapp-e2e-project-in-the-dev-container.md)
- Related: [practice-don-t-support-windows](../engineering/build-and-release/practice-don-t-support-windows.md)
- Related: [practice-exclude-generated-assistant-tooling-from-eslint](../engineering/git-workflow/practice-exclude-generated-assistant-tooling-from-eslint.md)
- Related: [practice-extract-shared-logic-before-duplicating-across-call-sites](../engineering/code-quality/practice-extract-shared-logic-before-duplicating-across-call-sites.md)
- Related: [practice-favor-simple-maintainable-solutions-over-clever-ones](../engineering/code-quality/practice-favor-simple-maintainable-solutions-over-clever-ones.md)
- Related: [practice-fix-the-root-cause-in-tests-never-write-test-specific-code-in-production](../engineering/testing/practice-fix-the-root-cause-in-tests-never-write-test-specific-code-in-production.md)
- Related: [practice-implement-only-what-the-user-explicitly-requests](../engineering/code-quality/practice-implement-only-what-the-user-explicitly-requests.md)
- Related: [practice-lead-each-platform-installation-section-with-homebrew](../engineering/build-and-release/practice-lead-each-platform-installation-section-with-homebrew.md)
- Related: [practice-upload-release-zips-using-the-makerzip-filenames](../engineering/build-and-release/practice-upload-release-zips-using-the-makerzip-filenames.md)
- Related: [practice-use-conventional-commit-naming-for-pr-titles](../engineering/git-workflow/practice-use-conventional-commit-naming-for-pr-titles.md)
<!-- kk:related:end -->
