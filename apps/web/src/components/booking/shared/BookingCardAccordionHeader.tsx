'use client';

import { Badge, Button } from '@mad/ui';
import { ChevronDown, Ticket } from '@mad/ui/icons';
import type { BaseEventForLifecycle } from '@mad/shared';
import type { Booking, Event } from '@mad/types';

import { formatTicketCount } from '@/utils/booking-calculations';
import { formatDate } from '@/utils/date';

import { EventCountdown } from './EventCountdown';

interface BookingCardAccordionHeaderProps {
  booking: Booking;
  eventInfo?: Partial<Event>;
  imageUrl?: string;
  isLapsed: boolean;
  showExpanded: boolean;
  onToggleExpand?: () => void;
}

export function BookingCardAccordionHeader({
  booking,
  eventInfo,
  imageUrl,
  isLapsed,
  showExpanded,
  onToggleExpand,
}: BookingCardAccordionHeaderProps) {
  const availability = booking.ticketAvailability;
  const closedLabel = isLapsed ? 'View details' : 'View passes';

  return (
    <div className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-5">
      <div className="flex min-w-0 items-center gap-4">
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" width={96} height={64} className="h-14 w-20 shrink-0 rounded-xl object-cover sm:h-16 sm:w-24" />
        ) : (
          <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-primary/15 text-link sm:size-16">
            <Ticket size={24} aria-hidden />
          </span>
        )}
        <div className="min-w-0 space-y-1">
          <h3 id={`booking-header-${booking.bookingId}`} className="break-words font-semibold sm:text-lg">
            {eventInfo?.title || `Booking #${booking.bookingId}`}
          </h3>
          <div className="flex flex-wrap items-center gap-x-2 text-sm text-text-secondary">
            <span>{eventInfo?.startDate ? formatDate(eventInfo.startDate, { dateStyle: 'medium' }) : booking.bookingId}</span>
            {!isLapsed && eventInfo?.startDate && <EventCountdown event={eventInfo as unknown as BaseEventForLifecycle} />}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
        <Badge>
          {availability?.cancelledTickets.length
            ? `${availability.activeCount} active · ${availability.cancelledTickets.length} cancelled`
            : formatTicketCount(booking.totalTickets)}
        </Badge>
        <Button
          type="button"
          variant={isLapsed || showExpanded ? 'outline' : 'primary'}
          aria-expanded={showExpanded}
          aria-controls={showExpanded ? `booking-content-${booking.bookingId}` : undefined}
          onClick={onToggleExpand}
          className="min-h-11"
        >
          {showExpanded ? 'Hide details' : closedLabel}
          <ChevronDown size={16} aria-hidden className={showExpanded ? 'rotate-180' : undefined} />
        </Button>
      </div>
    </div>
  );
}
