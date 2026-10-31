import Constants, { ExecutionEnvironment } from 'expo-constants';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';
import SQLiteAdapter from '@nozbe/watermelondb/adapters/sqlite';
import { schema } from './schema';

// iOS only. Metro resolves adapter.ios.ts before adapter.native.ts on iOS,
// so this file handles iOS and adapter.native.ts handles Android.
// iOS Expo Go works fine with JSI; Android does not — WMDatabaseBridge is null there.

export function createDatabaseAdapter() {
  const execEnv = Constants.executionEnvironment;
  const isExpoGo = execEnv === ExecutionEnvironment.StoreClient;

  console.log(`[DB Adapter] iOS — executionEnvironment="${execEnv}" → ${isExpoGo ? 'LokiJS' : 'SQLite JSI'}`);

  if (isExpoGo) {
    return new LokiJSAdapter({
      schema,
      useWebWorker: false,
      useIncrementalIndexedDB: true,
      onSetUpError: (error: Error) => {
        console.warn('[WatermelonDB LokiJS Adapter Error]:', error);
      },
    });
  }

  return new SQLiteAdapter({
    schema,
    jsi: true,
    onSetUpError: (error: Error) => {
      console.error('[WatermelonDB SQLite Adapter Error]:', error);
    },
  });
}
