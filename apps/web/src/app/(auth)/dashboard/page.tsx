'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';

import { useBookings } from '@/hooks/use-bookings.hook';
import { useAuthModal } from '@/providers/AuthModalProvider';
import { useAuth } from '@/providers/AuthProvider';
import { Button, EmptyState } from '@mad/ui';
import { Lock } from '@mad/ui/icons';

import {
  BookingCardSkeleton,
  DashboardAccountTab,
  DashboardAlerts,
  DashboardHeader,
  DashboardNavTabs,
  DashboardOnboardingView,
  DashboardStickyToolbar,
  DashboardTicketsTab,
} from './_components';
import type { TabType } from './_components/DashboardNavTabs';

const dashboardLayout = 'container-mad max-w-5xl space-y-5 px-4 pb-12 pt-24 sm:space-y-7 sm:pb-16 sm:pt-28';

function DashboardLoading() {
  return (
    <div className={dashboardLayout} role="status" aria-label="Loading your account">
      <DashboardHeader />
      <BookingCardSkeleton />
      <BookingCardSkeleton />
    </div>
  );
}

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isAuthenticated, isLoading, onboardingRequired, logout } = useAuth();
  const { openAuthModal } = useAuthModal();
  const openedSignIn = useRef(false);
  const activeTab = searchParams.get('tab') === 'account' ? 'account' : 'tickets';
  const bookingRef = searchParams.get('ref');
  const [expandedBookingId, setExpandedBookingId] = useState(bookingRef);
  const ticketData = useBookings();

  const returnParams = new URLSearchParams();
  if (activeTab === 'account') returnParams.set('tab', activeTab);
  if (bookingRef) returnParams.set('ref', bookingRef);
  const target = returnParams.size ? `/dashboard?${returnParams}` : '/dashboard';

  useEffect(() => {
    if (isAuthenticated) {
      openedSignIn.current = false;
    } else if (!isLoading && !openedSignIn.current) {
      openedSignIn.current = true;
      openAuthModal({ returnTo: target });
    }
  }, [isLoading, isAuthenticated, target, openAuthModal]);

  useEffect(() => {
    setExpandedBookingId(bookingRef);
  }, [bookingRef]);

  const linkedBookingFound = ticketData.bookings.some((booking) => booking.bookingId === bookingRef);
  useEffect(() => {
    if (activeTab === 'tickets' && bookingRef && linkedBookingFound) {
      document.getElementById(`booking-accordion-${bookingRef}`)?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }, [activeTab, bookingRef, linkedBookingFound]);

  function changeTab(tab: TabType) {
    if (tab !== activeTab) {
      setExpandedBookingId(null);
      router.push(`/dashboard?tab=${tab}`, { scroll: false });
    }
  }

  async function shareBooking(bookingId: string) {
    const shareUrl = new URL('/dashboard', window.location.origin);
    shareUrl.searchParams.set('ref', bookingId);
    ticketData.setErrorMsg('');
    ticketData.setInfoMsg('');
    try {
      if (navigator.share) {
        await navigator.share({ title: 'My MAD booking', url: shareUrl.href });
        return;
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(shareUrl.href);
      ticketData.setInfoMsg('Booking link copied. Only people with booking access can open it.');
    } catch {
      ticketData.setErrorMsg('Could not share the booking link. Please try again.');
    }
  }

  if (isLoading) return <DashboardLoading />;

  if (!isAuthenticated) {
    return (
      <div className={dashboardLayout}>
        <DashboardHeader />
        <EmptyState
          title="Sign in to your account"
          description="Access your tickets and profile with your email."
          icon={<Lock aria-hidden />}
          action={<Button className="min-h-11" onClick={() => openAuthModal({ returnTo: target })}>Sign in</Button>}
        />
      </div>
    );
  }

  if (onboardingRequired) {
    return (
      <DashboardOnboardingView
        initialFirstName={user?.firstName || ''}
        initialLastName={user?.lastName || ''}
        initialMobileNumber={user?.mobileNumber || ''}
        onCancel={logout}
      />
    );
  }

  const groups = {
    live: ticketData.liveBookings,
    upcoming: ticketData.upcomingBookings,
    past: ticketData.pastBookings,
    cancelled: ticketData.cancelledBookings,
    refunded: ticketData.refundedBookings,
  };
  const expanded = [...groups.live, ...groups.upcoming].find((booking) => booking.bookingId === expandedBookingId);
  const mobileDownloadBookingId = activeTab === 'tickets' && expanded &&
    ticketData.ticketsReadyMap[String(expanded._id)] &&
    ticketData.tickets.some((ticket) => String(ticket.bookingId) === String(expanded._id))
    ? expanded.bookingId
    : undefined;

  return (
    <div className={dashboardLayout}>
      <DashboardHeader firstName={user?.firstName} />
      <DashboardNavTabs activeTab={activeTab} onTabChange={changeTab} />
      <DashboardAlerts errorMsg={ticketData.errorMsg} infoMsg={ticketData.infoMsg} />
      <div role="tabpanel" id={`subtab-panel-${activeTab}`} aria-labelledby={`subtab-${activeTab}`}>
        {activeTab === 'account' ? <DashboardAccountTab /> : (
          <DashboardTicketsTab
            groups={groups}
            tickets={ticketData.tickets}
            ticketsReadyMap={ticketData.ticketsReadyMap}
            isBookingsLoading={ticketData.isLoading}
            bookingsError={ticketData.isError}
            expandedBookingId={expandedBookingId}
            onToggleExpand={setExpandedBookingId}
            downloadingId={ticketData.downloadingId}
            resendingId={ticketData.resendingId}
            resendCooldowns={ticketData.resendCooldowns}
            refetch={ticketData.refetch}
            onDownload={ticketData.handleDownloadPDF}
            onResend={ticketData.handleResendTickets}
            onShare={shareBooking}
            mobileDownloadBookingId={mobileDownloadBookingId}
          />
        )}
      </div>
      {mobileDownloadBookingId && (
        <DashboardStickyToolbar
          isDownloading={ticketData.downloadingId === mobileDownloadBookingId}
          onDownload={() => ticketData.handleDownloadPDF(mobileDownloadBookingId)}
        />
      )}
    </div>
  );
}

export default function UserDashboardPage() {
  return <Suspense fallback={<DashboardLoading />}><DashboardContent /></Suspense>;
}
