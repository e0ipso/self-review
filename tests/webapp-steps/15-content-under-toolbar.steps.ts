/**
 * Webapp step definitions for Feature 15: Content under the toolbar.
 */
import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';
import { getPage } from './app';

const { Given, When, Then } = createBdd();

const SCROLLER = '[data-scroll-container="diff"]';

/** The toolbar row: the bar that carries the material, not its content. */
async function toolbarBottom(page: Page): Promise<number> {
  const box = await page.locator('[data-testid="toolbar"]').locator('..').boundingBox();
  expect(box).not.toBeNull();
  return box!.y + box!.height;
}

/** Settles a smooth scroll: resolves once the scroll position holds for a few frames. */
async function settleScroll(page: Page): Promise<void> {
  await page.waitForFunction(
    selector =>
      new Promise<boolean>(resolve => {
        const scroller = document.querySelector(selector)!;
        const start = scroller.scrollTop;
        let frames = 0;
        const check = () => {
          if (scroller.scrollTop !== start) return resolve(false);
          if (++frames === 5) return resolve(true);
          requestAnimationFrame(check);
        };
        requestAnimationFrame(check);
      }),
    SCROLLER,
    { polling: 100, timeout: 5_000 }
  );
}

interface HeaderState {
  path: string;
  /** Moved from its place at the top of its section by sticky positioning. */
  displaced: boolean;
  /** At the sticky position, right below the chrome over the diff. */
  atStickyTop: boolean;
  backdropFilter: string;
  background: string;
  /** Where its controls are, which may carry hint labels. */
  controls: Array<{ left: number; top: number }>;
  top: number;
  bottom: number;
}

/** Every file header's sticky state and fill. */
async function headerStates(page: Page): Promise<HeaderState[]> {
  return page.evaluate(() => {
    const scroller = document.querySelector<HTMLElement>('[data-scroll-container="diff"]')!;
    const visibleTop =
      scroller.getBoundingClientRect().top +
      parseFloat(getComputedStyle(scroller).scrollPaddingTop);
    return Array.from(document.querySelectorAll<HTMLElement>('[data-file-header]')).map(header => {
      const rect = header.getBoundingClientRect();
      const section = header.closest('[data-file-path]')!;
      const fill = getComputedStyle(header.querySelector(':scope > [aria-hidden="true"]')!);
      return {
        path: section.getAttribute('data-file-path')!,
        displaced: section.getBoundingClientRect().top < rect.top - 0.5,
        atStickyTop: Math.abs(rect.top - visibleTop) <= 1,
        backdropFilter: fill.backdropFilter,
        background: fill.backgroundColor,
        controls: Array.from(header.querySelectorAll('[data-hint-action]')).map(control => {
          const box = control.getBoundingClientRect();
          return { left: box.left, top: box.top };
        }),
        top: rect.top,
        bottom: rect.bottom,
      };
    });
  });
}

/** The header stuck under the toolbar. Headers of sections scrolled past are displaced too. */
async function stuckHeader(page: Page): Promise<HeaderState> {
  const stuck = (await headerStates(page)).filter(header => header.displaced && header.atStickyTop);
  expect(stuck).toHaveLength(1);
  return stuck[0];
}

function alphaOf(color: string): number {
  const match = /rgba?\(([^)]+)\)/.exec(color) ?? /color\(srgb ([^)]+)\)/.exec(color);
  if (!match) throw new Error(`Unrecognized color ${color}`);
  const slash = match[1].split('/');
  if (slash.length === 2) return Number(slash[1].trim());
  const parts = match[1].split(',');
  return parts.length === 4 ? Number(parts[3]) : 1;
}

Given('the system asks for reduced transparency', async () => {
  const page = getPage();
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
  });
});

When('I scroll the diff viewer down by {int} pixels', async ({}, distance: number) => {
  const page = getPage();
  await page.locator(SCROLLER).evaluate((scroller, top) => {
    scroller.scrollBy({ top, behavior: 'instant' });
  }, distance);
  await settleScroll(page);
});

