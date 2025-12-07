import { z } from 'zod';
import { router, publicProcedure } from '../trpc';
import { observable } from '@trpc/server/observable';

// In-memory data store (in production, use a database)
let items: Array<{ id: string; name: string; description: string; updatedAt: Date }> = [
  { id: '1', name: 'Item 1', description: 'First item', updatedAt: new Date() },
  { id: '2', name: 'Item 2', description: 'Second item', updatedAt: new Date() },
  { id: '3', name: 'Item 3', description: 'Third item', updatedAt: new Date() },
];

// Store subscribers for real-time updates
const subscribers = new Set<() => void>();

// Notify all subscribers of changes
function notifySubscribers() {
  subscribers.forEach((callback) => callback());
}

export const itemsRouter = router({
  // Query to get all items
  getAll: publicProcedure.query(() => {
    return items;
  }),

  // Query to get a single item by ID
  getById: publicProcedure
    .input(z.object({ id: z.string() }))
    .query(({ input }) => {
      const item = items.find((item) => item.id === input.id);
      if (!item) {
        throw new Error('Item not found');
      }
      return item;
    }),

  // Mutation to update an item
  update: publicProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().min(1).optional(),
        description: z.string().optional(),
      })
    )
    .mutation(({ input }) => {
      const itemIndex = items.findIndex((item) => item.id === input.id);
      if (itemIndex === -1) {
        throw new Error('Item not found');
      }

      const item = items[itemIndex];
      items[itemIndex] = {
        ...item,
        ...(input.name !== undefined && { name: input.name }),
        ...(input.description !== undefined && { description: input.description }),
        updatedAt: new Date(),
      };

      // Notify subscribers of the change
      notifySubscribers();

      return items[itemIndex];
    }),

  // Subscription for real-time updates
  onUpdate: publicProcedure.subscription(() => {
    return observable<typeof items>((emit) => {
      // Send initial data
      emit.next(items);

      // Subscribe to updates
      const callback = () => {
        emit.next(items);
      };
      subscribers.add(callback);

      // Cleanup on unsubscribe
      return () => {
        subscribers.delete(callback);
      };
    });
  }),
});

