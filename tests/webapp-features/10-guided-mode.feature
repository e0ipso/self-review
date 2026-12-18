Feature: Guided Walkthrough Mode
  As a developer reviewing AI-generated code with a walkthrough guide
  I want the review shown one guide chapter at a time, with notes and checks
  So that I can review the change in the author's intended reading order

  # No Background: the regression-guard scenario must load WITHOUT a guide,
  # so each scenario declares its own Given.
  #
  # The guide fixture splits src/retry.ts across "Core change" (its first
  # hunk) and "Configuration" (its second hunk). No slice claims its third
  # hunk, so that hunk lands in the implicit "Everything else" chapter.
  #
  # Stale-path coverage note: the harness's guide seam carries the same
  # display-ready payload the Electron main process sends over `guide:load`,
  # i.e. groups already reconciled against the diff. A guide entry pointing
  # at a nonexistent path is dropped during that main-process reconciliation,
  # which is covered by unit tests in packages/core/src/guide-parser.test.ts
  # and defensively in packages/react/src/utils/guide-display.test.ts. Faking
  # a pre-reconciliation payload here would test a state production never
  # renders, so that case is intentionally not duplicated at this tier.
  #
  # Check state is session-local. The serve project asserts that the written
  # review.xml holds none of it (tests/serve/serve-review.spec.ts).

  Scenario: Group headers render in guide order with their rationales
    Given the webapp is loaded with fixture data and a walkthrough guide
    Then the file tree should show guide groups in this order:
      | group           | rationale                                       |
      | Core change     | The new module and the call site that adopts it |
      | Configuration   | Settings that gate the new behavior             |
      | Everything else |                                                 |

  Scenario: Files render within groups in guide order and unmentioned files land under "Everything else"
    Given the webapp is loaded with fixture data and a walkthrough guide
    Then the file tree should list files in this order:
      | file                 |
      | src/new-feature.ts   |
      | src/auth/login.ts    |
      | src/retry.ts         |
      | src/config.ts        |
      | src/retry.ts         |
      | README.md            |
      | src/legacy.ts        |
      | docs/architecture.md |
      | src/retry.ts         |
    And "src/new-feature.ts" should appear under guide group "Core change"
    And "src/auth/login.ts" should appear under guide group "Core change"
    And "src/config.ts" should appear under guide group "Configuration"
    And "README.md" should appear under guide group "Everything else"
    And "docs/architecture.md" should appear under guide group "Everything else"
    And the file tree entry for "src/new-feature.ts" should show guide description "adds the feature flags everything else reads"
    And the file section for "src/auth/login.ts" should show guide description "rewrites login flow with sessions and logging"

  Scenario: The stage shows one chapter under a compact header, with no overview panel or status-bar guide
    Given the webapp is loaded with fixture data and a walkthrough guide
    Then the chapter stage should show chapter "Core change" as "1 of 3"
    And the chapter stage should show only these files:
      | file               |
      | src/new-feature.ts |
      | src/auth/login.ts  |
      | src/retry.ts       |
    And the guide overview panel should not be visible
    And the status bar should have no guide control

  Scenario: The dock and the arrow keys step through the chapters
    Given the webapp is loaded with fixture data and a walkthrough guide
    When I click "Next chapter" in the chapter dock
    Then the chapter stage should show chapter "Configuration" as "2 of 3"
    When I press "ArrowRight"
    Then the chapter stage should show chapter "Everything else" as "3 of 3"
    When I press "ArrowLeft"
    Then the chapter stage should show chapter "Configuration" as "2 of 3"
    When I click "Previous chapter" in the chapter dock
    Then the chapter stage should show chapter "Core change" as "1 of 3"

  Scenario: A file split across chapters shows its scope, its full file, and its other chapter
    Given the webapp is loaded with fixture data and a walkthrough guide
    Then the "src/retry.ts" file section should say "Partial file"
    And the "src/retry.ts" file section should show new line 3
    And the "src/retry.ts" file section should not show new line 24
    When I click "Show full file" in the "src/retry.ts" file section
    Then the "src/retry.ts" file section should say "Full file"
    And the "src/retry.ts" file section should show new line 24
    When I click "Chapter excerpt" in the "src/retry.ts" file section
    Then the "src/retry.ts" file section should say "Partial file"
    And the "src/retry.ts" file section should not show new line 24
    When I click "Also in Configuration" in the "src/retry.ts" file section
    Then the chapter stage should show chapter "Configuration" as "2 of 3"
    And the "src/retry.ts" file section should show new line 24
    And the "src/retry.ts" file section should not show new line 3

  Scenario: "Everything else" holds the hunk no slice claims
    Given the webapp is loaded with fixture data and a walkthrough guide
    When I click "Chapter 3: Everything else" in the chapter dock
    Then the chapter stage should show chapter "Everything else" as "3 of 3"
    And the "src/retry.ts" file section should show new line 44
    And the "src/retry.ts" file section should not show new line 3
    And the "src/retry.ts" file section should not show new line 24

  Scenario: Inline notes sit between diff lines and their checks update the counter
    Given the webapp is loaded with fixture data and a walkthrough guide
    Then the guide note "Failed lookups now return null instead of throwing." should follow new line 7 in "src/auth/login.ts"
    And the guide note "Failed lookups now return null instead of throwing." should have a background distinct from context lines
    And the review checks counter should show "0/2"
    When I tick the check "Confirm every caller handles a null result"
    Then the review checks counter should show "1/2"
    When I open the review checks from the toolbar
    Then the guide sheet should be open with the "Checks" section
    And the guide sheet should say "1 of 2 complete"
    When I press "Escape"
    Then the guide sheet should be closed
    And the review checks counter should show "1/2"

  Scenario: The Journey sheet opens from the dock and closes with Escape
    Given the webapp is loaded with fixture data and a walkthrough guide
    When I click "Journey" in the chapter dock
    Then the guide sheet should be open with the "Journey" section
    And the guide sheet should render a Mermaid diagram as SVG
    When I press "Escape"
    Then the guide sheet should be closed
    And the "Journey" button in the chapter dock should have keyboard focus

  Scenario: A Journey file reference brings its file on stage with keyboard focus
    Given the webapp is loaded with fixture data and a walkthrough guide
    When I click "Journey" in the chapter dock
    And I click the file reference "src/config.ts" in the guide sheet
    Then the guide sheet should be closed
    And the chapter stage should show chapter "Configuration" as "2 of 3"
    And the "src/config.ts" file header should have keyboard focus
    When I click "Chapter 1: Core change" in the chapter dock
    And I click "Journey" in the chapter dock
    And I click the file reference "src/auth/login.ts" in the guide sheet
    Then the guide sheet should be closed
    And the chapter stage should show chapter "Core change" as "1 of 3"
    And the "src/auth/login.ts" file header should have keyboard focus

  Scenario: Showing the full file of a collapsed split file opens it
    Given the webapp is loaded with fixture data and a walkthrough guide
    When I click "Collapse src/retry.ts" in the "src/retry.ts" file section
    Then the "src/retry.ts" file section should not show new line 3
    When I click "Show full file" in the "src/retry.ts" file section
    Then the "src/retry.ts" file section should say "Full file"
    And the "src/retry.ts" file section should show new line 3
    And the "src/retry.ts" file section should show new line 24

  Scenario: A check jumps to its note in a collapsed file and focuses it
    Given the webapp is loaded with fixture data and a walkthrough guide
    When I click "Collapse src/retry.ts" in the "src/retry.ts" file section
    And I open the review checks from the toolbar
    And I go to the note of the check "Check that the attempt count is read from the defaults"
    Then the guide sheet should be closed
    And the check "Check that the attempt count is read from the defaults" should have keyboard focus

  Scenario: Toggling to Flat restores the ungrouped diff-order tree and back
    Given the webapp is loaded with fixture data and a walkthrough guide
    When I switch the guide mode to "Flat"
    Then the file tree should show no guide groups
    And the chapter stage should not be visible
    And the file tree should list files in this order:
      | file                 |
      | README.md            |
      | src/auth/login.ts    |
      | src/config.ts        |
      | src/legacy.ts        |
      | docs/architecture.md |
      | src/new-feature.ts   |
      | src/retry.ts         |
    When I switch the guide mode to "Guided"
    Then the chapter stage should show chapter "Core change" as "1 of 3"
    And the file tree should list files in this order:
      | file                 |
      | src/new-feature.ts   |
      | src/auth/login.ts    |
      | src/retry.ts         |
      | src/config.ts        |
      | src/retry.ts         |
      | README.md            |
      | src/legacy.ts        |
      | docs/architecture.md |
      | src/retry.ts         |

  Scenario: Finish Review stays available at the minimum desktop width
    Given the webapp is loaded with fixture data and a walkthrough guide
    When the review is 720 pixels wide
    Then Finish Review should be fully visible and clickable
    When I switch to "Flat" using the toolbar overflow
    Then the chapter stage should not be visible
    When I switch to "Unified view" using the toolbar overflow
    Then the "src/auth/login.ts" file section should use "unified" view
    When I switch to "Split view" using the toolbar overflow
    Then the "src/auth/login.ts" file section should use "split" view
    When I switch to "Guided" using the toolbar overflow
    And I hide the sidebar from the toolbar
    Then Finish Review should be fully visible and clickable

  Scenario: The compact status bar keeps the output path visible
    Given the webapp is loaded with a walkthrough guide and a writable output path
    When the review is 720 pixels wide
    Then the output filename should be visible beside the review summary
    And the status bar should have no guide control

  Scenario: Without a guide there is no toggle, no stage, and the tree is unchanged
    Given the webapp is loaded with fixture data
    Then the guide mode toggle should not be present
    And the chapter stage should not be visible
    And the file tree should show no guide groups
    And the file tree should list files in this order:
      | file                 |
      | README.md            |
      | src/auth/login.ts    |
      | src/config.ts        |
      | src/legacy.ts        |
      | docs/architecture.md |
      | src/new-feature.ts   |

  Scenario: Marking viewed and commenting still work inside Guided mode
    Given the webapp is loaded with fixture data and a walkthrough guide
    When I check the "Viewed" checkbox on the "src/new-feature.ts" file section header
    Then the "Viewed" checkbox for "src/new-feature.ts" should be checked
    When I click the "+" icon on new line 5 in "src/auth/login.ts"
    And I type "Guided mode comment" in the comment input
    And I click "Comment"
    Then the comment should show "Guided mode comment"
    And the file tree entry for "src/auth/login.ts" should show comment count 1
    And the review comments button should show 1