When(
  'I scroll so that the {string} section starts under the toolbar',
  async ({}, filePath: string) => {
    const page = getPage();
    await page.locator(SCROLLER).evaluate((scroller, path) => {
      const section = Array.from(document.querySelectorAll('[data-file-path]')).find(
        element => element.getAttribute('data-file-path') === path && scroller.contains(element)
      )!;
      const top = scroller.getBoundingClientRect().top;
      const inset = parseFloat(getComputedStyle(scroller).scrollPaddingTop);
      // Halfway under the chrome: not above the scroller, yet behind the toolbar.
      scroller.scrollTop += section.getBoundingClientRect().top - top - inset / 2;
    }, filePath);
    await settleScroll(page);
  }
);

When('I collapse the {string} file from its header', async ({}, filePath: string) => {
  const page = getPage();
  const boxes = await page.locator(`${SCROLLER} [data-file-path]`).evaluateAll(sections =>
    sections.map(section => ({
      path: section.getAttribute('data-file-path'),
      top: section.getBoundingClientRect().top,
    }))
  );
  await page.evaluate(entries => {
    (window as unknown as { __sectionTops: typeof entries }).__sectionTops = entries;
  }, boxes);
  await page
    .locator(`[data-testid="file-header-${filePath}"] button[aria-expanded="true"]`)
    .click();
  await expect(
    page.locator(`[data-testid="file-header-${filePath}"] button[aria-expanded]`)
  ).toHaveAttribute('aria-expanded', 'false');
});

Then('the {string} file section should not have moved', async ({}, filePath: string) => {
  const page = getPage();
  const moved = await page.evaluate(path => {
    const before = (
      window as unknown as { __sectionTops: Array<{ path: string; top: number }> }
    ).__sectionTops.find(entry => entry.path === path)!;
    const section = Array.from(document.querySelectorAll('[data-file-path]')).find(
      element =>
        element.getAttribute('data-file-path') === path &&
        element.closest('[data-scroll-container="diff"]')
    )!;
    return section.getBoundingClientRect().top - before.top;
  }, filePath);
  expect(Math.abs(moved)).toBeLessThanOrEqual(1);
});

Then(
  'the {string} file header should sit directly below the toolbar',
  async ({}, filePath: string) => {
    const page = getPage();
    const bottom = await toolbarBottom(page);
    // A smooth scroll may not have started yet: wait for where it ends.
    await expect
      .poll(
        async () => {
          const header = await page
            .locator(`[data-testid="file-header-${filePath}"]`)
            .boundingBox();
          return header ? Math.abs(header.y - bottom) : Infinity;
        },
        { timeout: 5_000 }
      )
      .toBeLessThanOrEqual(1);
    await settleScroll(page);
    const header = await page.locator(`[data-testid="file-header-${filePath}"]`).boundingBox();
    expect(Math.abs(header!.y - bottom)).toBeLessThanOrEqual(1);
  }
);

Then('diff lines should be beneath the toolbar', async () => {
  const page = getPage();
  const bottom = await toolbarBottom(page);
  const beneath = await page.locator(`${SCROLLER} [data-line-type]`).evaluateAll(
    (rows, limit) =>
      rows.filter(row => {
        const rect = row.getBoundingClientRect();
        return rect.bottom > 0 && rect.top < limit;
      }).length,
    bottom
  );
  expect(beneath).toBeGreaterThan(0);
});

Then('the toolbar should blur the content beneath it', async () => {
  const page = getPage();
  const style = await page
    .locator('[data-testid="toolbar"]')
    .locator('..')
    .evaluate(bar => {
      const computed = getComputedStyle(bar);
      return { backdropFilter: computed.backdropFilter, background: computed.backgroundColor };
    });
  expect(style.backdropFilter).toContain('blur');
  expect(alphaOf(style.background)).toBeLessThan(1);
});

