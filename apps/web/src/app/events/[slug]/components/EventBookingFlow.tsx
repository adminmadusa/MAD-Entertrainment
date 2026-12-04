'use client';

import { useRef, useState } from 'react';

import { CheckoutContent } from '@/components/booking/CheckoutContent';
import { TicketSelectionContent } from '@/components/booking/TicketSelectionContent';
import { useBookingPromoCode } from '@/components/booking/use-booking-promo-code';
import { formatMoney } from '@mad/shared';
import type { Event as EventData } from '@mad/types';
import { Button, Modal } from '@mad/ui';

import { EventBookingSummary } from './EventBookingSummary';

type EventBookingFlowProps = {
  event: EventData;
  showDateTime: string;
  ticketsLeft: number;
  isBookingOpen: boolean;
  onBookingOpenChange: (open: boolean) => void;
};

export function EventBookingFlow({ event, showDateTime, ticketsLeft, isBookingOpen, onBookingOpenChange }: EventBookingFlowProps) {
  const currency = event.currency || 'USD';
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const { subtotal, selectedCount } = event.ticketTiers.reduce((summary, tier) => {
    const quantity = quantities[tier.tier] ?? 0;
    summary.selectedCount += quantity;
    summary.subtotal += quantity * Math.max(0, tier.price - (tier.discount ?? 0));
    return summary;
  }, { subtotal: 0, selectedCount: 0 });
  const [checkoutStatus, setCheckoutStatus] = useState({ isInitializing: true, isPending: false });
  const { isInitializing, isPending } = checkoutStatus;
  const checkoutLabel = isInitializing ? 'Connecting...' : 'Check out';
  const closeCheckoutRequestRef = useRef<(() => void) | null>(null);
  const checkoutTriggerRef = useRef<(() => void) | null>(null);

  const promoCode = useBookingPromoCode();
  const [checkoutBookingId, setCheckoutBookingId] = useState<string | null>(null);
  const [isConfirmed, setIsConfirmed] = useState(false);

  function closeCheckout() {
    setCheckoutBookingId(null);
    setIsConfirmed(false);
  }

  const modalFooterBadge = selectedCount > 0 ? (
    <div className="flex flex-col">
      <span className="text-xs text-text-muted font-medium">
        {selectedCount} {selectedCount === 1 ? 'ticket' : 'tickets'} selected
      </span>
      <span className="text-base font-bold text-accent-purple-light">{formatMoney(subtotal, currency)}</span>
    </div>
  ) : (
    <span className="text-xs text-text-muted">Select tickets to continue</span>
  );

  return (
    <>
      <Modal
        isOpen={isBookingOpen}
        onClose={() => onBookingOpenChange(false)}
        size="lg"
        showCloseButton
        enableSwipeToClose
        presentation="bottom-sheet"
        closeOnBackdropClick={true}
        ariaLabelledBy="booking-modal-title"
        className="max-h-[85dvh] md:h-[650px] max-w-4xl bg-background md:rounded-2xl border border-white/10 overflow-hidden relative flex flex-col md:flex-row shadow-2xl z-10 focus:outline-none p-0"
      >
        <div className="w-full min-h-0 md:w-3/5 p-3.5 sm:p-5 flex flex-col max-h-[85dvh] md:h-full border-r border-white/5 bg-background overflow-hidden">
          <div className="pb-2.5 border-b border-white/10 shrink-0 pr-10">
            <h3 id="booking-modal-title" className="text-sm sm:text-base font-bold text-white leading-snug truncate">
              {event.title}
            </h3>
            <p className="text-[11px] text-text-muted mt-0.5 truncate">
              {showDateTime} · {event.venue}{ticketsLeft > 0 && ticketsLeft <= 20 ? ` · Only ${ticketsLeft} left` : ''}
            </p>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 pt-3 pb-2 space-y-3">
            <TicketSelectionContent
              event={event}
              isModal={true}
              onClose={() => onBookingOpenChange(false)}
              selection={{ quantities, onChange: setQuantities }}
              checkoutTriggerRef={checkoutTriggerRef}
              onCheckoutStatusChange={setCheckoutStatus}
              onBookingSuccess={setCheckoutBookingId}
              promoCode={promoCode}
              hidePromoCodeOnDesktop={true}
            />
          </div>

          <div className="border-t border-white/10 pt-2.5 pb-[env(safe-area-inset-bottom)] flex flex-wrap items-center gap-2 justify-between bg-background shrink-0 z-20">
            {modalFooterBadge}
            <Button
              type="button"
              onClick={() => checkoutTriggerRef.current?.()}
              disabled={isInitializing || isPending || selectedCount === 0}
              className="min-h-touch min-w-touch max-w-full break-words"
            >
              {isPending ? 'Processing...' : checkoutLabel}
            </Button>
          </div>
        </div>

        <EventBookingSummary
          event={event}
          currency={currency}
          quantities={quantities}
          selectedCount={selectedCount}
          subtotal={subtotal}
          promoCode={promoCode}
        />
      </Modal>

      <Modal
        isOpen={!!checkoutBookingId}
        onClose={() => closeCheckoutRequestRef.current?.()}
        size={isConfirmed ? "sm" : "lg"}
        enableSwipeToClose
        presentation="bottom-sheet"
        closeOnBackdropClick={true}
        ariaLabel="Checkout"
        className={
          isConfirmed
            ? "max-h-[90dvh] overflow-y-auto max-w-md bg-background md:rounded-2xl border border-white/10 shadow-2xl relative z-10 p-5 sm:p-6 focus:outline-none flex flex-col justify-between animate-in fade-in zoom-in-95 duration-300"
            : "mb-[var(--keyboard-height,0px)] h-[90dvh] max-h-[var(--visual-viewport-height,100dvh)] sm:max-h-[calc(var(--visual-viewport-height,100dvh)-theme(spacing.8))] md:h-[680px] max-w-4xl bg-background md:rounded-2xl border border-white/10 overflow-hidden shadow-2xl relative z-10 p-0 focus:outline-none flex flex-col"
        }
      >
        <CheckoutContent
          bookingId={checkoutBookingId}
          closeRequestRef={closeCheckoutRequestRef}
          isModal={true}
          onConfirmed={() => setIsConfirmed(true)}
          onBack={() => {
            closeCheckout();
            onBookingOpenChange(true);
          }}
          onClose={closeCheckout}
        />
      </Modal>
    </>
  );
}
