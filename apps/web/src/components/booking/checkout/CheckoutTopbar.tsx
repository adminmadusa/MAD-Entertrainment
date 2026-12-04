'use client';

import { useFixedSurfaceInset } from '@/components/layout/use-fixed-surface-inset';

interface CheckoutTopbarProps {
  isModal?: boolean;
  timeLeft: string;
  isExpired: boolean;
  onBackClick: () => void;
  onCloseClick: () => void;
}

export function CheckoutTopbar({
  isModal,
  timeLeft,
  isExpired,
  onBackClick,
  onCloseClick,
}: CheckoutTopbarProps) {
  const ref = useFixedSurfaceInset('checkout-header', !isModal);

  return (
    <div
      ref={ref}
      className={
        isModal
          ? 'shrink-0 bg-background border-b border-white/10 py-1.5 px-3 sm:py-2 sm:px-4 z-30 shadow-sm'
          : 'fixed inset-x-0 top-0 bg-background border-b border-white/10 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-2 px-4 z-50 shadow-md'
      }
    >
      <div className="container-mad max-w-4xl px-0 flex items-center justify-between">
        <button
          type="button"
          onClick={onBackClick}
          className="min-w-touch min-h-touch rounded-full hover:bg-white/10 border border-white/10 flex items-center justify-center text-white text-base transition-colors shrink-0"
          aria-label="Go back"
        >
          ←
        </button>

        <div className="flex flex-wrap items-center justify-center gap-2 min-w-0 flex-1 px-2">
          <h1 id="checkout-modal-title" className="text-sm font-bold text-white tracking-wide">
            Checkout
          </h1>
          <span className="text-white/30 text-xs font-normal" aria-hidden="true">•</span>
          <span
            className={`text-xs font-semibold ${
              isExpired ? 'text-red-400' : 'text-accent-cyan'
            }`}
          >
            {timeLeft}
          </span>
        </div>

        <button
          type="button"
          onClick={onCloseClick}
          className="min-w-touch min-h-touch rounded-full hover:bg-white/10 border border-white/10 flex items-center justify-center text-white text-xs transition-colors shrink-0"
          aria-label="Close checkout"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
