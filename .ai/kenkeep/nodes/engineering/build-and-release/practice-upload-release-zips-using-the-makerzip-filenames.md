---
type: practice
title: Upload release ZIPs using the MakerZIP filenames
description: Upload MakerZIP archives directly by glob without renaming them.
tags:
  - release
  - packaging
kk_schema_version: 3
kk_id: practice-upload-release-zips-using-the-makerzip-filenames
kk_derived_from:
  - .github/workflows/release.yml
  - .github/workflows/release-darwin.yml
kk_relates_to:
  - map-self-review
kk_depends_on: []
kk_confidence: high
---
Upload Linux and macOS release ZIPs with their original MakerZIP filenames. Use the platform output glob instead of reconstructing a product-name/version filename or renaming the archive.

<!-- kk:citations:start -->
# Citations

[1] [.github/workflows/release.yml](../../../../../.github/workflows/release.yml)
[2] [.github/workflows/release-darwin.yml](../../../../../.github/workflows/release-darwin.yml)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-self-review](../../app/map-self-review.md)
<!-- kk:related:end -->
