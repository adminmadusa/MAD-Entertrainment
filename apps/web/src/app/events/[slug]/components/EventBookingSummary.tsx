import { PromoCodeForm } from '@/components/booking/PromoCodeForm';
import type { useBookingPromoCode } from '@/components/booking/use-booking-promo-code';
import { ImageWrapper } from '@/components/common/ImageWrapper';
import { formatMoney } from '@mad/shared';
import type { Event as EventData } from '@mad/types';

type EventBookingSummaryProps = {
  event: EventData;
  currency: string;
  quantities: Record<string, number>;
  selectedCount: number;
  subtotal: number;
  promoCode: ReturnType<typeof useBookingPromoCode>;
};

export function EventBookingSummary({
  event, currency, quantities, selectedCount, subtotal, promoCode,
}: EventBookingSummaryProps) {
  return (
    <div className="hidden md:flex md:w-2/5 md:h-full bg-bg-card flex-col border-l border-white/5">
      {/* Event Image */}
      <div className="aspect-[16/9] w-full overflow-hidden bg-black/40 relative border-b border-white/10 shrink-0">
        {event.bannerImage?.url && (
          <ImageWrapper
            src={event.bannerImage.url}
            alt={event.title}
            fill
            sizes="(max-width: 768px) 100vw, 384px"
            className="w-full h-full object-contain"
          />
        )}
      </div>

      {/* Order Summary details */}
      <div className="flex-1 flex flex-col justify-between p-5 overflow-y-auto custom-scrollbar">
        <div className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-text-secondary">Order Summary</h3>
          {selectedCount === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-text-muted space-y-2">
              <svg className="w-8 h-8 text-text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              <span className="text-xs font-medium">Select tickets to see summary</span>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[180px] overflow-y-auto pr-2 custom-scrollbar">
              {Object.entries(quantities).map(([tierKey, qty]) => {
                if (qty === 0) return null;
                const tier = event.ticketTiers.find((t) => t.tier === tierKey);
                if (!tier) return null;
                const price = Math.max(0, tier.price - (tier.discount || 0));
                return (
                  <div key={tierKey} className="flex justify-between items-center text-xs">
                    <div>
                      <span className="font-bold text-white">{qty}x</span>{' '}
                      <span className="text-text-secondary">{tier.name}</span>
                    </div>
                    <span className="font-semibold text-accent-purple-light">{formatMoney(price * qty, currency)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Section: Promo Code moved down right above Subtotal */}
        <div className="space-y-3 pt-3 border-t border-white/10 mt-3">
          <PromoCodeForm {...promoCode} />

          {selectedCount > 0 && (
            <div className="pt-2 border-t border-white/5 space-y-1">
              <div className="flex justify-between text-xs text-text-secondary">
                <span>Subtotal</span>
                <span className="font-semibold text-white">{formatMoney(subtotal, currency)}</span>
              </div>
              <p className="text-[9px] text-text-muted leading-relaxed">
                Convenience fees, taxes, and discounts will be calculated at checkout details stage.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
