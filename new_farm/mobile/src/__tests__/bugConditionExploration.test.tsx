/**
 * Bug Condition Exploration Tests — Regression Suite
 *
 * These tests document the ORIGINAL bug condition in the description and assert
 * the FIXED (correct) behavior in the expectations, since all 13 fixes are already
 * applied to the codebase. They serve as regression tests confirming each bug is resolved.
 *
 * Validates: Requirements 1.1, 1.2, 1.5, 1.6, 1.8, 1.12
 */

// IS_REACT_ACT_ENVIRONMENT must be set before any imports that use React
// (jest.setup.js sets this, but also set it here for safety)
// @ts-ignore
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// ---------------------------------------------------------------------------
// Global mocks — declared before any imports that touch these modules.
// Paths are relative to THIS file (src/__tests__/).
// ---------------------------------------------------------------------------

jest.mock('../api/auth', () => ({
  loginUser: jest.fn(),
  loadAuthSession: jest.fn(),
  saveAuthSession: jest.fn(),
  getApiBaseUrl: jest.fn(() => 'http://localhost:8000'),
  setApiBaseUrl: jest.fn(),
  getFarmSetupStatus: jest.fn(),
  getFarmBranches: jest.fn(),
  getEnrolledWorkers: jest.fn(),
  getBatches: jest.fn(),
  fetchWithTimeout: jest.fn(),
  NIGERIAN_STATES: ['Lagos', 'Ogun', 'Oyo'],
}));

jest.mock('../database', () => ({
  database: {
    get: jest.fn(() => ({
      query: jest.fn(() => ({
        fetch: jest.fn(() => Promise.resolve([])),
        observe: jest.fn(() => ({
          subscribe: jest.fn((cb: (flocks: any[]) => void) => {
            cb([]);
            return { unsubscribe: jest.fn() };
          }),
        })),
      })),
    })),
  },
}));

jest.mock('../sync/networkStatus', () => ({
  networkSyncManager: {
    init: jest.fn(),
    subscribe: jest.fn(() => jest.fn()),
    triggerSync: jest.fn(() => Promise.resolve(false)),
    setOnAuthExpired: jest.fn(),
  },
}));

jest.mock('@nozbe/watermelondb/sync', () => ({
  synchronize: jest.fn(),
}));

jest.mock('expo-constants', () => ({
  default: {
    expoConfig: { hostUri: null },
    experienceUrl: null,
  },
}));

jest.mock('react-native-safe-area-context', () => {
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children, ...props }: any) =>
      require('react').createElement(View, props, children),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

jest.mock('lucide-react-native', () => {
  return new Proxy(
    {},
    {
      get: (_: any, name: string) => {
        const C = () => null;
        C.displayName = String(name);
        return C;
      },
    }
  );
});

// ---------------------------------------------------------------------------
// Real imports (after mocks are registered)
// ---------------------------------------------------------------------------

import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { LoginScreen } from '../screens/auth/LoginScreen';
import { SyncStatusBadge } from '../components/SyncStatusBadge';
import { WorkerDashboard } from '../screens/worker/WorkerDashboard';
import { syncWithServer } from '../sync/syncEngine';
import { synchronize } from '@nozbe/watermelondb/sync';
import { database } from '../database';

import * as authApi from '../api/auth';
import { networkSyncManager } from '../sync/networkStatus';
import NetInfo from '@react-native-community/netinfo';

// ============================================================================
// Bug 1.1 — Offline Login Fallback
// ============================================================================

