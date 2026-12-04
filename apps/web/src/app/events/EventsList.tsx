'use client';

import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { useState } from 'react';

import { EventCard } from '@/components/common/EventCard';
import { publicGetEvents } from '@/lib/api/public.service';
import { EmptyState, ErrorState, EventGridSkeleton, Ticket } from '@mad/ui';

export function EventsList() {
  const [page, setPage] = useState(1);

  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ['public-events', page],
    queryFn: () =>
      publicGetEvents({
        page,
        limit: 12,
      }),
    staleTime: 60 * 1000,
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
    retry: 1,
  });

  const events = data?.data ?? [];
  const pagination = data?.pagination;

  return (
    <div className="pb-4 sm:pb-8 space-y-8">
      {/* Event Grid */}
      {(() => {
        if (isLoading) {
          return (
            <EventGridSkeleton
              count={8}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6"
            />
          );
        }

        if (isError && !data) {
          return <ErrorState title="Unable to load events" onRetry={() => void refetch()} />;
        }

        if (events.length === 0) {
          return (
            <EmptyState
              title="No upcoming events"
              description="Check back for new listings or explore past events below."
              icon={<Ticket className="h-8 w-8" />}
            />
          );
        }

        return (
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6 transition-opacity duration-300 ${
              isFetching ? 'opacity-50' : 'opacity-100'
            }`}
          >
            {events.map((event, index) => (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                key={event._id}
                className="h-full"
              >
                <EventCard event={event} variant="catalog" priority={index < 2} className="h-full" />
              </motion.div>
            ))}
          </div>
        );
      })()}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between px-5 py-4 border-t border-border-subtle/50 mt-10">
          <p className="text-text-muted text-xs">
            Showing page {pagination.page} of {pagination.totalPages}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1 || isFetching}
              aria-label="Previous page"
              className="px-4 py-2 text-xs glass border border-border-subtle rounded-xl disabled:opacity-40 text-text-secondary hover:text-white transition-all font-medium disabled:cursor-not-allowed cursor-pointer"
            >
              ← Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= pagination.totalPages || isFetching}
              aria-label="Next page"
              className="px-4 py-2 text-xs glass border border-border-subtle rounded-xl disabled:opacity-40 text-text-secondary hover:text-white transition-all font-medium disabled:cursor-not-allowed cursor-pointer"
            >
              {isFetching ? 'Loading...' : 'Next →'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
