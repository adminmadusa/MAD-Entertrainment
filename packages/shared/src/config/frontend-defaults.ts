export function resolveApiRewriteDestination(
  rawApiUrl: string | undefined = process.env.NEXT_PUBLIC_API_URL,
  fallback = 'http://localhost:3001/api'
): string {
  const target = rawApiUrl?.trim() || fallback;
  const sanitizedBase = target.replace(/\/+$/, '').replace(/\/api$/, '');
  return `${sanitizedBase}/api/:path*`;
}

export function createFrontendQueryDefaults() {
  return {
    queries: {
      staleTime: 5 * 60 * 1_000,
      gcTime: 30 * 60 * 1_000,
      retry: 2,
      refetchOnWindowFocus: false,
    },
    mutations: { retry: 0 },
  };
}

export function createFrontendHttpDefaults() {
  return {
    timeout: 30_000,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
  };
}
