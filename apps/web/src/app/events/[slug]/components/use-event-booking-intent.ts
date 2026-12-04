'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export function useEventBookingIntent(slug: string, canBook: boolean) {
  const router = useRouter();
  const params = useSearchParams();
  const requestsBooking = params.get('modal') === 'booking';
  const consumedFor = useRef<string | null>(null);
  const [intent, setIntent] = useState({ slug, open: false });
  if (intent.slug !== slug) setIntent({ slug, open: false });

  useEffect(() => {
    if (!requestsBooking) {
      consumedFor.current = null;
      return;
    }
    if (!canBook || consumedFor.current === slug) return;
    consumedFor.current = slug;
    setIntent({ slug, open: true });
    const next = new URLSearchParams(params.toString());
    next.delete('modal');
    const query = next.toString();
    router.replace(query ? `/events/${slug}?${query}` : `/events/${slug}`, { scroll: false });
  }, [canBook, params, requestsBooking, router, slug]);

  return {
    isBookingOpen: intent.slug === slug && intent.open,
    onBookingOpenChange: (open: boolean) =>
      setIntent((current) => current.slug === slug ? { slug, open } : current),
  };
}
