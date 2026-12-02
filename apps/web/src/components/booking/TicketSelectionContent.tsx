'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import type { Event as EventData } from '@mad/types';
import { Button, Alert } from '@mad/ui';

import { PromoCodeForm } from './PromoCodeForm';
import { TicketTierList } from './TicketTierList';
import { useBookingPromoCode } from './use-booking-promo-code';
import { useTicketReservation } from './use-ticket-reservation';

interface TicketSelectionContentProps {
  event: EventData;
  onClose?: () => void;
  isModal?: boolean;
  onQuantitiesChange?: (quantities: Record<string, number>, subtotal: number, selectedCount: number) => void;
  checkoutTriggerRef?: React.MutableRefObject<(() => void) | null>;
  onCheckoutStatusChange?: (status: { isInitializing: boolean; isPending: boolean }) => void;
  onBookingSuccess?: (bookingId: string) => void;
  promoCode?: ReturnType<typeof useBookingPromoCode>;
  hidePromoCodeOnDesktop?: boolean;
}

export function TicketSelectionContent({
  event,
  onClose,
  isModal = false,
  onQuantitiesChange,
  checkoutTriggerRef,
  onCheckoutStatusChange,
  onBookingSuccess,
  promoCode,
  hidePromoCodeOnDesktop = false,
}: TicketSelectionContentProps) {
  const router = useRouter();
  const currency = event.currency || 'USD';
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const internalPromoCode = useBookingPromoCode();
  const promo = promoCode ?? internalPromoCode;
  const { couponApplied, couponCode } = promo;

  const { submit, error, sessionError, setError, retryGuestSession, isInitializing, isPending } =
    useTicketReservation(
      (bookingId) => {
        onClose?.();
        if (onBookingSuccess) onBookingSuccess(bookingId);
        else router.push(`/checkout/${bookingId}`);
      },
      promoCode ? promo.onRemoveCoupon : promo.onCouponError,
    );

  useEffect(() => {
    onCheckoutStatusChange?.({ isInitializing, isPending });
  }, [isInitializing, isPending, onCheckoutStatusChange]);

  function handleQtyChange(tier: string, change: number) {
    const prevQty = quantities[tier] || 0;
    const newQty = Math.max(0, Math.min(10, prevQty + change));
    if (newQty === prevQty) return;

    const next = { ...quantities, [tier]: newQty };
    setQuantities(next);

    if (onQuantitiesChange) {
      let totalCount = 0;
      let sub = 0;
      event.ticketTiers.forEach((t) => {
        const qty = next[t.tier] || 0;
        if (qty > 0) {
          totalCount += qty;
          sub += Math.max(0, t.price - (t.discount || 0)) * qty;
        }
      });
      onQuantitiesChange(next, sub, totalCount);
    }
  }

  useEffect(() => {
    if (!checkoutTriggerRef) return;
    checkoutTriggerRef.current = () => submit({
      eventId: event._id,
      tickets: Object.entries(quantities).filter(([, quantity]) => quantity > 0)
        .map(([tier, quantity]) => ({ tier, quantity })),
      couponCode: couponApplied ? couponCode.trim() : undefined,
    });
    return () => { checkoutTriggerRef.current = null; };
  }, [checkoutTriggerRef, couponApplied, couponCode, event._id, quantities, submit]);

  return (
    <div className={`space-y-3.5 text-white ${isModal ? '' : 'container-mad max-w-2xl px-4 pb-32 pt-6'}`}>
      {error && (
        <Alert variant="danger" className="text-xs">
          <div>{error}</div>
          {sessionError && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={retryGuestSession}
              className="mt-2 text-xs"
            >
              Try Again
            </Button>
          )}
        </Alert>
      )}

      <TicketTierList
        ticketTiers={event.ticketTiers}
        currency={currency}
        quantities={quantities}
        onQtyChange={handleQtyChange}
      />

      <div className={hidePromoCodeOnDesktop ? 'block md:hidden' : 'block'}>
        <PromoCodeForm
          {...promo}
          onApplyCoupon={(event) => {
            promo.onApplyCoupon(event);
            if (!promoCode && couponCode.trim()) setError('');
          }}
        />
      </div>
    </div>
  );
}
