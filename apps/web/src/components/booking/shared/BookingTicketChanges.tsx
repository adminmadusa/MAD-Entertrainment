import { formatMoney } from '@mad/shared';
import type { TicketAvailability } from '@mad/types';

const refundLabels = {
  requested: 'Refund requested',
  processing: 'Refund processing',
  completed: 'Refunded',
};

export function BookingTicketChanges({ availability }: { availability: TicketAvailability }) {
  const cancellationCount = availability.cancelledTickets.length;
  if (!cancellationCount && !availability.refunds.length) return null;

  return (
    <section aria-label="Ticket changes" className="space-y-2 rounded-xl border border-white/10 p-3 text-sm">
      {cancellationCount > 0 && (
        <>
          <p>{availability.activeCount} active · {cancellationCount} cancelled</p>
          <ul className="space-y-1 text-text-secondary">
            {availability.cancelledTickets.map(ticket => (
              <li key={ticket.ticketId}>
                {ticket.tierName} · {ticket.seatId || ticket.ticketId} · Cancelled
              </li>
            ))}
          </ul>
        </>
      )}
      {availability.refunds.map((refund, index) => (
        <p key={index}>
          {refundLabels[refund.status]}
          {' '}{formatMoney(refund.amount, refund.currency)}
        </p>
      ))}
      {cancellationCount > 0 && availability.refunds.length === 0 && <p>No refund was issued.</p>}
    </section>
  );
}
