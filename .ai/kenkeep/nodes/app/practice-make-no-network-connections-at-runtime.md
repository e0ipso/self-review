---
type: practice
title: Limit network access to the update check and remote PR/MR review
description: >-
  No telemetry, accounts, analytics, or CDN fetches; only the desktop startup
  version check and user-requested remote PR/MR loading touch the network, and
  nothing is sent to the forge.
tags:
  - network
  - privacy
  - local-only
kk_schema_version: 3
kk_id: practice-make-no-network-connections-at-runtime
kk_derived_from:
  - AGENTS.md
  - docs/PRD.md
  - README.md
  - src/main/update-service.ts
kk_relates_to:
  - map-self-review
kk_depends_on: []
kk_confidence: high
---
The app makes no outbound network requests at runtime, with two exceptions:

- Desktop startup version check: one non-blocking `GET` to the GitHub Releases API
  (`api.github.com/repos/e0ipso/self-review/releases/latest`, `src/main/update-service.ts`). Any
  failure (offline, timeout, bad status, oversized body) is silently ignored and never fails startup.
- Remote PR/MR review: when the reviewer supplies a forge PR/MR URL, git clones or fetches that
  repository with git's own credentials, and read-only `gh`/`glab` calls look up the base branch and
  fetch discussion threads. Nothing is ever sent to the forge.

No accounts, telemetry, analytics, auto-updates or CDN fetches. All assets are bundled. The serve
HTTP listener binds only `127.0.0.1`.

**Why:** The tool exists to review unfinished or private AI-generated code without pushing it to a
remote server; network features would defeat that purpose.

**How to apply:** Reject features that need network calls, account systems or telemetry beyond the
two exceptions above.

<!-- kk:citations:start -->
# Citations

[1] [AGENTS.md](../../../../AGENTS.md)
[2] [docs/PRD.md](../../../../docs/PRD.md)
[3] [README.md](../../../../README.md)
[4] [src/main/update-service.ts](../../../../src/main/update-service.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-self-review](map-self-review.md)
<!-- kk:related:end -->
