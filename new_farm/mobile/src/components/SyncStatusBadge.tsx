import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { networkSyncManager } from '../sync/networkStatus';

export const SyncStatusBadge: React.FC = () => {
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncSuccess, setLastSyncSuccess] = useState<boolean | null>(null);

  useEffect(() => {
    const unsubscribe = networkSyncManager.subscribe((syncing, success) => {
      setIsSyncing(syncing);
      if (success !== undefined) {
        setLastSyncSuccess(success);
      }
    });
    return () => {
      unsubscribe();
    };
  }, []);

  const handleManualSync = () => {
    networkSyncManager.triggerSync();
  };

  if (isSyncing) {
    return (
      <View style={[styles.badge, styles.syncing]}>
        <ActivityIndicator size="small" color="#0284c7" />
        <Text style={[styles.text, { color: '#0284c7' }]}>Syncing with farm server...</Text>
      </View>
    );
  }

  // Bug 1.12 fix: null means no sync has ever been attempted — show neutral grey state
  if (lastSyncSuccess === null) {
    return (
      <TouchableOpacity onPress={handleManualSync} style={[styles.badge, styles.notSynced]}>
        <View style={[styles.dot, { backgroundColor: '#a1a1aa' }]} />
        <Text style={[styles.text, { color: '#71717a' }]}>Not yet synced — tap to sync</Text>
      </TouchableOpacity>
    );
  }

  if (lastSyncSuccess === false) {
    return (
      <TouchableOpacity onPress={handleManualSync} style={[styles.badge, styles.offline]}>
        <View style={[styles.dot, { backgroundColor: '#ea580c' }]} />
        <Text style={[styles.text, { color: '#c2410c' }]}>Saved on phone (Tap to retry sync)</Text>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity onPress={handleManualSync} style={[styles.badge, styles.synced]}>
      <View style={[styles.dot, { backgroundColor: '#16a34a' }]} />
      <Text style={[styles.text, { color: '#15803d' }]}>All synced to cloud</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginVertical: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  syncing: {
    backgroundColor: '#e0f2fe',
  },
  offline: {
    backgroundColor: '#ffedd5',
  },
  synced: {
    backgroundColor: '#dcfce7',
  },
  notSynced: {
    backgroundColor: '#f4f4f5',
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});
