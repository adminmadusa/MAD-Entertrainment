'use client';

import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { extractApiError } from '@/lib/api/client';
import { ensureGuestBookingSession, publicCreateBooking } from '@/lib/api/public.service';
import { useAuth } from '@/providers/AuthProvider';
import type { ReserveTicketsInput } from '@mad/validations';

const SESSION_ERROR = 'Secure session initialization failed. Please refresh and try again.';

export function useTicketReservation(
  onSuccess: (bookingId: string) => void,
  onCouponError: () => void,
) {
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const isReadyGuest = !isAuthLoading && !isAuthenticated;
  const [session, setSession] = useState<{ token: string } | { error: string }>();
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const submitting = useRef(false);

  useEffect(() => {
    if (!isReadyGuest) {
      setSession(undefined);
      return;
    }
    let active = true;
    ensureGuestBookingSession().then(
      ({ token }) => {
        if (active) setSession({ token });
      },
      (err: unknown) => {
        if (!active) return;
        const { statusCode, message } = extractApiError(err);
        setSession({
          error: statusCode === 429
            ? 'Too many requests. Please wait a moment before trying again.'
            : message || SESSION_ERROR,
        });
      },
    );
    return () => { active = false; };
  }, [attempt, isReadyGuest]);

  const sessionToken = isReadyGuest && session && 'token' in session ? session.token : undefined;
  const sessionError = isReadyGuest && session && 'error' in session ? session.error : undefined;
  const isInitializing = isAuthLoading || (isReadyGuest && !session);
  const { mutate, isPending } = useMutation({
    mutationFn: (payload: ReserveTicketsInput) => publicCreateBooking(payload, sessionToken),
    onError: (err) => {
      submitting.current = false;
      const message = extractApiError(err).message;
      setError(message);
      if (/coupon|promo/i.test(message)) onCouponError();
    },

  });

  function retryGuestSession() {
    setSession(undefined);
    setError('');
    setAttempt((value) => value + 1);
  }

  function submit(payload: ReserveTicketsInput) {
    if (isInitializing || submitting.current) return;
    setError('');
    if (!payload.eventId) return;
    if (payload.tickets.length === 0) {
      setError('Please select at least 1 ticket.');
      return;
    }
    if (!isAuthenticated && !sessionToken) return;

    submitting.current = true;
    mutate(payload, { onSuccess: (booking) => onSuccess(booking.bookingId) });
  }

  return { submit, error: error || sessionError, sessionError, setError, retryGuestSession, isInitializing, isPending };
}
