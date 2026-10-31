import { synchronize } from '@nozbe/watermelondb/sync';
import { database } from '../database';

export interface SyncResult {
  success: boolean;
  error?: string;
  timestamp?: number;
}

export class AuthExpiredError extends Error {
  code = 'AUTH_EXPIRED';
  constructor() {
    super('AUTH_EXPIRED: JWT token is no longer valid');
    this.name = 'AuthExpiredError';
  }
}

/**
 * Triggers full bidirectional synchronization between local WatermelonDB and FastAPI backend.
 * Uses client-generated UUIDs and idempotent transactions to guarantee zero duplicate records.
 *
 * Throws AuthExpiredError (code: 'AUTH_EXPIRED') when the server returns HTTP 401 so
 * NetworkSyncManager can surface a re-login prompt instead of silently failing.
 */
export async function syncWithServer(authToken: string, apiBaseUrl: string): Promise<SyncResult> {
  try {
    await synchronize({
      database,
      pullChanges: async ({ lastPulledAt, schemaVersion }) => {
        const queryParam = lastPulledAt ? `last_pulled_at=${lastPulledAt}` : 'last_pulled_at=0';
        const url = `${apiBaseUrl}/api/v1/sync/pull?${queryParam}&schema_version=${schemaVersion}`;

        const response = await fetch(url, {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
            'Authorization': `Bearer ${authToken}`,
          },
        });

        // 401 = expired/invalid JWT — surface specifically so the app can prompt re-login
        if (response.status === 401) {
          throw new AuthExpiredError();
        }

        if (!response.ok) {
          const errBody = await response.text();
          throw new Error(`Pull failed (${response.status}): ${errBody}`);
        }

        const { changes, timestamp } = await response.json();

        // Filter out collections that are not registered in the mobile WatermelonDB schema
        // (e.g. backend sends 'customers' and 'sales', which are managed via REST / PeopleScreen)
        const sanitizedChanges: Record<string, any> = {};
        for (const [table, tableChanges] of Object.entries(changes || {})) {
          try {
            database.get(table as any);
            sanitizedChanges[table] = tableChanges;
          } catch {
            // Table is not part of mobile offline database; safely skip without noisy console warnings
          }
        }

        return { changes: sanitizedChanges, timestamp };
      },
      pushChanges: async ({ changes, lastPulledAt }) => {
        const url = `${apiBaseUrl}/api/v1/sync/push`;

        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Authorization': `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            changes,
            last_pulled_at: lastPulledAt,
          }),
        });

        // 401 = expired/invalid JWT
        if (response.status === 401) {
          throw new AuthExpiredError();
        }

        if (!response.ok) {
          const errBody = await response.text();
          throw new Error(`Push failed (${response.status}): ${errBody}`);
        }
      },
    });

    return { success: true, timestamp: Date.now() };
  } catch (error: any) {
    // Re-throw AUTH_EXPIRED so NetworkSyncManager can handle it — do NOT swallow it
    if (error?.code === 'AUTH_EXPIRED' || error instanceof AuthExpiredError) {
      throw error;
    }
    console.warn('[SYNC ENGINE] Background sync failed (offline or network error):', error.message);
    return { success: false, error: error.message };
  }
}
