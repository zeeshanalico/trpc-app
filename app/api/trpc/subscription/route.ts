import { appRouter } from '@/server/routers/_app';
import superjson from 'superjson';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const path = searchParams.get('path');
  const input = searchParams.get('input');

  if (!path) {
    return new Response('Missing path parameter', { status: 400 });
  }

  const inputData = input ? JSON.parse(input) : undefined;

  // Create a caller to invoke the subscription through the public API
  const caller = appRouter.createCaller({});
  
  // Parse path (e.g., "items.onUpdate")
  const pathParts = path.split('.');
  
  // Navigate through the caller to get the subscription procedure
  let procedure: any = caller;
  for (const part of pathParts) {
    procedure = procedure[part];
    if (!procedure || typeof procedure !== 'function') {
      return new Response('Invalid subscription path', { status: 400 });
    }
  }

  // Execute the subscription procedure through the caller
  const subscription = procedure(inputData);

  let subscriptionUnsubscribe: (() => void) | undefined;

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      let isClosed = false;

      try {
        const sub = subscription.subscribe({
          next: (data: any) => {
            if (isClosed) return;
            try {
              // Serialize with superjson to handle Date objects and other special types
              const serialized = superjson.serialize(data);
              const message = `data: ${JSON.stringify(serialized)}\n\n`;
              controller.enqueue(encoder.encode(message));
            } catch (err) {
              console.error('Error serializing subscription data:', err);
            }
          },
          error: (err: any) => {
            if (isClosed) return;
            try {
              const message = `event: error\ndata: ${JSON.stringify({ error: err.message || String(err) })}\n\n`;
              controller.enqueue(encoder.encode(message));
            } catch (e) {
              console.error('Error sending error message:', e);
            }
            isClosed = true;
            controller.close();
          },
          complete: () => {
            // Don't close on complete - subscriptions should stay open
            // Only close if explicitly unsubscribed
          },
        });

        // Store unsubscribe function from the subscription
        if (sub && typeof sub.unsubscribe === 'function') {
          subscriptionUnsubscribe = sub.unsubscribe;
        }
      } catch (err) {
        console.error('Error setting up subscription:', err);
        const message = `event: error\ndata: ${JSON.stringify({ error: 'Failed to setup subscription' })}\n\n`;
        controller.enqueue(encoder.encode(message));
        isClosed = true;
        controller.close();
      }
    },
    cancel: () => {
      // Cleanup - unsubscribe from the subscription
      if (subscriptionUnsubscribe) {
        subscriptionUnsubscribe();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