describe('Bug 1.1: network error triggers offline session restore via loadAuthSession', () => {
  /**
   * Original bug: The catch block in handleLogin called setError(err.message)
   * directly without ever calling loadAuthSession(). Users were locked out on
   * poor network even when a valid cached session existed.
   *
   * Fixed behavior: Network errors trigger loadAuthSession(); on matching email
   * the app shows an Offline Mode alert and calls onLoginSuccess with the profile.
   */

  const cachedProfile = {
    access_token: 'cached-token',
    token_type: 'bearer',
    user_id: 'u1',
    email: 'worker@farm.ng',
    full_name: 'Test Worker',
    role: 'worker',
    is_verified: true,
    redirect_path: '/worker',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (authApi.loginUser as jest.Mock).mockRejectedValue(
      new Error('Network request failed')
    );
    (authApi.loadAuthSession as jest.Mock).mockResolvedValue(cachedProfile);
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _msg, buttons) => {
      // Immediately invoke the "Continue Offline" button callback
      buttons?.[0]?.onPress?.();
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('calls loadAuthSession and invokes onLoginSuccess with the cached profile', async () => {
    const onLoginSuccess = jest.fn();
    await render(
      <LoginScreen
        onLoginSuccess={onLoginSuccess}
        onNavigateToRegister={jest.fn()}
        onNavigateToForgotPassword={jest.fn()}
        onNavigateToVerifyOtp={jest.fn()}
      />
    );

    const emailInput = screen.getByPlaceholderText('your.email@farm.ng');
    fireEvent.changeText(emailInput, 'worker@farm.ng');

    // Find password field by its role or placeholder
    const passwordInput = screen.getByPlaceholderText('••••••••');
    fireEvent.changeText(passwordInput, 'password123');

    fireEvent.press(screen.getByText('Sign In'));

    await waitFor(() => {
      expect(authApi.loadAuthSession).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(onLoginSuccess).toHaveBeenCalledWith(cachedProfile);
    });
  });
});

// ============================================================================
// Bug 1.2 — FarmAdminDashboard infinite spinner
// ============================================================================

describe('Bug 1.2: loading state clears to false even when all HTTP helpers reject', () => {
  /**
   * Original bug: loadData() had no finally block. When all four HTTP helpers
   * threw, setLoading(false) was never called — the ActivityIndicator spinner
   * was permanent.
   *
   * Fixed behavior: The finally block always calls setLoading(false), so the
   * dashboard content (or offline state) is rendered after the API calls settle.
   */

  const profile = {
    access_token: 'test-token',
    token_type: 'bearer',
    user_id: 'u1',
    email: 'admin@farm.ng',
    full_name: 'Admin User',
    role: 'farm_admin',
    is_verified: true,
    redirect_path: '/admin',
    organization_id: 'org1',
    farm_id: 'farm1',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    const networkErr = new Error('Network request failed');
    (authApi.getFarmSetupStatus as jest.Mock).mockRejectedValue(networkErr);
    (authApi.getFarmBranches as jest.Mock).mockRejectedValue(networkErr);
    (authApi.getEnrolledWorkers as jest.Mock).mockRejectedValue(networkErr);
    (authApi.getBatches as jest.Mock).mockRejectedValue(networkErr);
    (authApi.fetchWithTimeout as jest.Mock).mockRejectedValue(networkErr);

    (database.get as jest.Mock).mockReturnValue({
      query: () => ({
        fetch: () => Promise.resolve([]),
        observe: () => ({
          subscribe: (cb: any) => { cb([]); return { unsubscribe: jest.fn() }; },
        }),
      }),
    });
  });

  it('renders past the loading gate after all API calls reject (loading clears to false)', async () => {
    const { FarmAdminDashboard } = await import(
      '../screens/admin/FarmAdminDashboard'
    );

    await act(async () => {
      await render(
        <FarmAdminDashboard profile={profile} onLogout={jest.fn()} />
      );
    });

    // "Farm Admin" appears in the header — only visible once loading === false
    await waitFor(
      () => {
        expect(screen.queryByText('Farm Admin')).not.toBeNull();
      },
      { timeout: 5000 }
    );
  });
});

// ============================================================================
// Bug 1.5 — 401 AUTH_EXPIRED propagation (pure unit test for syncEngine.ts)
// ============================================================================

