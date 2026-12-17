Feature: Webapp color contrast
  As a reviewer with low vision
  I want every piece of text to meet WCAG 2 AA contrast
  So that I can read the review in either theme

  # axe judges only text that is on screen, so the check first makes the
  # viewport as tall as the page.

  # A text field is identifiable when its border reaches 3:1 against the
  # backdrop and the fill, when its fill reaches 3:1 against the backdrop, or
  # when its visible leading icon or shown placeholder reaches 4.5:1 and its
  # 2 px focus outline reaches 3:1 against the backdrop. Translucent colors,
  # and marks at their opacity, are composited over the paint under them.

  Scenario Outline: File filter and segmented controls in the <theme> theme
    Given the webapp is loaded for a contrast check with "theme=<theme>&view=split"
    Then the file filter is an identifiable field
    And the segment selection has a visible boundary

    Examples:
      | theme |
      | light |
      | dark  |

  Scenario Outline: Comment editor field in the <theme> theme
    Given the webapp is loaded for a contrast check with "theme=<theme>&view=split"
    When I open a comment draft on new line 7 of "src/auth/login.ts"
    Then the comment editor is an identifiable field

    Examples:
      | theme |
      | light |
      | dark  |

  Scenario Outline: Review surfaces in the <theme> theme and <view> view
    Given the webapp is loaded for a contrast check with "<query>"
    And I have added a comment with a suggestion on new line 5 of "src/auth/login.ts"
    When I add a "question" comment on new line 3 of "src/auth/login.ts"
    And I open a comment draft on new line 7 of "src/auth/login.ts"
    Then all text should meet WCAG AA contrast

    Examples:
      | theme | view    | query                                                       |
      | light | split   | theme=light&view=split&categories=commenting&apply=refused  |
      | dark  | split   | theme=dark&view=split&categories=commenting&apply=refused   |
      | light | unified | theme=light&view=unified&categories=commenting&apply=applied |
      | dark  | unified | theme=dark&view=unified&categories=commenting&apply=applied  |

  Scenario Outline: <surface> in the <theme> theme
    Given the webapp is loaded for a contrast check with "<query>"
    Then all text should meet WCAG AA contrast

    Examples:
      | surface           | theme | query                             |
      | Guided mode       | light | theme=light&guide=walkthrough     |
      | Guided mode       | dark  | theme=dark&guide=walkthrough      |
      | Markdown files    | light | theme=light&fixture=markdown      |
      | Markdown files    | dark  | theme=dark&fixture=markdown       |
      | Rendered HTML     | light | theme=light&fixture=rendered-html |
      | Rendered HTML     | dark  | theme=dark&fixture=rendered-html  |
      | Empty diff help   | light | theme=light&fixture=empty         |
      | Empty diff help   | dark  | theme=dark&fixture=empty          |
      | Unwritable output | light | theme=light&output=unwritable     |
      | Unwritable output | dark  | theme=dark&output=unwritable      |
      | Writable output   | light | theme=light&output=writable       |
      | Writable output   | dark  | theme=dark&output=writable        |

  # Guided mode's glass surfaces: the open sheet over the chapter's code, with
  # the dock and an inline note (and its ticked check) on screen.
  #
  Scenario Outline: Guided mode Journey sheet in the <theme> theme
    Given the webapp is loaded for a contrast check with "theme=<theme>&guide=walkthrough"
    When I tick the check "Confirm every caller handles a null result"
    And I click "Journey" in the chapter dock
    Then the guide sheet should be open with the "Journey" section
    And all text should meet WCAG AA contrast

    Examples:
      | theme |
      | light |
      | dark  |

  Scenario Outline: Guided mode Checks sheet in the <theme> theme
    Given the webapp is loaded for a contrast check with "theme=<theme>&guide=walkthrough"
    When I tick the check "Confirm every caller handles a null result"
    And I open the review checks from the toolbar
    Then the guide sheet should be open with the "Checks" section
    And all text should meet WCAG AA contrast

    Examples:
      | theme |
      | light |
      | dark  |
