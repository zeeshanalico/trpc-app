'use client';

import { trpc } from '@/utils/trpc';
import { useState } from 'react';

export default function Home() {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const utils = trpc.useUtils();
  const { data: items, isLoading, refetch } = trpc.items.getAll.useQuery();

  trpc.items.onUpdate.useSubscription(undefined, {
    onData: (data) => {
      // Update the query cache directly with the new data from subscription
      utils.items.getAll.setData(undefined, data);
    },
    onError: (err) => {
      console.error('Subscription error:', err);
    },
  });

  // Update mutation
  const updateMutation = trpc.items.update.useMutation({
    onSuccess: () => {
      setEditingId(null);
      setEditName('');
      setEditDescription('');
      refetch();
    },
  });

  const handleEdit = (item: { id: string; name: string; description: string }) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditDescription(item.description);
  };

  const handleSave = (id: string) => {
    updateMutation.mutate({
      id,
      name: editName,
      description: editDescription,
    });
  };

  const handleCancel = () => {
    setEditingId(null);
    setEditName('');
    setEditDescription('');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-xl text-gray-600">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white shadow-lg rounded-lg p-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            tRPC Items Manager
          </h1>
          <p className="text-gray-600 mb-8">
            Real-time data with subscriptions • Edit items below
          </p>

          <div className="space-y-4">
            {items?.map((item) => (
              <div
                key={item.id}
                className="border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow"
              >
                {editingId === item.id ? (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Name
                      </label>
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Description
                      </label>
                      <textarea
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleSave(item.id)}
                        disabled={updateMutation.isPending}
                        className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {updateMutation.isPending ? 'Saving...' : 'Save'}
                      </button>
                      <button
                        onClick={handleCancel}
                        disabled={updateMutation.isPending}
                        className="px-4 py-2 bg-gray-300 text-gray-700 rounded-md hover:bg-gray-400 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <h3 className="text-xl font-semibold text-gray-900">
                          {item.name}
                        </h3>
                        <p className="text-gray-600 mt-1">{item.description}</p>
                        <p className="text-sm text-gray-400 mt-2">
                          Updated: {new Date(item.updatedAt).toLocaleString()}
                        </p>
                      </div>
                      <button
                        onClick={() => handleEdit(item)}
                        className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {items?.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              No items found
            </div>
          )}

          <div className="mt-8 p-4 bg-blue-50 rounded-lg">
            <p className="text-sm text-blue-800">
              💡 <strong>Real-time updates:</strong> Open this page in multiple
              tabs and edit an item. Changes will appear in all tabs
              automatically!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
