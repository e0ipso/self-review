Feature: Review comments dock and sheet
  As a reviewer
  I want one place for the comments on the whole review and on its lines
  So that feedback that belongs to no file has a home and every comment is one click away

  Scenario: A review-level comment is added, replied to, edited and deleted in the sheet
    Given the webapp is loaded with commenting categories
    And I have added a comment "Inline note" on new line 5 of "src/auth/login.ts"
    Then the review comments button should show 1
    When I open the review comments sheet
    And I start a review comment
    Then Finish Review should be a "glass" button
    When I submit the review comment "Overall the change is sound"
    Then Finish Review should be a "prominent" button
    And the Review part of the sheet should show "Overall the change is sound"
    And the review comments button should show 2
    And the file tree should list 6 files
    And the file tree should not mention review-level comments
    When I reply "Except the retry loop" to the review comment
    Then the Review part of the sheet should show "Except the retry loop"
    When I edit the review comment to "Overall the change is risky"
    Then the Review part of the sheet should show "Overall the change is risky"
    When I delete the review comment
    Then the Review part of the sheet should say there are no review comments
    And the review comments button should show 1

  Scenario: An inline comment in the sheet jumps to its line
    Given the webapp is loaded with commenting categories
    And I have added a comment "Check this line" on new line 5 of "src/auth/login.ts"
    When I scroll the diff pane to the bottom
    And I open the review comments sheet
    And I jump to the inline comment "Check this line" from the sheet
    Then the review comments sheet should be closed
    And new line 5 of "src/auth/login.ts" should be in view
