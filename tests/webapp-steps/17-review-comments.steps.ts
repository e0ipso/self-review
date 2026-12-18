/**
 * Webapp step definitions for Feature 17: the review comments dock and sheet.
 * Comment controls inside the sheet carry a `sheet-` test id prefix.
 */
import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { getPage } from './app';

const { When, Then } = createBdd();

const sheet = () => getPage().getByTestId('review-comments-sheet');
const reviewPart = () => getPage().getByTestId('review-comments-sheet-review');
/** The review-level root comment: replies and composers also start with `sheet-comment-`. */
const reviewComment = () =>
  reviewPart().locator(
    '[data-testid^="sheet-comment-"]:not([data-testid^="sheet-comment-input"]):not([data-testid^="sheet-comment-collapse"]):not([data-testid^="sheet-comment-jump"])'
  );

async function submitComposer(selector: string, text: string, submit: string): Promise<void> {
  const page = getPage();
  await page.locator(`${selector} textarea`).fill(text);
  await page.getByTestId(submit).click();
  await expect(page.locator(selector)).toHaveCount(0);
}

When('I open the review comments sheet', async () => {
  await getPage().getByTestId('review-comments-button').click();
  await expect(sheet()).toHaveAttribute('data-open', 'true');
});

When('I start a review comment', async () => {
  await getPage().getByTestId('review-comments-sheet-add-btn').click();
  await expect(getPage().getByTestId('review-comments-sheet-composer')).toBeVisible();
});

When('I submit the review comment {string}', async ({}, text: string) => {
  await submitComposer('[data-testid="sheet-comment-input"]', text, 'sheet-add-comment-btn');
});

When('I reply {string} to the review comment', async ({}, text: string) => {
  await reviewComment().locator('[data-testid^="sheet-reply-btn-"]').click();
  await submitComposer('[data-testid="sheet-reply-input"]', text, 'sheet-add-reply-btn');
});

When('I edit the review comment to {string}', async ({}, text: string) => {
  const comment = reviewComment();
  await comment.hover();
  await comment.locator('button:has(> .lucide-pencil)').first().click();
  await submitComposer('[data-testid="sheet-comment-input"]', text, 'sheet-add-comment-btn');
});

When('I delete the review comment', async () => {
  const comment = reviewComment();
  await comment.hover();
  await comment.locator('button:has(> .lucide-trash-2)').first().click();
});

When('I jump to the inline comment {string} from the sheet', async ({}, body: string) => {
  const inline = getPage().getByTestId('review-comments-sheet-inline');
  await expect(inline).toContainText(body);
  await inline.locator('[data-testid^="sheet-comment-jump-"]').click();
});

Then('the review comments button should show {int}', async ({}, count: number) => {
  const button = getPage().getByTestId('review-comments-button');
  await expect(button.locator('.tabular-nums')).toHaveText(String(count));
});

Then('Finish Review should be a {string} button', async ({}, variant: string) => {
  const finish = getPage().getByTestId('finish-review-btn');
  if (variant === 'prominent') await expect(finish).toHaveClass(/\bglass-action\b/);
  else await expect(finish).not.toHaveClass(/\bglass-action\b/);
});

Then('the Review part of the sheet should show {string}', async ({}, text: string) => {
  await expect(reviewPart()).toContainText(text);
});

Then('the Review part of the sheet should say there are no review comments', async () => {
  await expect(reviewComment()).toHaveCount(0);
  await expect(getPage().getByTestId('review-comments-sheet-empty')).toBeVisible();
});

Then('the file tree should not mention review-level comments', async () => {
  await expect(getPage().getByTestId('file-tree')).not.toContainText('Review-level comments');
});

Then('the review comments sheet should be closed', async () => {
  await expect(sheet()).toHaveAttribute('data-open', 'false');
});

Then('new line {int} of {string} should be in view', async ({}, line: number, filePath: string) => {
  const row = getPage().locator(`[data-testid="new-line-${filePath}-${line}"]`);
  await expect(row).toBeInViewport();
});