describe('Bug 1.5: syncWithServer throws AuthExpiredError with code AUTH_EXPIRED when server returns 401', () => {
  /**
   * Original bug: A 401 response was caught by the generic `if (!response.ok)`
   * branch which threw an ordinary Error caught by the outer try/catch and
   * returned { success: false }. No AUTH_EXPIRED code was ever propagated to
   * NetworkSyncManager, so the app silently failed.
   *
   * Fixed behavior: 401 throws an AuthExpiredError with .code === 'AUTH_EXPIRED'
   * which is re-thrown by the outer catch, allowing NetworkSyncManager to fire
   * the re-login callback.
   */

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects with an error whose code is AUTH_EXPIRED on a 401 pull response', async () => {
    const mockSynchronize = synchronize as jest.Mock;

    mockSynchronize.mockImplementation(async ({ pullChanges }: any) => {
      jest.spyOn(global, 'fetch').mockResolvedValueOnce({
        status: 401,
        ok: false,
        text: async () => 'Unauthorized',
        json: async () => ({}),
      } as Response);

      await pullChanges({ lastPulledAt: null, schemaVersion: 1 });
    });

    await expect(
      syncWithServer('expired-token', 'http://localhost:8000')
    ).rejects.toMatchObject({ code: 'AUTH_EXPIRED' });

    jest.restoreAllMocks();
  });

  it('throws instead of returning { success: false } — the error propagates', async () => {
    const mockSynchronize = synchronize as jest.Mock;

    mockSynchronize.mockImplementation(async ({ pullChanges }: any) => {
      jest.spyOn(global, 'fetch').mockResolvedValueOnce({
        status: 401,
        ok: false,
        text: async () => 'Unauthorized',
        json: async () => ({}),
      } as Response);
      await pullChanges({ lastPulledAt: null, schemaVersion: 1 });
    });

    let result: any;
    let threw = false;
    try {
      result = await syncWithServer('expired-token', 'http://localhost:8000');
    } catch (e) {
      threw = true;
    } finally {
      jest.restoreAllMocks();
    }

    expect(threw).toBe(true);
    expect(result).toBeUndefined();
  });
});

// ============================================================================
// Bug 1.6 — NetInfo listener deduplication
// ============================================================================

describe('Bug 1.6: calling init() twice registers only one NetInfo listener', () => {
  /**
   * Original bug: Each init() call added a new NetInfo.addEventListener listener
   * but the returned unsubscribe function was discarded. Calling init() twice
   * (e.g. after re-login) stacked two listeners — both fired on every network
   * change, causing duplicate background syncs.
   *
   * Fixed behavior: init() stores the unsubscribe handle and calls it before
   * registering a fresh listener, so exactly one listener is active at a time.
   */

  beforeEach(() => {
    jest.clearAllMocks();
    (NetInfo.fetch as jest.Mock).mockResolvedValue({
      isConnected: false,
      isInternetReachable: false,
    });
  });

  it('calls the first unsubscribe before registering the second listener', () => {
    const callOrder: string[] = [];

    const firstUnsub = jest.fn(() => callOrder.push('unsub-1'));
    const secondUnsub = jest.fn(() => callOrder.push('unsub-2'));
    let addCount = 0;

    (NetInfo.addEventListener as jest.Mock).mockImplementation(() => {
      addCount++;
      callOrder.push(`addListener-${addCount}`);
      return addCount === 1 ? firstUnsub : secondUnsub;
    });

    jest.isolateModules(() => {
      const mod = require('../sync/networkStatus');
      const manager = mod.networkSyncManager;
      // Prevent actual DB/sync calls during init
      jest.spyOn(manager, 'triggerSync').mockResolvedValue(false);

      manager.init('token-a');
      manager.init('token-b');

      // addListener-1 should appear before unsub-1, and unsub-1 before addListener-2
      const add1Idx = callOrder.indexOf('addListener-1');
      const unsub1Idx = callOrder.indexOf('unsub-1');
      const add2Idx = callOrder.indexOf('addListener-2');

      expect(add1Idx).toBeGreaterThanOrEqual(0);
      expect(add2Idx).toBeGreaterThanOrEqual(0);

      // The key assertion: first unsubscribe happens BEFORE the second addEventListener
      expect(unsub1Idx).toBeGreaterThanOrEqual(0);
      expect(unsub1Idx).toBeLessThan(add2Idx);
      expect(addCount).toBe(2);
    });
  });
});

// ============================================================================
// Bug 1.8 — No hardcoded demo flock ID
// ============================================================================

