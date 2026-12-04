import { expect, test, type Page } from '@playwright/test';

const profile = {
  userId: '66c123456789012345678900',
  email: 'customer@example.com',
  name: 'Alex Rivera',
  firstName: 'Alex',
  lastName: 'Rivera',
  mobileNumber: '+15551234567',
  phone: '+15551234567',
  isEmailVerified: true,
  isGuest: false,
};
const bookingId = 'MAD-2026-ABCDE';
const bookingDocumentId = '66c123456789012345678901';
const accessToken = `fixture.${Buffer.from(JSON.stringify({ exp: 2_000_000_000 })).toString('base64url')}.fixture`;

test.beforeEach(async ({ page }) => {
  let currentProfile = profile;
  const startDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  await page.route('https://accounts.google.com/**', (route) => route.abort());
  await page.route('**/api/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    const reply = (data: unknown) => route.fulfill({ json: { success: true, data } });

    switch (pathname) {
      case '/api/auth/magic-link':
        return route.fulfill({ json: { success: true, message: 'Code sent' } });
      case '/api/auth/verify':
      case '/api/auth/google':
        return reply({ token: accessToken, user: currentProfile, onboardingRequired: false });
      case '/api/auth/me':
        return reply({ ...currentProfile, onboardingRequired: false });
      case '/api/auth/profile': {
        const { firstName } = route.request().postDataJSON();
        currentProfile = { ...currentProfile, firstName, name: `${firstName} Rivera` };
        return reply(currentProfile);
      }
      case '/api/bookings/me':
        return reply({
          bookings: [{
            _id: bookingDocumentId,
            bookingId,
            status: 'confirmed',
            currency: 'USD',
            totalTickets: 1,
            totalAmount: 48,
            createdAt: startDate,
            eventId: { _id: '66c123456789012345678902', title: 'Friday Live', startDate, status: 'published' },
          }],
          tickets: [{ _id: '66c123456789012345678903', ticketId: 'TEST-001', bookingId: bookingDocumentId, tierName: 'General Admission' }],
          ticketsReadyMap: { [bookingDocumentId]: true },
        });
      case '/api/events':
        return reply({ events: [] });
      default:
        return reply([]);
    }
  });
});

async function signInWithCode(page: Page) {
  const signIn = page.getByRole('dialog', { name: 'Sign in' });
  await signIn.getByLabel(/email address/i).fill(profile.email);
  await signIn.getByRole('button', { name: 'Continue with Email' }).click();
  const code = signIn.getByLabel('6-Digit Passcode');
  await code.fill('123456');
  await code.press('Enter');
}

test('signs in from a profile link and keeps verification after profile changes', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto('/dashboard?tab=account', { waitUntil: 'domcontentloaded' });
  await signInWithCode(page);

  await expect(page).toHaveURL(/\/dashboard\?tab=account$/);
  await expect(page.getByText('Email verified', { exact: true })).toBeVisible();

  const edit = page.getByRole('button', { name: 'Edit profile' });
  await edit.click();
  await expect(page.getByLabel('First Name')).toBeFocused();
  await page.getByLabel('First Name').fill('Alexandria');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByRole('heading', { name: 'Alexandria Rivera' })).toBeVisible();
  await expect(page.getByText('Email verified', { exact: true })).toBeVisible();
  await expect(edit).toBeFocused();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Alexandria Rivera' })).toBeVisible();
});

test('returns to the same booking after signing in from a ticket link', async ({ page }) => {
  await page.goto(`/dashboard?ref=${bookingId}`, { waitUntil: 'domcontentloaded' });
  await signInWithCode(page);

  await expect(page).toHaveURL(new RegExp(`/dashboard\\?ref=${bookingId}$`));
  await expect(page.getByRole('region', { name: 'Friday Live' })).toBeVisible();
});

for (const width of [320, 1440]) {
  test(`restores a booking link and exposes its actions at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(({ token, user }) => {
      localStorage.setItem('mad_user_token', token);
      localStorage.setItem('mad_user_data', JSON.stringify(user));
    }, { token: accessToken, user: profile });
    await page.goto(`/dashboard?ref=${bookingId}`, { waitUntil: 'domcontentloaded' });

    const ticket = page.getByRole('region', { name: 'Friday Live' });
    await expect(ticket).toBeVisible();
    await expect(ticket.getByRole('button', { name: 'Share link' })).toBeVisible();
    await expect(page.getByRole('button', { name: /download.*pdf/i })).toBeVisible();
    const activeTab = page.getByRole('tab', { name: 'My Tickets' });
    await activeTab.focus();
    await activeTab.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Profile' })).toBeFocused();
    await expect(page.getByRole('tab', { name: 'Profile' })).toHaveAttribute('aria-selected', 'true');
    const pageFitsViewport = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    expect(pageFitsViewport).toBe(true);
  });
}

for (const width of [375, 1440]) {
  test(`signs in with Google at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route('https://accounts.google.com/gsi/client', (route) => route.fulfill({
      contentType: 'application/javascript',
      body: `
        let onCredential;
        window.google = { accounts: { id: {
          initialize: ({ callback }) => { onCredential = callback; },
          renderButton: (host, { width }) => {
            const button = document.createElement('button');
            button.textContent = 'Sign in with Google';
            button.style.width = width + 'px';
            button.style.minHeight = '44px';
            button.onclick = () => onCredential({ credential: 'fixture-google-credential' });
            host.replaceChildren(button);
          }
        }}};
      `,
    }));
    await page.goto('/dashboard?tab=account', { waitUntil: 'domcontentloaded' });

    const googleButton = page.getByRole('button', { name: 'Sign in with Google' });
    await expect(googleButton).toBeVisible();
    const [request] = await Promise.all([
      page.waitForRequest((request) => new URL(request.url()).pathname === '/api/auth/google'),
      googleButton.press('Enter'),
    ]);

    expect(request.postDataJSON()).toEqual({ idToken: 'fixture-google-credential' });
    await expect(page.getByText('Email verified', { exact: true })).toBeVisible();
  });
}
