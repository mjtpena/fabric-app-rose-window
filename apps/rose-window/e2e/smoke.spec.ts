import { expect, test } from '@playwright/test';

import { assertNoHorizontalScroll, openApp, watchConsole } from '@x10/shared/e2e';

test('smoke: loads rose window, switches lenses, focuses Today item, logs evidence with no console errors', async ({
  page,
}, info) => {
  const consoleWatch = watchConsole(page);
  const phone = info.project.name === 'phone';
  await openApp(page, '/');

  await expect(page.getByTestId('rose-window-svg')).toBeVisible();
  await expect(page.getByTestId('overall-readiness')).toBeVisible();

  // Switch lens to Freshness
  await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: /Freshness/ }).click();

  // Focus a Today item
  if (phone) {
    await page.getByRole('button', { name: /^Today/ }).click();
  }
  await page.getByRole('button', { name: /ACC-02 capped at 60%/ }).click();
  await expect(page.getByTestId('pane-detail')).toBeVisible();

  // Log evidence on Glazier's bench
  await openApp(page, '/bench');
  await page.getByLabel('Sample size').fill('25');
  await page.getByLabel('Exceptions', { exact: true }).fill('0');
  await page.getByLabel('Note (optional)').fill('E2E clean verification');
  await page.getByRole('button', { name: 'Log evidence' }).click();
  await expect(page.getByText('Evidence logged (append-only). Readiness updated.')).toBeVisible();

  await assertNoHorizontalScroll(page);
  consoleWatch.assertClean();
});

test('AC2: logging a clean retest >= failed sample lifts the 60% cap on ACC-02', async ({ page }) => {
  await openApp(page, '/');
  const paneBefore = await page.getByTestId('pane-ACC-02').getAttribute('data-brightness');
  expect(Number(paneBefore)).toBeLessThanOrEqual(60);

  await openApp(page, '/bench');
  const acc02Option = await page.locator('#ev-control option', { hasText: 'ACC-02' }).getAttribute('value');
  await page.locator('#ev-control').selectOption(acc02Option!);
  await page.getByLabel('Sample size').fill('25');
  await page.getByLabel('Exceptions', { exact: true }).fill('0');
  await page.getByRole('button', { name: 'Log evidence' }).click();
  await expect(page.getByText('Evidence logged (append-only). Readiness updated.')).toBeVisible();

  await openApp(page, '/');
  const paneAfter = await page.getByTestId('pane-ACC-02').getAttribute('data-brightness');
  expect(Number(paneAfter)).toBeGreaterThan(60);
});

test('AC3: scrubbing time slider to fieldwork dims overall readiness', async ({ page }) => {
  await openApp(page, '/');
  const before = Number((await page.getByTestId('overall-readiness').textContent())?.replace('%', ''));
  const slider = page.getByTestId('fieldwork-slider');
  const max = await slider.getAttribute('max');
  await slider.fill(max ?? '24');
  const after = Number((await page.getByTestId('overall-readiness').textContent())?.replace('%', ''));
  expect(after).toBeLessThan(before);
});

test('AC5: pane brightness in the rose window and list view readiness agree for every control', async ({
  page,
}) => {
  await openApp(page, '/?nowebgl=1');
  const paneBrightness: Record<string, string> = {};
  const panes = page.locator('[data-testid^="pane-"]');
  const count = await panes.count();
  expect(count).toBe(36);

  for (let i = 0; i < count; i++) {
    const el = panes.nth(i);
    const tid = (await el.getAttribute('data-testid'))!;
    const code = tid.replace('pane-', '');
    paneBrightness[code] = (await el.getAttribute('data-brightness'))!;
  }

  await page.getByRole('radio', { name: 'List' }).click();
  for (const [code, expected] of Object.entries(paneBrightness)) {
    const cell = page.getByTestId(`list-row-${code}`).locator('[data-readiness]');
    await expect(cell).toHaveAttribute('data-readiness', expected);
  }
});
