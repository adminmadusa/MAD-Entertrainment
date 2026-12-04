import { test as base } from '@playwright/test';
import { BookingStatus, TicketTier } from '@mad/shared';
import type { Booking } from '@mad/types';

const guest = {
  guestEmail: 'john.doe@example.com',
  guestPhone: '9876543210',
  firstName: 'John',
  lastName: 'Doe',
};

export const test = base.extend<{ confirmBooking: () => void }>({
  // The routes must be registered for each checkout test before it first opens the page.
  confirmBooking: [async ({ page }, use) => {
    let status = BookingStatus.PENDING;
    const expiresAt = new Date(Date.now() + 600_000).toISOString();
    const booking = {
      _id: 'booking-123',
      bookingId: 'MAD-2026-TEST',
      subtotal: 3000,
      convenienceFee: 100,
      gst: 540,
      taxLabel: 'GST',
      taxPercentage: 18,
      discount: 0,
      totalAmount: 3640,
      currency: 'INR',
      tickets: [{ tier: TicketTier.VIP, tierName: 'VIP Pass', quantity: 2, pricePerTicket: 1500, subtotal: 3000 }],
      totalTickets: 2,
      bookingVersion: 1,
      createdAt: new Date().toISOString(),
      expiresAt,
      logicalExpiresAt: expiresAt,
      eventId: {
        _id: 'event-123',
        title: 'Summer Solstice 2026',
        startDate: '2026-07-15T18:00:00Z',
        showTime: '18:00',
        bannerImage: { url: '/brand/logo-64.png' },
      },
    } satisfies Omit<Booking, 'eventId' | 'status'> & { eventId: object };

    await page.route('**/api/auth/me', (route) => route.fulfill({
      status: 401,
      json: { message: 'Unauthorized' },
    }));
    await page.route('**/api/bookings/booking-123', (route) => route.fulfill({
      json: {
        data: {
          booking: { ...booking, status, ...(status === BookingStatus.CONFIRMED ? guest : {}) },
          tickets: [],
          ticketsReady: status === BookingStatus.CONFIRMED,
        },
      },
    }));
    await page.route('**/api/bookings/booking-123/checkout-details', (route) => route.fulfill({
      json: { data: { booking: { ...booking, ...guest, status } } },
    }));
    await page.route('**/api/payments/create-intent', (route) => route.fulfill({
      json: {
        data: {
          gateway: 'razorpay',
          orderId: 'order_123',
          amount: 364000,
          currency: 'INR',
          bookingId: 'booking-123',
          isMock: true,
        },
      },
    }));

    await use(() => { status = BookingStatus.CONFIRMED; });
  }, { auto: true }],
});
