import { Router } from 'express';

import { BOOKING_DOWNLOAD_ROUTES } from '@mad/shared';

import {
    createBooking,
    getBooking,
    getMyBookings,
    getSessionToken,
    saveCheckoutDetails,
    downloadBookingPDF,
    resendBookingTickets,
    recoverBooking,
    verifyRecoveredBookingOTP,
    generateDownloadToken,
} from '../../controllers/public/booking.controller';
import {
    optionalAuth,
} from '../../middleware/auth.middleware';
import { resendLimiter, generalLimiter, bookingLimiter, recoveryLimiter } from '../../middleware/rate.middleware';
import { validateBody, validateParams } from '../../middleware/validation.middleware';
import { recoverBookingSchema, verifyRecoveredBookingOTPSchema } from '../../validations/booking-recovery.validation';
import { reserveTicketsSchema, checkoutDetailsSchema, bookingReferenceParamSchema } from '../../validations/payment.validation';

const router: Router = Router();

// ─────────────────────────────────────────────
// Guest Session Token
// ─────────────────────────────────────────────

router.get('/session', generalLimiter as any, getSessionToken);

// ─────────────────────────────────────────────
// Create Booking
// Supports:
// - guest session JWT
// - authenticated users
// ─────────────────────────────────────────────

router.post(
    '/',
    optionalAuth,
    bookingLimiter,
    validateBody(reserveTicketsSchema),
    createBooking
);

router.put(
    '/:bookingId/checkout-details',
    optionalAuth,
    validateParams(bookingReferenceParamSchema),
    validateBody(checkoutDetailsSchema),
    saveCheckoutDetails
);

// ─────────────────────────────────────────────
// User & Guest Session Bookings
// Supports:
// - User JWT
// - Guest session JWT
// ─────────────────────────────────────────────

router.get(
    '/me',
    optionalAuth,
    getMyBookings
);

// ─────────────────────────────────────────────
// Single Booking Access
// Supports:
// - owner user JWT
// - guest session JWT
// ─────────────────────────────────────────────

router.get(
    '/:bookingId',
    optionalAuth,
    validateParams(bookingReferenceParamSchema),
    getBooking
);

router.post(
    BOOKING_DOWNLOAD_ROUTES.token.path,
    optionalAuth,
    validateParams(bookingReferenceParamSchema),
    generateDownloadToken
);

router.get(
    BOOKING_DOWNLOAD_ROUTES.pdf.path,
    optionalAuth,
    validateParams(bookingReferenceParamSchema),
    downloadBookingPDF
);

router.post(
    '/:bookingId/resend',
    optionalAuth,
    resendLimiter,
    validateParams(bookingReferenceParamSchema),
    resendBookingTickets
);

// ─────────────────────────────────────────────
// Transaction Recovery Backend API
// ─────────────────────────────────────────────

router.post(
    '/recover',
    recoveryLimiter as any,
    validateBody(recoverBookingSchema),
    recoverBooking
);

router.post(
    '/recover/verify',
    recoveryLimiter as any,
    validateBody(verifyRecoveredBookingOTPSchema),
    verifyRecoveredBookingOTP
);


export default router;
