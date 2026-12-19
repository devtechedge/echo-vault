import { test, expect } from '@playwright/test';

test('title screen renders', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'ECHO VAULT' })).toBeVisible();
  await expect(page.getByRole('button', { name: /OPERATIONS HUB/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /START OP-01/i })).toBeVisible();
});

test('operations hub opens and shows loadout tab', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /OPERATIONS HUB/i }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('button', { name: /LOADOUT/i })).toBeVisible();
});

test('combat scene boots via autostart', async ({ page }) => {
  await page.goto('/?op=op1&autostart=1');
  const canvas = page.locator('canvas').first();
  await expect(canvas).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('body')).not.toContainText('WebGL context lost');
});
