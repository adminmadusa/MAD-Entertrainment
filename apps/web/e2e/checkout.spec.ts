import { expect, type Page } from '@playwright/test';
import { EventStatus, formatMoney, TicketTier } from '@mad/shared';

import { test } from './fixtures/checkout';

async function mockKeyboardViewport(page: Page) {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.addInitScript(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    window.addEventListener('checkout-test-keyboard', (event) => {
      const open = (event as CustomEvent<boolean>).detail;
      Object.defineProperty(viewport, 'height', {
        configurable: true,
        value: window.innerHeight - (open ? 300 : 0),
      });
      viewport.dispatchEvent(new Event('resize'));
    });
  });
}

async function expectReachableBillingAction(page: Page) {
  const firstName = page.getByRole('textbox', { name: 'First name' });
  const placeOrder = page.getByRole('button', { name: 'Place Order', exact: true });
  await expect(placeOrder).toHaveCount(1);
  await firstName.focus();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('checkout-test-keyboard', { detail: true })));
  await expect(page.locator('html')).toHaveCSS('--keyboard-height', '300px');
  await expect(firstName).toBeFocused();
  await expect(placeOrder).toHaveCount(1);
  await placeOrder.scrollIntoViewIfNeeded();
  await expect(placeOrder).toBeInViewport();
  expect(await placeOrder.evaluate((button: HTMLButtonElement) =>
    button.form?.contains(document.querySelector('#checkout-first-name')))).toBe(true);

  await page.evaluate(() => window.dispatchEvent(new CustomEvent('checkout-test-keyboard', { detail: false })));
  await expect(page.locator('html')).toHaveCSS('--keyboard-height', '0px');
  await expect(placeOrder).toHaveCount(1);
}