describe('Bug 1.8: WorkerDashboard shows empty state and disables action cards when activeFlocks is empty', () => {
  /**
   * Original bug: When activeFlocks was empty, WorkerDashboard used
   * effectiveFlockId = 'demo-flock-batch-001' as a fallback, causing egg and
   * mortality logs to be recorded against a non-existent flock ID.
   *
   * Fixed behavior: Empty flocks → show "No Batches Available Offline" card;
   * action cards are disabled; no hardcoded demo flock ID exists anywhere.
   */

  beforeEach(() => {
    jest.clearAllMocks();

    (database.get as jest.Mock).mockReturnValue({
      query: () => ({
        observe: () => ({
          subscribe: (cb: any) => {
            cb([]); // empty flocks
            return { unsubscribe: jest.fn() };
          },
        }),
        fetch: () => Promise.resolve([]),
      }),
    });

    (networkSyncManager.triggerSync as jest.Mock).mockResolvedValue(false);
    (networkSyncManager.subscribe as jest.Mock).mockReturnValue(jest.fn());
  });

  it('shows "No Batches Available Offline" when activeFlocks is empty', async () => {
    await act(async () => {
      await render(
        <WorkerDashboard
          workerName="Test Worker"
          organizationId="org1"
          farmId="farm1"
          onLogout={jest.fn()}
        />
      );
    });

    await waitFor(() => {
      expect(screen.getByText('No Batches Available Offline')).toBeTruthy();
    });
  });

  it('does NOT contain the demo flock ID in the component tree', async () => {
    const { toJSON } = await render(
      <WorkerDashboard
        workerName="Test Worker"
        organizationId="org1"
        farmId="farm1"
        onLogout={jest.fn()}
      />
    );

    await act(async () => {});

    const rendered = JSON.stringify(toJSON());
    expect(rendered).not.toContain('demo-flock-batch-001');
  });
});

// ============================================================================
// Bug 1.12 — SyncStatusBadge false initial green state
// ============================================================================

describe('Bug 1.12: SyncStatusBadge shows grey neutral badge on first render when no sync has occurred', () => {
  /**
   * Original bug: lastSyncSuccess was initialised as null, but the component
   * fell through to the final return branch (green "All synced to cloud") for
   * any non-false value. On first render — before any sync — users saw a
   * misleading green "All synced" badge.
   *
   * Fixed behavior:
   *   null  → grey "Not yet synced — tap to sync"
   *   false → orange "Saved on phone (Tap to retry sync)"
   *   true  → green "All synced to cloud"
   */

  beforeEach(() => {
    jest.clearAllMocks();
    // subscribe never fires — lastSyncSuccess stays null
    (networkSyncManager.subscribe as jest.Mock).mockReturnValue(jest.fn());
  });

  it('shows "Not yet synced — tap to sync" on first render (lastSyncSuccess === null)', async () => {
    await render(<SyncStatusBadge />);
    expect(screen.getByText('Not yet synced — tap to sync')).toBeTruthy();
  });

  it('does NOT show "All synced to cloud" when no sync has occurred', async () => {
    await render(<SyncStatusBadge />);
    expect(screen.queryByText('All synced to cloud')).toBeNull();
  });

  it('shows "All synced to cloud" only after a successful sync event fires', async () => {
    let subscriberCb: ((syncing: boolean, success?: boolean) => void) | null = null;

    (networkSyncManager.subscribe as jest.Mock).mockImplementation((cb: any) => {
      subscriberCb = cb;
      return jest.fn();
    });

    await render(<SyncStatusBadge />);

    // Initially: grey (not yet synced)
    expect(screen.getByText('Not yet synced — tap to sync')).toBeTruthy();
    expect(screen.queryByText('All synced to cloud')).toBeNull();

    // Simulate a successful sync completing
    await act(async () => {
      subscriberCb?.(false, true); // isSyncing=false, success=true
    });

    expect(screen.getByText('All synced to cloud')).toBeTruthy();
    expect(screen.queryByText('Not yet synced — tap to sync')).toBeNull();
  });
});
