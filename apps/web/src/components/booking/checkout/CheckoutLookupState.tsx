import { Button, EmptyState, ErrorState, LoadingState } from '@mad/ui';
import { extractApiError } from '@mad/utils';

interface CheckoutLookupStateProps {
  isModal?: boolean;
  isPending?: boolean;
  expired?: boolean;
  error?: unknown;
  onClose?: () => void;
  onRetry?: () => void;
}

function LookupMessage({ isPending, expired, error, onClose, onRetry }: CheckoutLookupStateProps) {
  if (isPending) return <LoadingState label="Loading checkout…" />;

  const { statusCode } = extractApiError(error);
  if (!error || statusCode === 400 || statusCode === 404 || statusCode === 410) {
    const isExpired = expired || statusCode === 410;
    return (
      <EmptyState
        title={isExpired ? 'Booking session expired' : 'Booking unavailable'}
        description={isExpired
          ? 'Your reservation has expired. Select tickets again to start a new booking.'
          : 'We couldn’t find this reservation. Check the booking link or start a new booking.'}
        action={onClose && <Button onClick={onClose} className="min-h-11">Start new booking</Button>}
      />
    );
  }

  if (statusCode === 401 || statusCode === 403) {
    return (
      <ErrorState
        title="Booking access unavailable"
        description="Open the booking from the account or session you used to reserve tickets."
      />
    );
  }

  return (
    <ErrorState
      title="Unable to load checkout"
      description="We couldn’t load your booking details. Please retry."
      onRetry={onRetry}
    />
  );
}

export function CheckoutLookupState(props: CheckoutLookupStateProps) {
  return (
    <div className={`grid place-content-center px-4 ${props.isModal ? 'flex-1' : 'min-h-dvh'}`}>
      <LookupMessage {...props} />
    </div>
  );
}
