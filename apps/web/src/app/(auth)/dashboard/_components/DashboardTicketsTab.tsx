'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { BookingCard } from '@/components/booking/shared/BookingCard';
import type { Booking, Ticket } from '@mad/types';
import { EmptyState, ErrorState, Skeleton } from '@mad/ui';
import { ArrowRight, Ticket as TicketIcon } from '@mad/ui/icons';

import { DashboardTicketsSubTabs, type TicketSubTabKey } from './DashboardTicketsSubTabs';

export function BookingCardSkeleton() {
  return (
    <div className="space-y-3 rounded-2xl border border-border-subtle bg-surface-secondary p-5">
      <Skeleton className="h-5 w-1/2" />
      <Skeleton className="h-4 w-1/3" />
    </div>
  );
}

interface DashboardTicketsTabProps {
  groups: Record<TicketSubTabKey, Booking[]>;
  tickets: Ticket[];
  ticketsReadyMap: Record<string, boolean>;
  isBookingsLoading: boolean;
  bookingsError: boolean;
  expandedBookingId: string | null;
  onToggleExpand: (bookingId: string | null) => void;
  downloadingId: string | null;
  resendingId: string | null;
  resendCooldowns: Record<string, number>;
  refetch: () => void;
  onDownload: (bookingId: string) => void;
  onResend: (bookingId: string) => void;
  onShare: (bookingId: string) => void;
  mobileDownloadBookingId?: string;
}

const categoryOrder: TicketSubTabKey[] = ['live', 'upcoming', 'past', 'cancelled', 'refunded'];
const categoryEmpty: Record<TicketSubTabKey, string> = {
  live: 'No events are live right now.',
  upcoming: 'You have no upcoming bookings.',
  past: 'Your past bookings will appear here.',
  cancelled: 'You have no cancelled bookings.',
  refunded: 'You have no refunded bookings.',
};

export function DashboardTicketsTab({
  groups,
  tickets,
  ticketsReadyMap,
  isBookingsLoading,
  bookingsError,
  expandedBookingId,
  onToggleExpand,
  downloadingId,
  resendingId,
  resendCooldowns,
  refetch,
  onDownload,
  onResend,
  onShare,
  mobileDownloadBookingId,
}: DashboardTicketsTabProps) {
  const [selected, setSelected] = useState<TicketSubTabKey | null>(null);
  const expandedCategory = categoryOrder.find((key) => groups[key].some((booking) => booking.bookingId === expandedBookingId));
  const firstCategory = categoryOrder.find((key) => groups[key].length > 0);
  const active = expandedCategory ?? selected ?? firstCategory ?? 'upcoming';

  useEffect(() => {
    if (expandedCategory) setSelected(expandedCategory);
  }, [expandedCategory]);

  if (isBookingsLoading) {
    return <div role="status" aria-label="Loading tickets" className="grid gap-4 md:grid-cols-2"><BookingCardSkeleton /><BookingCardSkeleton /></div>;
  }

  if (bookingsError) {
    return <ErrorState title="Failed to load tickets" description="Your ticket history is temporarily unavailable." onRetry={refetch} />;
  }

  if (!firstCategory) {
    return (
      <EmptyState
        title="No tickets yet"
        description="Your tickets will appear here after you book an event."
        icon={<TicketIcon aria-hidden />}
        action={
          <Link href="/events" className="btn-gradient inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white">
            Browse events <ArrowRight size={16} aria-hidden />
          </Link>
        }
      />
    );
  }

  const current = groups[active];
  const counts = {
    live: groups.live.length,
    upcoming: groups.upcoming.length,
    past: groups.past.length,
    cancelled: groups.cancelled.length,
    refunded: groups.refunded.length,
  };

  return (
    <section aria-labelledby="tickets-heading" className="space-y-4">
      <div>
        <h2 id="tickets-heading" className="text-lg font-semibold sm:text-xl">Your events</h2>
        <p className="mt-1 text-sm text-text-secondary">Open a booking to see your passes and event details.</p>
      </div>
      <DashboardTicketsSubTabs activeTab={active} counts={counts} onTabChange={(key) => {
        setSelected(key);
        if (active !== key) onToggleExpand(null);
      }} />
      <div id={`subtab-panel-${active}`} role="tabpanel" aria-labelledby={`subtab-${active}`} className="grid gap-4 md:grid-cols-2">
        {current.length === 0 && (
          <EmptyState title={categoryEmpty[active]} variant="inline" icon={<TicketIcon aria-hidden />} className="col-span-full" />
        )}
        {current.map((booking, index) => {
          const { bookingId } = booking;
          const documentId = String(booking._id);
          const expanded = expandedBookingId === bookingId;
          const featured = index === 0 && (active === 'live' || active === 'upcoming');
          return (
            <div key={documentId} className={expanded || featured ? 'col-span-full' : undefined}>
              {featured && <p className="mb-2 text-sm font-semibold text-link">{active === 'live' ? 'Happening now' : 'Next up'}</p>}
              <BookingCard
                booking={booking}
                tickets={tickets.filter((ticket) => String(ticket.bookingId) === documentId)}
                ticketsReady={ticketsReadyMap[documentId] ?? false}
                isPast={active === 'past'}
                collapsible
                isExpanded={expanded}
                onToggleExpand={() => onToggleExpand(expanded ? null : bookingId)}
                downloading={downloadingId === bookingId}
                resending={resendingId === bookingId}
                resendCooldown={resendCooldowns[bookingId] ?? 0}
                onDownload={() => onDownload(bookingId)}
                onResend={() => onResend(bookingId)}
                onShare={() => onShare(bookingId)}
                mobileDownload={mobileDownloadBookingId === bookingId}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