Then('the stuck file header should blur the content beneath it', async () => {
  const header = await stuckHeader(getPage());
  expect(header.backdropFilter).toContain('blur');
  expect(alphaOf(header.background)).toBeLessThan(1);
});

Then('headers resting in their sections should stay opaque', async () => {
  const resting = (await headerStates(getPage())).filter(header => !header.displaced);
  expect(resting.length).toBeGreaterThan(0);
  for (const header of resting) {
    expect(header.backdropFilter, header.path).toBe('none');
    expect(alphaOf(header.background), header.path).toBe(1);
  }
});

Then('the toolbar should be opaque', async () => {
  const style = await getPage()
    .locator('[data-testid="toolbar"]')
    .locator('..')
    .evaluate(bar => {
      const computed = getComputedStyle(bar);
      return { backdropFilter: computed.backdropFilter, background: computed.backgroundColor };
    });
  expect(style.backdropFilter).toBe('none');
  expect(alphaOf(style.background)).toBe(1);
});

Then('the stuck file header should be opaque', async () => {
  const header = await stuckHeader(getPage());
  expect(header.backdropFilter).toBe('none');
  expect(alphaOf(header.background)).toBe(1);
});

/** Hint labels sit at their target's top-left corner. */
async function hintLabelCorners(page: Page): Promise<Array<{ left: number; top: number }>> {
  const labels = page.locator('[data-testid="hint-overlay"] [data-testid^="hint-label-"]');
  await expect(labels.first()).toBeVisible();
  return labels.evaluateAll(spans =>
    spans.map(span => {
      const box = span.getBoundingClientRect();
      return { left: box.left, top: box.top };
    })
  );
}

const sameCorner = (a: { left: number; top: number }, b: { left: number; top: number }) =>
  Math.abs(a.left - b.left) < 1 && Math.abs(a.top - b.top) < 1;

Then('every diff hint label should be below the toolbar', async () => {
  const page = getPage();
  const bottom = await toolbarBottom(page);
  // The toolbar's own controls take hints too.
  const toolbarControls = await page
    .locator('[data-testid="toolbar"]')
    .locator('..')
    .evaluate(bar =>
      Array.from(bar.querySelectorAll('*')).map(element => {
        const box = element.getBoundingClientRect();
        return { left: box.left, top: box.top };
      })
    );
  const hidden = (await hintLabelCorners(page)).filter(
    label => label.top < bottom - 0.5 && !toolbarControls.some(own => sameCorner(own, label))
  );
  expect(hidden).toEqual([]);
});

Then('no hint label should point at a line under the stuck file header', async () => {
  const page = getPage();
  const header = await stuckHeader(page);
  const covered = (await hintLabelCorners(page)).filter(
    label =>
      label.top >= header.top - 0.5 &&
      label.top < header.bottom &&
      !header.controls.some(own => sameCorner(own, label))
  );
  expect(covered).toEqual([]);
});

When('I focus a line control hidden under the stuck file header', async () => {
  const page = getPage();
  const header = await stuckHeader(page);
  const focused = await page.evaluate(
    ({ path, top, bottom }) => {
      const section = Array.from(
        document.querySelectorAll('[data-scroll-container="diff"] [data-file-path]')
      ).find(element => element.getAttribute('data-file-path') === path)!;
      const control = Array.from(
        section.querySelectorAll<HTMLElement>('[data-comment-gutter]')
      ).find(button => {
        const box = button.getBoundingClientRect();
        return box.top >= top && box.top < bottom;
      });
      control?.focus();
      return control?.getAttribute('aria-label') ?? null;
    },
    { path: header.path, top: header.top, bottom: header.bottom }
  );
  expect(focused).not.toBeNull();
  await settleScroll(page);
});

Then('the focused control should be below the stuck file header', async () => {
  const page = getPage();
  const header = await stuckHeader(page);
  const top = await page.evaluate(() => document.activeElement!.getBoundingClientRect().top);
  expect(top).toBeGreaterThanOrEqual(header.bottom - 0.5);
});
