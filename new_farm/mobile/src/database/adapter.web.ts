import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';
import { schema } from './schema';

export function createDatabaseAdapter() {
  return new LokiJSAdapter({
    schema,
    useWebWorker: false,
    useIncrementalIndexedDB: true,
    onSetUpError: (error) => {
      console.warn('[WatermelonDB Web LokiJS Adapter Error]:', error);
    },
  });
}
