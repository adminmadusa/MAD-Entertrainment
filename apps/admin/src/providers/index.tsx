'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import dynamic from 'next/dynamic';
import { useState } from 'react';

import { createFrontendQueryDefaults } from '@mad/shared';

import { AdminAuthProvider } from './AdminAuthProvider';

const ReactQueryDevtools =
  process.env.NODE_ENV === 'development'
    ? dynamic(() => import('@tanstack/react-query-devtools').then((mod) => mod.ReactQueryDevtools), {
        ssr: false,
      })
    : () => null;


interface ProvidersProps {
  children: React.ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: createFrontendQueryDefaults() }));

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <AdminAuthProvider>
          {children}
        </AdminAuthProvider>
        {process.env.NODE_ENV === 'development' && (
          <ReactQueryDevtools initialIsOpen={false} />
        )}
      </QueryClientProvider>
    </MotionConfig>
  );
}
