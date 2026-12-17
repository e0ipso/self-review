import { expect, type Locator } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { getPage, launchWebapp } from './app';

const { Given, When, Then } = createBdd();
const scroller = '[data-scroll-container="diff"]';
const shared = () => getPage().getByTestId('file-section-shared.txt');
const next = () => getPage().getByTestId('file-section-next.txt');
const disclosure = (section: Locator) =>
  section.locator('[data-file-header] button[aria-expanded]');
const scrollLeft = (locator: Locator) => locator.evaluate(element => element.scrollLeft);

Given('the raw navigation fixture in {string} mode', async ({}, view: string) => {
  const page = await launchWebapp({ fixture: 'raw-navigation', view });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await shared()
    .first()
    .evaluate(element => element.scrollIntoView({ block: 'start' }));
});

When('I Tab from the first file header into its line actions', async () => {
  const page = getPage();
  const section = shared().first();
  await section.getByTestId('add-file-comment-shared.txt').focus();
  await page.keyboard.press('Tab');
  await expect(
    section.getByRole('button', { name: 'Comment on old line 1', exact: true })
  ).toBeFocused();
});

Then('one Tab should leave the line actions in either direction', async () => {
  const page = getPage();
  await page.keyboard.press('Shift+Tab');
  await expect(shared().first().getByTestId('add-file-comment-shared.txt')).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(disclosure(shared().nth(1))).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(shared().first().getByTestId('comment-icon-old-1')).toBeFocused();
});

Then('I can navigate and open a new-line draft using the keyboard', async () => {
  const page = getPage();
  const section = shared().first();
  await page.keyboard.press('ArrowRight');
  await expect(section.getByTestId('comment-icon-new-1')).toBeFocused();
  await page.keyboard.press('End');
  await expect(section.getByTestId('comment-icon-new-36')).toBeFocused();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowDown');
  await expect(section.getByTestId('comment-icon-new-2')).toBeFocused();
  await expect(section.locator('[data-comment-gutter][tabindex="0"]')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(section.getByTestId('comment-input')).toContainText('Comment on line 2');
  const editor = section.getByPlaceholder('Add your review comment… (paste or drop images here)');
  await expect(editor).toBeFocused();
  await page.keyboard.type('fg');
  await expect(editor).toHaveValue('fg');
});

Then(
  /^scrolling (old|unified) code horizontally should move other (?:old|unified) lines and keep the gutters fixed$/,
  async ({}, pane: string) => {
    const page = getPage();
    const section = shared().first();
    const cells = section.locator(`[data-raw-scroll-cell="${pane}"]`);
    const rail = section.locator(`[data-raw-scrollbar="${pane}"]`);
    const gutter = section.getByTestId('old-line-shared.txt-1');
    await expect(rail).toHaveAttribute('tabindex', '0');
    await cells.first().hover();
    const gutterBefore = await gutter.boundingBox();
    const header = disclosure(section);
    const headerBefore = await header.boundingBox();
    await page.mouse.wheel(370, 0);
    await expect.poll(() => scrollLeft(cells.nth(1))).toBe(370);
    await expect.poll(() => scrollLeft(cells.nth(2))).toBe(370);
    expect(await scrollLeft(cells.first())).toBe(370);
    expect(await scrollLeft(rail)).toBe(370);
    expect(await gutter.boundingBox()).toEqual(gutterBefore);
    expect(await header.boundingBox()).toEqual(headerBefore);
    expect(await scrollLeft(page.locator(scroller))).toBe(0);
    if (pane === 'old') {
      expect(await scrollLeft(section.locator('[data-raw-scroll-cell="new"]').first())).toBe(0);
    }
  }
);

Then('browser text search should find a match offscreen in the new pane', async () => {
  const page = getPage();
  expect(
    await page.evaluate(() =>
      (window as typeof window & { find?(text: string): boolean }).find?.('horizontal find target')
    )
  ).toBe(true);
  expect(await page.evaluate(() => getSelection()?.toString())).toBe('horizontal find target');
});

Then('horizontal scrolling should be keyboard accessible', async () => {
  const page = getPage();
  const section = shared().first();
  const oldCode = section.locator('[data-raw-scroll-cell="old"]').first();
  const scrollbar = section.getByRole('region', { name: 'Scroll old lines horizontally' });
  const railBox = (await scrollbar.boundingBox())!;
  // The diff scrolls under the status strip; the rail rests above it.
  const strip = (await page.getByTestId('status-bar').boundingBox())!;
  expect(railBox.y + railBox.height).toBeLessThanOrEqual(strip.y);
  const before = await scrollLeft(oldCode);
  await section.getByTestId('comment-icon-old-1').focus();
  await page.keyboard.press('Tab');
  await expect(scrollbar).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => scrollLeft(oldCode)).toBeLessThan(before);
});

Then('the next file should align under the toolbar', async () => {
  await expect
    .poll(() =>
      next().evaluate((element, selector) => {
        const container = element.closest(selector)!;
        const inset = parseFloat(getComputedStyle(container).scrollPaddingTop);
        return Math.abs(
          element.getBoundingClientRect().top - container.getBoundingClientRect().top - inset
        );
      }, scroller)
    )
    .toBeLessThan(2);
});

When('I scroll until the second shared file header is stuck', async () => {
  const second = shared().nth(1);
  await second.evaluate((element, selector) => {
    const container = element.closest(selector)!;
    const inset = parseFloat(getComputedStyle(container).scrollPaddingTop);
    container.scrollTop +=
      element.getBoundingClientRect().top - container.getBoundingClientRect().top - inset + 90;
  }, scroller);
});

Then(
  'collapsing that file should collapse both occurrences and keep the following file in place',
  async () => {
    const before = await next().boundingBox();
    await disclosure(shared().nth(1)).click();
    await expect(shared().locator('button[aria-expanded="false"]')).toHaveCount(2);
    await expect
      .poll(async () => Math.abs((await next().boundingBox())!.y - before!.y))
      .toBeLessThan(2);
  }
);

When('the second shared file starts below the stuck first occurrence', async () => {
  await shared()
    .nth(1)
    .evaluate((element, selector) => {
      const container = element.closest(selector)!;
      const inset = parseFloat(getComputedStyle(container).scrollPaddingTop);
      container.scrollTop +=
        element.getBoundingClientRect().top - container.getBoundingClientRect().top - inset - 200;
    }, scroller);
});

Then('collapsing that file should keep its disclosure in place', async () => {
  const secondDisclosure = disclosure(shared().nth(1));
  const before = (await secondDisclosure.boundingBox())!.y;
  await secondDisclosure.click();
  await expect(shared().locator('button[aria-expanded="false"]')).toHaveCount(2);
  await expect
    .poll(async () => Math.abs((await secondDisclosure.boundingBox())!.y - before))
    .toBeLessThan(2);
});
