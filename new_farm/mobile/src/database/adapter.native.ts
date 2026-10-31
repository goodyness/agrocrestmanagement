import Constants, { ExecutionEnvironment } from 'expo-constants';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';
import { schema } from './schema';

// We deliberately avoid importing SQLiteAdapter at all in this file.
// WatermelonDB's SQLite adapter calls NativeModules.WMDatabaseBridge.initializeJSI()
// at construction time. In Expo Go on Android, WMDatabaseBridge is null and this crashes.
//
// Instead we use Metro's platform-specific file resolution:
//   adapter.native.ts  → loaded for both iOS and Android
//   adapter.ios.ts     → loaded for iOS only (overrides adapter.native.ts)
//
// iOS uses the SQLite adapter via adapter.ios.ts.
// Android (Expo Go) falls through to this file and always uses LokiJS.

export function createDatabaseAdapter() {
  const execEnv = Constants.executionEnvironment;
  console.log(`[DB Adapter] Android/LokiJS — executionEnvironment="${execEnv}"`);

  return new LokiJSAdapter({
    schema,
    useWebWorker: false,
    useIncrementalIndexedDB: true,
    onSetUpError: (error: Error) => {
      console.warn('[WatermelonDB LokiJS Adapter Error]:', error);
    },
  });
}
