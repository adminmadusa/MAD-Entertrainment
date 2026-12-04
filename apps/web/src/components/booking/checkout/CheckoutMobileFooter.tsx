'use client';

import { MobileActionBar } from '@/components/layout/MobileActionBar';
import { formatMoney } from '@mad/shared';
import { Button } from '@mad/ui';

interface CheckoutMobileFooterProps {
  isModal?: boolean;
  totalAmount: number;
  currency: string;
  hasStripeData: boolean;
  isExpired: boolean;
  isDisabled: boolean;
  buttonText: string;
  isKeyboardOpen: boolean;
}

export function CheckoutMobileFooter({
  isModal,
  totalAmount,
  currency,
  hasStripeData,
  isExpired,
  isDisabled,
  buttonText,
  isKeyboardOpen,
}: CheckoutMobileFooterProps) {
  if (isKeyboardOpen) return null;

  return (
    <MobileActionBar inSheet={isModal}>
      <div className="min-w-0 max-w-full break-words">
        <div className="text-xs font-semibold text-text-muted">Total amount</div>
        <div className="text-base font-black text-white sm:text-lg">
          {formatMoney(totalAmount, currency)}
        </div>
      </div>
      {!hasStripeData && (
        <Button
          type="submit"
          form="checkout-form"
          disabled={isExpired || isDisabled}
          className="min-h-touch min-w-touch max-w-full break-words"
        >
          {buttonText}
        </Button>
      )}
    </MobileActionBar>
  );
}
