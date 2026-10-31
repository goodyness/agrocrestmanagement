// adapter.ts — SAFE FALLBACK for environments where Metro platform-specific
// resolution does not find adapter.native.ts or adapter.ios.ts.
//
// Metro resolution order on device:
//   1. adapter.ios.ts   (iOS — SQLite JSI on native build, LokiJS on Expo Go)
//   2. adapter.native.ts (Android — always LokiJS; WMDatabaseBridge not available in Expo Go)
//   3. adapter.ts       (web / Jest / monorepo fallback — THIS FILE)
//
// This file is intentionally self-contained rather than re-exporting adapter.web.ts,
// so that changes to the web adapter cannot accidentally affect this fallback.
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';
import { schema } from './schema';

export function createDatabaseAdapter() {
  console.log('[DB Adapter] Fallback adapter.ts — using LokiJS (web/test environment)');
  return new LokiJSAdapter({
    schema,
    useWebWorker: false,
    useIncrementalIndexedDB: true,
    onSetUpError: (error: Error) => {
      console.warn('[WatermelonDB Fallback LokiJS Adapter Error]:', error);
    },
  });
}
