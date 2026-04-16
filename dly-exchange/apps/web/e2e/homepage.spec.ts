import { test, expect } from '@playwright/test';

test.describe('Homepage', () => {
  test('should load homepage successfully', async ({ page }) => {
    await page.goto('/');

    // Check for main elements
    await expect(page.getByRole('heading', { name: 'Trade Smarter, Earn Daily' })).toBeVisible();
    await expect(page.getByText('The next-generation cryptocurrency exchange')).toBeVisible();

    // Check for CTA buttons
    await expect(page.getByRole('button', { name: 'Start Trading' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Learn More' })).toBeVisible();

    // Check for price ticker
    await expect(page.getByText('BTC/USDT')).toBeVisible();
    await expect(page.getByText('ETH/USDT')).toBeVisible();

    // Check for stats grid
    await expect(page.getByText('24h Volume')).toBeVisible();
    await expect(page.getByText('Active Users')).toBeVisible();
    await expect(page.getByText('Total Pairs')).toBeVisible();
    await expect(page.getByText('Avg. Fee')).toBeVisible();

    // Check for feature highlights
    await expect(page.getByText('Secure & Compliant')).toBeVisible();
    await expect(page.getByText('High Liquidity')).toBeVisible();
    await expect(page.getByText('Advanced Trading')).toBeVisible();
    await expect(page.getByText('Staking Rewards')).toBeVisible();
  });

  test('should navigate to trade page', async ({ page }) => {
    await page.goto('/');

    // Click Start Trading button
    await page.getByRole('button', { name: 'Start Trading' }).click();

    // Should navigate to trade page
    await expect(page).toHaveURL(/.*trade/);
    await expect(page.getByText('Trading Interface')).toBeVisible();
  });

  test('should have responsive design', async ({ page }) => {
    await page.goto('/');

    // Test mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });

    // Check that mobile menu is accessible
    const menuButton = page.getByRole('button', { name: /menu/i });
    await expect(menuButton).toBeVisible();

    // Test desktop viewport
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(menuButton).not.toBeVisible();
  });
});