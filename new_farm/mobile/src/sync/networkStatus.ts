import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { syncWithServer } from './syncEngine';
import { getApiBaseUrl, syncOfflineCareLogs } from '../api/auth';

type SyncCallback = (isSyncing: boolean, success?: boolean) => void;

class NetworkSyncManager {
  private isOnline: boolean = false;
  private isSyncing: boolean = false;
  private authToken: string | null = null;
  private apiBaseUrl: string = getApiBaseUrl();
  private listeners: Set<SyncCallback> = new Set();

  // Bug 1.6 fix: store the NetInfo unsubscribe so we can remove it before re-registering
  private netInfoUnsubscribe: (() => void) | null = null;

  // Bug 1.5 fix: callback fired when backend returns 401 (expired JWT)
  private onAuthExpiredCallback: (() => void) | null = null;

  public setOnAuthExpired(cb: () => void): void {
    this.onAuthExpiredCallback = cb;
  }

  public init(authToken: string, apiBaseUrl?: string) {
    this.authToken = authToken;
    this.apiBaseUrl = apiBaseUrl || getApiBaseUrl();

    // Bug 1.6 fix: remove previous NetInfo listener before adding a new one
    if (this.netInfoUnsubscribe) {
      this.netInfoUnsubscribe();
      this.netInfoUnsubscribe = null;
    }

    // Trigger immediate sync on launch / login
    this.triggerSync();

    // Check current network status and sync if reachable
    NetInfo.fetch().then((state: NetInfoState) => {
      this.isOnline = Boolean(state.isConnected && state.isInternetReachable);
      if (this.isOnline) {
        this.triggerSync();
      }
    });

    // Listen to network transitions — store unsubscribe handle
    this.netInfoUnsubscribe = NetInfo.addEventListener((state: NetInfoState) => {
      const nowOnline = Boolean(state.isConnected && state.isInternetReachable);

      // If we just came back online from being offline
      if (!this.isOnline && nowOnline) {
        console.log('[NET SYNC] Reconnected to internet. Triggering silent background sync...');
        this.triggerSync();
      }
      this.isOnline = nowOnline;
    });
  }

  public subscribe(cb: SyncCallback) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  public async triggerSync(): Promise<boolean> {
    if (!this.authToken || this.isSyncing) {
      return false;
    }

    this.isSyncing = true;
    this.notifyListeners(true);

    try {
      const res = await syncWithServer(this.authToken, this.apiBaseUrl);
      // Also flush any pending offline care routine logs
      try {
        await syncOfflineCareLogs(this.authToken);
      } catch (careSyncErr) {
        console.warn('[NET SYNC] Could not flush offline care logs:', careSyncErr);
      }
      this.isSyncing = false;
      this.notifyListeners(false, res.success);
      return res.success;
    } catch (err: any) {
      // Bug 1.5 fix: AUTH_EXPIRED is re-thrown by syncEngine — catch it here and
      // fire the onAuthExpired callback so App.tsx can navigate to login
      this.isSyncing = false;
      this.notifyListeners(false, false);
      if (err?.code === 'AUTH_EXPIRED') {
        console.warn('[NET SYNC] JWT expired — triggering re-authentication');
        this.onAuthExpiredCallback?.();
      }
      return false;
    }
  }

  private notifyListeners(isSyncing: boolean, success?: boolean) {
    this.listeners.forEach((cb) => cb(isSyncing, success));
  }
}

export const networkSyncManager = new NetworkSyncManager();
