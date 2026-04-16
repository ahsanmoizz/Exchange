import { test, expect } from '@playwright/test';

test.describe('Trading Interface', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/trade');
  });

  test('should load trading interface', async ({ page }) => {
    // Check for main trading components
    await expect(page.getByText('Trading Interface')).toBeVisible();
    await expect(page.getByText('Order Book')).toBeVisible();
    await expect(page.getByText('Price Chart')).toBeVisible();
    await expect(page.getByText('Place Order')).toBeVisible();
    await expect(page.getByText('Open Orders')).toBeVisible();
    await expect(page.getByText('Trading Stats')).toBeVisible();
  });

  test('should select trading pair', async ({ page }) => {
    // Click on pair selector
    await page.getByText('BTC/USDT').click();

    // Should show pair selection modal/dropdown
    await expect(page.getByText('ETH/USDT')).toBeVisible();
    await expect(page.getByText('SOL/USDT')).toBeVisible();

    // Select different pair
    await page.getByText('ETH/USDT').click();

    // Should update interface for new pair
    await expect(page.getByText('ETH/USDT')).toBeVisible();
  });

  test('should place buy order', async ({ page }) => {
    // Fill buy order form
    await page.getByLabel('Amount').fill('0.1');
    await page.getByLabel('Price').fill('3000');

    // Click buy button
    await page.getByRole('button', { name: 'Buy BTC' }).click();

    // Should show success message
    await expect(page.getByText('Order placed successfully')).toBeVisible();
  });

  test('should place sell order', async ({ page }) => {
    // Switch to sell tab
    await page.getByRole('tab', { name: 'Sell' }).click();

    // Fill sell order form
    await page.getByLabel('Amount').fill('0.05');
    await page.getByLabel('Price').fill('3100');

    // Click sell button
    await page.getByRole('button', { name: 'Sell BTC' }).click();

    // Should show success message
    await expect(page.getByText('Order placed successfully')).toBeVisible();
  });

  test('should cancel order', async ({ page }) => {
    // Check for open orders
    const openOrders = page.getByText('Open Orders');
    await expect(openOrders).toBeVisible();

    // Find and click cancel button on first order
    const cancelButtons = page.getByRole('button', { name: 'Cancel' });
    await expect(cancelButtons.first()).toBeVisible();

    await cancelButtons.first().click();

    // Should show cancellation confirmation
    await expect(page.getByText('Order cancelled')).toBeVisible();
  });

  test('should display real-time updates', async ({ page }) => {
    // Check for WebSocket connection indicator
    const wsIndicator = page.getByText('Connected', { exact: false });
    await expect(wsIndicator).toBeVisible();

    // Check for price updates in order book
    const bidPrices = page.getByText(/50,\d{3}\.\d{2}/);
    await expect(bidPrices.first()).toBeVisible();

    const askPrices = page.getByText(/50,\d{3}\.\d{2}/);
    await expect(askPrices.first()).toBeVisible();
  });
});