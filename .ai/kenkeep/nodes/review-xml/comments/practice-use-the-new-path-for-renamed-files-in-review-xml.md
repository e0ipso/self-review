---
type: practice
title: Use the new path for renamed and copied files in review XML
description: >-
  For change-type="renamed" or "copied", the path attribute carries the new
  path, not the original path.
tags:
  - self-review
  - xml
  - renames
kk_schema_version: 3
kk_id: practice-use-the-new-path-for-renamed-files-in-review-xml
kk_derived_from:
  - .agents/skills/self-review-critique/SKILL.md
  - .agents/skills/self-review-apply/assets/self-review-v3.xsd
kk_relates_to:
  - map-review-xml-format-and-xsd
kk_depends_on: []
kk_confidence: high
---
When a file is renamed (`change-type="renamed"`) or copied (`change-type="copied"`), the `path` attribute on `<file>` is the new path. The critique skill reads a renamed file at its new path when it gathers context.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/self-review-critique/SKILL.md](../../../../../.agents/skills/self-review-critique/SKILL.md)
[2] [.agents/skills/self-review-apply/assets/self-review-v3.xsd](../../../../../.agents/skills/self-review-apply/assets/self-review-v3.xsd)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-review-xml-format-and-xsd](../schema/map-review-xml-format-and-xsd.md)
<!-- kk:related:end -->
