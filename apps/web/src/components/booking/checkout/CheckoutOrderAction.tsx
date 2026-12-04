import { formatMoney } from '@mad/shared';
import { Button } from '@mad/ui';

interface CheckoutOrderActionProps {
  formId: string;
  totalAmount: number;
  currency: string;
  disabled: boolean;
  label: string;
  isKeyboardOpen: boolean;
  inSheet?: boolean;
}

export function CheckoutOrderAction({
  formId,
  totalAmount,
  currency,
  disabled,
  label,
  isKeyboardOpen,
  inSheet,
}: CheckoutOrderActionProps) {
  const bottomInset = inSheet ? 'bottom-0' : 'bottom-[var(--web-bottom-inset,0px)]';

  return (
    <div
      className={`z-10 rounded-2xl border border-border bg-background p-3 lg:static lg:col-span-4 lg:bg-white/5 lg:p-4 ${
        isKeyboardOpen ? '' : `sticky ${bottomInset}`
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 lg:block">
        <div className="min-w-0 break-words lg:hidden">
          <div className="text-xs font-semibold text-text-muted">Total amount</div>
          <div className="text-base font-black text-white">{formatMoney(totalAmount, currency)}</div>
        </div>
        <Button
          type="submit"
          form={formId}
          disabled={disabled}
          className="min-h-touch min-w-touch max-w-full whitespace-normal break-words lg:w-full"
        >
          {label}
        </Button>
      </div>
    </div>
  );
}
