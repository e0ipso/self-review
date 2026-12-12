Feature: Content under the toolbar
  As a reviewer
  I want the diff to scroll under a translucent toolbar
  So that the window reads as one surface and nothing I navigate to hides beneath it

  # jsdom performs no layout, so these geometry checks run in a real browser.

  Background:
    Given the webapp is loaded with fixture data

  Scenario: The diff rests below the toolbar and scrolls beneath it
    Then the "README.md" file header should sit directly below the toolbar
    When I scroll the diff viewer down by 300 pixels
    Then diff lines should be beneath the toolbar
    And the toolbar should blur the content beneath it
    And the stuck file header should blur the content beneath it
    And headers resting in their sections should stay opaque

  Scenario: A file chosen in the file tree lands below the toolbar
    When I scroll the diff viewer down by 300 pixels
    And I click "src/config.ts" in the file tree
    Then the "src/config.ts" file header should sit directly below the toolbar

  Scenario: Diff hints skip targets under the toolbar and under stuck headers
    When I scroll the diff viewer down by 300 pixels
    And I press "f"
    Then every diff hint label should be below the toolbar
    And no hint label should point at a line under the stuck file header

  Scenario: Focusing a line control under the stuck header brings it into view
    When I scroll the diff viewer down by 300 pixels
    And I focus a line control hidden under the stuck file header
    Then the focused control should be below the stuck file header

  Scenario: Collapsing a file whose header is stuck keeps the next file in place
    When I scroll so that the "src/config.ts" section starts under the toolbar
    And I collapse the "src/config.ts" file from its header
    Then the "src/legacy.ts" file section should not have moved

  Scenario: Reduced transparency makes the toolbar and the headers opaque
    Given the system asks for reduced transparency
    When I scroll the diff viewer down by 300 pixels
    Then the toolbar should be opaque
    And the stuck file header should be opaque