test.describe('Checkout Flow Smoke Tests', () => {
  test('mobile billing keeps one reachable submit action as the visual viewport shrinks', async ({ page }) => {
    await mockKeyboardViewport(page);
    await page.goto('/checkout/booking-123');
    await expectReachableBillingAction(page);
  });

  test('the event checkout sheet keeps its submit action reachable with the keyboard open', async ({ page }) => {
    await mockKeyboardViewport(page);
    await page.route('**/api/events/summer-solstice', (route) => route.fulfill({
      json: {
        data: {
          _id: 'event-123',
          slug: 'summer-solstice',
          title: 'Summer Solstice',
          description: 'Live music',
          status: EventStatus.PUBLISHED,
          startDate: new Date(Date.now() + 86400000).toISOString(),
          venue: 'Sun City Arena',
          currency: 'INR',
          totalCapacity: 10,
          ticketTiers: [{ tier: TicketTier.VIP, name: 'VIP Pass', price: 1500, totalCapacity: 10 }],
        },
      },
    }));
    await page.route('**/api/bookings/session', (route) => route.fulfill({
      json: { data: { sessionId: 'test-session', token: 'test-session-token' } },
    }));
    await page.route('**/api/bookings', (route) => route.fulfill({
      json: { data: { bookingId: 'booking-123' } },
    }));

    await page.goto('/events/summer-solstice');
    await page.getByRole('button', { name: 'Reject Non-Essential' }).click();
    await page.getByRole('button', { name: 'Book Now', exact: true }).click();
    await page.getByRole('button', { name: 'Increase VIP Pass tickets' }).click();
    await page.getByRole('button', { name: 'Check out', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Checkout' })).toBeVisible();
    await expectReachableBillingAction(page);
  });

  test('Checkout page load, form rendering, and order summary validation', async ({ page }) => {
    // 1. Checkout Page Load
    await page.goto('/checkout/booking-123');

    await expect(page.locator('h1#checkout-modal-title:has-text("Checkout")')).toBeVisible();
    await expect(page.locator('h2:has-text("Summer Solstice 2026")')).toBeVisible();

    // 2. Guest Information Form fields rendering
    const firstNameInput = page.locator('#checkout-first-name');
    const lastNameInput = page.locator('#checkout-last-name');
    const emailInput = page.locator('#checkout-email');
    const emailConfirmInput = page.locator('#checkout-email-confirm');
    const phoneInput = page.locator('#checkout-phone');

    await expect(firstNameInput).toBeVisible();
    await expect(lastNameInput).toBeVisible();
    await expect(emailInput).toBeVisible();
    await expect(emailConfirmInput).toBeVisible();
    await expect(phoneInput).toBeVisible();

    // Required field validation check
    const submitBtn = page.locator('button[type="submit"]').first();
    await submitBtn.click();

    await expect(page.locator('text=First name is required')).toBeVisible();
    await expect(page.locator('text=Last name is required')).toBeVisible();
    await expect(page.getByText('Invalid email address format', { exact: true })).toBeVisible();

    // 3. Order Summary verification
    await expect(page.locator('text=Subtotal')).toBeVisible();
    await expect(page.getByText(formatMoney(3000, 'INR'), { exact: true }).first()).toBeVisible();
    await expect(page.locator('text=Convenience Fee')).toBeVisible();
    await expect(page.locator('text=₹100').first()).toBeVisible();
    await expect(page.locator('text=GST (18%)')).toBeVisible();
    await expect(page.locator('text=₹540').first()).toBeVisible();
    await expect(page.getByText(formatMoney(3640, 'INR'), { exact: true }).first()).toBeVisible();

    // 4. Terms & Controls verification
    await expect(submitBtn).toBeVisible();
    await expect(page.getByRole('link', { name: 'Terms of Service', exact: true }).first()).toBeVisible();
  });

  test('Successful checkout payment shows the booking confirmation', async ({ page, confirmBooking }) => {
    // Mock successful payment verification
    await page.route('**/api/payments/verify', async (route) => {
      confirmBooking();
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            _id: 'booking-123',
            bookingId: 'MAD-2026-TEST',
            status: 'confirmed',
          },
        }),
      });
    });

    await page.goto('/checkout/booking-123');

    // Fill form details
    await page.locator('#checkout-first-name').fill('John');
    await page.locator('#checkout-last-name').fill('Doe');
    await page.locator('#checkout-email').fill('john.doe@example.com');
    await page.locator('#checkout-email-confirm').fill('john.doe@example.com');
    await page.locator('#checkout-phone').fill('9876543210');

    // 5. Payment Initialization
    const submitBtn = page.locator('button[type="submit"]').first();
    await submitBtn.click();

    // 6. Booking Confirmation screen
    await expect(page.locator('h2:has-text("Booking Confirmed!")')).toBeVisible();
    await expect(page.locator('text=MAD-2026-TEST').first()).toBeVisible();
    await expect(page.locator('text=john.doe@example.com').first()).toBeVisible();

  });

  test('Failed checkout payment handling', async ({ page }) => {
    // Mock failed payment verification
    await page.route('**/api/payments/verify', async (route) => {
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({
          message: 'Payment verification failed: Invalid Signature',
        }),
      });
    });

    await page.goto('/checkout/booking-123');

    // Fill form details
    await page.locator('#checkout-first-name').fill('John');
    await page.locator('#checkout-last-name').fill('Doe');
    await page.locator('#checkout-email').fill('john.doe@example.com');
    await page.locator('#checkout-email-confirm').fill('john.doe@example.com');
    await page.locator('#checkout-phone').fill('9876543210');

    // Submit form
    const submitBtn = page.locator('button[type="submit"]').first();
    await submitBtn.click();

    // 8. Failure Handling: verify error banner and that user remains on checkout page
    await expect(page.locator('text=Payment verification failed: Invalid Signature')).toBeVisible();
    await expect(page.locator('h1#checkout-modal-title:has-text("Checkout")')).toBeVisible();
    await expect(page.locator('h2:has-text("Booking Confirmed!")')).not.toBeVisible();
  });
});
