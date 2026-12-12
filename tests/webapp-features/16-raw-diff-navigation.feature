Feature: Raw diff navigation

  Scenario Outline: Tab enters and leaves line commenting in one step
    Given the raw navigation fixture in "<layout>" mode
    When I Tab from the first file header into its line actions
    Then one Tab should leave the line actions in either direction
    And I can navigate and open a new-line draft using the keyboard

    Examples:
      | layout  |
      | split   |
      | unified |

  Scenario: Split panes share horizontal position independently
    Given the raw navigation fixture in "split" mode
    When I click the "No Wrap" toggle in the toolbar
    Then scrolling old code horizontally should move other old lines and keep the gutters fixed
    And horizontal scrolling should be keyboard accessible
    And browser text search should find a match offscreen in the new pane

  Scenario: Unified code shares horizontal position without moving the file header
    Given the raw navigation fixture in "unified" mode
    When I click the "No Wrap" toggle in the toolbar
    Then scrolling unified code horizontally should move other unified lines and keep the gutters fixed
    When I click "next.txt" in the file tree
    Then the next file should align under the toolbar

  Scenario: Collapsing the second occurrence keeps the following file in place
    Given the raw navigation fixture in "split" mode
    When I scroll until the second shared file header is stuck
    Then collapsing that file should collapse both occurrences and keep the following file in place

  Scenario: Collapsing a visible duplicate keeps its disclosure in place
    Given the raw navigation fixture in "split" mode
    When the second shared file starts below the stuck first occurrence
    Then collapsing that file should keep its disclosure in place
