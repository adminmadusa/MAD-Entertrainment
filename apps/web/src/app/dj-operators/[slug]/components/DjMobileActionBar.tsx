'use client';

import Link from 'next/link';

import { MobileActionBar } from '@/components/layout/MobileActionBar';
import { APP_EMAILS } from '@mad/shared';

interface DjMobileActionBarProps {
  djName: string;
}

export function DjMobileActionBar({ djName }: DjMobileActionBarProps) {
  return (
    <MobileActionBar hideAt="md">
      <Link
        href="/events"
        className="flex-1 py-3 text-sm font-bold text-white btn-gradient rounded-xl shadow-glow-sm active:scale-[0.98] transition-transform text-center flex items-center justify-center"
      >
        Book Tickets
      </Link>
      <a
        href={`mailto:${APP_EMAILS.BOOKINGS}?subject=Booking Inquiry: ${djName}`}
        className="flex-1 py-3 text-sm font-semibold text-text-primary glass border border-border-subtle hover:border-accent-purple/40 hover:bg-accent-purple/5 rounded-xl transition-all text-center flex items-center justify-center"
      >
        Send Inquiry
      </a>
    </MobileActionBar>
  );
}
