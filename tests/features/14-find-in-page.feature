Feature: Find in Page
  As a developer reviewing code
  I want to search for text across all files in the diff
  So that I can quickly locate specific code patterns or keywords

  Background:
    Given a git repository with a file "src/example.ts" containing:
      """
      function authenticate(user) {
        const token = generateToken(user);
        if (!token) throw new Error("auth failed");
        return token;
      }
      const longLine = "0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 0123456789 horizon-marker";
      """
    And I launch self-review
    And the file tree should list 1 file

  Scenario: Opening find bar with Ctrl+F
    When I press "Ctrl+F"
    Then the find bar should be visible
    And the find input should be focused

  Scenario: Searching for text highlights matches
    When I press "Ctrl+F"
    And I type "token" in the find bar
    And I press "Enter"
    Then the match counter should show "1 of 4"
    And the first match should be highlighted

  Scenario: Cycling through matches with Enter
    When I press "Ctrl+F"
    And I type "token" in the find bar
    And I press "Enter"
    Then the match counter should show "1 of 4"
    And I press "Enter"
    Then the match counter should show "2 of 4"
    And I press "Enter"
    Then the match counter should show "3 of 4"

  Scenario: Searching for multi-character queries
    When I press "Ctrl+F"
    And I type "authenticate" in the find bar
    And I press "Enter"
    Then the match counter should show "1 of 1"

  Scenario: Finding a match beyond the edge of an unwrapped line
    When I disable line wrapping for Find
    And I press "Ctrl+F"
    And I type "horizon-marker" in the find bar
    And I press "Enter"
    Then the match counter should show "1 of 1"
    And the match in the unwrapped line should scroll into view

  Scenario: Closing find bar with Escape
    When I press "Ctrl+F"
    And I type "token" in the find bar
    And I press "Escape"
    Then the find bar should not be visible

  Scenario: Pressing Ctrl+F again focuses the find field instead of closing the bar
    When I press "Ctrl+F"
    And I type "token" in the find bar
    And I press "Enter"
    Then the match counter should show "1 of 4"
    When I press "Ctrl+F"
    Then the find bar should be visible
    And the find input should be focused
    And the find input text should be selected
