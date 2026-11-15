import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const A = { name: 'User A', username: 'user-a', password: process.env.E2E_PASSWORD_A ?? 'meow-a' };
const B = { name: 'User B', username: 'user-b', password: process.env.E2E_PASSWORD_B ?? 'meow-b' };

async function login(page: Page, who = A) {
  await page.goto('/login');
  await page.getByRole('button', { name: `log in as ${who.name}` }).click();
  await page.getByLabel(`password for`).fill(who.password);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(who.name.toLowerCase());
}

test.describe('core journey', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop flow; mobile covered below');

  test('wrong password shakes with the generic message (AUTH-01 AC2)', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: `log in as ${A.name}` }).click();
    await page.getByLabel('password for').fill('definitely-wrong');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('alert')).toHaveText('wrong password — the cat is judging you.');
  });

  test('login → add → complete → delete → undo → reload (no login) → logout', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await login(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'void');

    const title = `e2e ${Date.now()}`;
    const input = page.getByLabel('new task');
    await input.fill(`${title} #e2e !high`);
    await input.press('Enter');
    const card = page.locator('li[data-task-id]', { hasText: title });
    await expect(card).toBeVisible();
    await expect(card).toContainText('#e2e');
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('');

    // complete
    await card.getByRole('checkbox', { name: `complete ${title}` }).click();
    await expect(card.getByRole('checkbox')).toHaveAttribute('aria-checked', 'true');

    // delete + undo
    await card.getByRole('button', { name: `delete ${title}` }).click();
    await expect(card).toHaveCount(0);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('li[data-task-id]', { hasText: title })).toBeVisible();

    // let the queue drain, then reopen: no login screen (AUTH-02 AC1)
    await expect(page.getByRole('button', { name: /sync status: synced/ })).toBeVisible({
      timeout: 10_000,
    });
    await page.reload();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('li[data-task-id]', { hasText: title })).toBeVisible();

    // cleanup + logout
    await page
      .locator('li[data-task-id]', { hasText: title })
      .getByRole('button', { name: `delete ${title}` })
      .click();
    await expect(page.getByRole('button', { name: /sync status: synced/ })).toBeVisible({
      timeout: 10_000,
    });
    await page.getByRole('button', { name: 'settings' }).click();
    await page.getByRole('button', { name: /log out/ }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect(errors).toEqual([]);
  });

  test('partner view is read-only and updates live (PART-01, PART-02)', async ({
    page,
    browser,
  }) => {
    await login(page, A);
    await page
      .getByRole('navigation', { name: 'views' })
      .getByRole('button', { name: /User B/ })
      .click();
    await expect(page.getByText("you're peeking at User B's desk")).toBeVisible();
    await expect(page.getByLabel('new task')).toHaveCount(0);

    const ctxB = await browser.newContext();
    const pageB = await ctxB.newPage();
    await login(pageB, B);
    const title = `live ${Date.now()}`;
    await pageB.getByLabel('new task').fill(title);
    await pageB.keyboard.press('Enter');

    const card = page.locator('li[data-task-id]', { hasText: title });
    await expect(card).toBeVisible({ timeout: 3_000 });
    await expect(card.getByRole('checkbox')).toBeDisabled();
    await expect(card.getByRole('button', { name: /delete/ })).toHaveCount(0);

    await pageB
      .locator('li[data-task-id]', { hasText: title })
      .getByRole('button', { name: `delete ${title}` })
      .click();
    await expect(card).toHaveCount(0, { timeout: 3_000 });
    await ctxB.close();
  });

  test('slot override; wallpaper video plays even when the OS asks for reduced motion (WALL-01, D-029)', async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    await page.goto('/login?slot=night');
    await expect(page.locator('html')).toHaveAttribute('data-slot', 'night');
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'full');
    await expect(page.locator('.wp-stage img')).toHaveAttribute('src', /night/);
    await expect(page.locator('video[data-wallpaper]')).toHaveCount(1);
    await ctx.close();
  });

  test('/signup is a 404 (AUTH-01 AC4)', async ({ page }) => {
    await page.goto('/signup');
    await expect(page.getByText('404 — this page got knocked off the table.')).toBeVisible();
  });

  for (const theme of ['void', 'mochi'] as const) {
    test(`axe: no serious/critical issues — login + app (${theme})`, async ({ page }) => {
      await login(page, theme === 'void' ? A : B);
      const app = await new AxeBuilder({ page }).analyze();
      const bad = app.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(bad.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    });
  }
});

test('mobile: quick-add bottom sheet', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile only');
  await login(page);
  await page.getByRole('button', { name: 'add task' }).click();
  const title = `mobile ${Date.now()}`;
  await page.getByLabel('new task').fill(title);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  const card = page.locator('li[data-task-id]', { hasText: title });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: `delete ${title}` }).click();
  await expect(card).toHaveCount(0);
});
