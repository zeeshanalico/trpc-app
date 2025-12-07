'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { httpBatchLink, splitLink, type Operation } from '@trpc/client';
import { observable } from '@trpc/server/observable';
import { useState } from 'react';
import { trpc } from '@/utils/trpc';
import superjson from 'superjson';

// Custom subscription link using EventSource (SSE)
const subscriptionLink = () => {
  return () => {
    return ({ op }: { op: Operation }) => {
      return observable((observer) => {
        const path = op.path;
        const input = op.input ? JSON.stringify(op.input) : undefined;
        const url = `/api/trpc/subscription?path=${encodeURIComponent(path)}${input ? `&input=${encodeURIComponent(input)}` : ''}`;

        const eventSource = new EventSource(url);

        eventSource.onopen = () => {
          // Connection opened successfully
          console.log('Subscription connected:', path);
        };

        eventSource.onmessage = (event) => {
          try {
            const parsed = JSON.parse(event.data);
            // Deserialize with superjson if it's a superjson-serialized object
            const data = parsed.json !== undefined && parsed.meta !== undefined 
              ? superjson.deserialize(parsed) 
              : parsed;
            // tRPC expects the data in this format
            observer.next({ result: { data } });
          } catch (err) {
            console.error('Error parsing subscription data:', err, event.data);
            observer.error(err);
          }
        };

        eventSource.onerror = (err) => {
          // EventSource fires error events for various reasons
          // Check readyState to determine if it's a real error
          if (eventSource.readyState === EventSource.CLOSED) {
            // Connection is closed - this might be a real error or just a reconnection
            // Don't error immediately, EventSource will try to reconnect automatically
            // Only error if it stays closed for a while
            console.warn('EventSource connection closed, will attempt to reconnect');
          }
          // EventSource.CONNECTING or EventSource.OPEN - connection is fine, ignore
        };

        return () => {
          eventSource.close();
        };
      });
    };
  };
};

export function TRPCProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const [trpcClient] = useState(() =>
    trpc.createClient({
      links: [
        splitLink({
          condition: (op) => op.type === 'subscription',
          true: subscriptionLink(),
          false: httpBatchLink({
            url: '/api/trpc',
            transformer: superjson,
          }),
        }),
      ],
    })
  );

  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </trpc.Provider>
  );
}

