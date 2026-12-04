import { test, expect } from '@playwright/test';

test('tickets page smoke test', async ({ page }) => {
  await page.goto('/tickets');

  // Assert booking reference input is visible
  const bookingRefInput = page.locator('input#bookingRef');
  await expect(bookingRefInput).toBeVisible();

  // Assert lookup button is visible
  const lookupButton = page.locator('button[type="submit"]:has-text("Find Tickets")');
  await expect(lookupButton).toBeVisible();

  // Assert recovery mode switch is visible
  const supportLink = page.locator('button:has-text("Having issues? Contact Support")');
  await expect(supportLink).toBeVisible();
});

test('a partially cancelled booking still exposes its active entry pass', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem('mad_user_token', 'fixture-customer-token');
  });
  await page.route('**/api/auth/me', route => route.fulfill({
    json: { data: { id: 'customer-fixture', name: 'Customer Fixture', email: 'customer@example.test' } },
  }));
  await page.route('**/api/bookings/me', route => route.fulfill({
    json: {
      data: {
        bookings: [{
          _id: 'booking-fixture',
          bookingId: 'MAD-2099-PASS1',
          eventId: {
            title: 'Ticket cancellation fixture',
            status: 'published',
            startDate: '2099-05-01T18:00:00.000Z',
            endDate: '2099-05-01T22:00:00.000Z',
          },
          status: 'confirmed',
          totalTickets: 2,
          currency: 'USD',
          tickets: [{ tierName: 'General', quantity: 2 }],
          ticketAvailability: {
            activeCount: 1,
            cancelledTickets: [{ ticketId: 'CANCELLED-FIXTURE-PASS', tierName: 'General' }],
            refunds: [],
          },
        }],
        tickets: [{
          ticketId: 'ACTIVE-FIXTURE-PASS',
          bookingId: 'booking-fixture',
          tierName: 'General',
          status: 'active',
          assignmentStatus: 'unassigned',
        }],
        ticketsReadyMap: { 'booking-fixture': true },
      },
    },
  }));

  await page.goto('/dashboard?tab=tickets&ref=MAD-2099-PASS1');
  await expect(page.getByText('Ticket cancellation fixture')).toBeVisible();
  const changes = page.getByRole('region', { name: 'Ticket changes' });
  if (!(await changes.isVisible())) await page.getByRole('button', { name: 'View Pass' }).click();
  await expect(changes.getByText('1 active · 1 cancelled')).toBeVisible();
  await expect(changes.getByText(/CANCELLED-FIXTURE-PASS/)).toBeVisible();
  await expect(page.getByText('ID: ACTIVE-FIXTURE-PASS')).toBeVisible();
  await expect(page.getByText('ID: CANCELLED-FIXTURE-PASS')).toHaveCount(0);
  await expect(page.getByText('Generating your tickets...')).toHaveCount(0);
});
