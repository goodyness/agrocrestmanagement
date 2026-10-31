import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  PanResponder,
} from 'react-native';
import {
  Building2,
  Lock,
  User,
  Layers,
  ArrowLeft,
  Wheat,
  CheckCircle2,
} from 'lucide-react-native';
import { database } from '../../database';
import DailyFeedLog from '../../database/models/DailyFeedLog';
import Flock from '../../database/models/Flock';
import { networkSyncManager } from '../../sync/networkStatus';
import { SyncStatusBadge } from '../../components/SyncStatusBadge';

interface Props {
  flockId: string;
  flockName: string;
  farmId: string;
  farmName?: string;
  organizationId: string;
  authorId?: string;
  authorName?: string;
  availableFlocks?: Flock[];
  token?: string;
  onSuccess?: () => void;
  onBack?: () => void;
}

const FEED_TYPES = [
  'Layers Mash (25kg)',
  'Broiler Starter (25kg)',
  'Broiler Finisher (25kg)',
  'Growers Mash (25kg)',
  'Chick Mash (25kg)',
  'Custom Concentrate',
];

export const FeedLoggingScreen: React.FC<Props> = ({
  flockId,
  flockName,
  farmId,
  farmName,
  organizationId,
  authorId,
  authorName,
  availableFlocks,
  token,
  onSuccess,
  onBack,
}) => {
  const [selectedFlockId, setSelectedFlockId] = useState<string>(flockId);
  const [bags, setBags] = useState<string>('1');
  const [selectedFeedType, setSelectedFeedType] = useState<string>('Layers Mash (25kg)');
  const [notes, setNotes] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);

  // Edge Swipe-Back gesture handler
  const panResponder = useMemo(() => {
    return PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        return evt.nativeEvent.pageX < 45 && gestureState.dx > 25 && Math.abs(gestureState.dy) < 30;
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx > 60 && Math.abs(gestureState.vy) < 1.5) {
          if (onBack) onBack();
        }
      },
    });
  }, [onBack]);

  const numBags = parseFloat(bags) || 0;
  const kgEstimated = numBags * 25; // standard 25kg bag

  const currentFlock = availableFlocks?.find((f) => f.id === selectedFlockId);
  const currentBatchName = currentFlock ? currentFlock.batchName : flockName;

  const handleSave = async () => {
    if (numBags <= 0) {
      Alert.alert('Empty Entry', 'Please enter a valid number of bags dispensed.');
      return;
    }

    setSaving(true);
    try {
      const todayStr = new Date().toISOString().slice(0, 10);

      await database.write(async () => {
        await database.get<DailyFeedLog>('daily_feed_logs').create((record) => {
          record.organizationId = organizationId;
          record.farmId = farmId;
          record.flockId = selectedFlockId;
          record.logDate = todayStr;
          record.feedName = selectedFeedType;
          record.bagsUsed = numBags;
          record.kgUsed = kgEstimated;
          record.notes = notes.trim() || undefined;
        });
      });

      // Background silent sync
      networkSyncManager.triggerSync();

      Alert.alert(
        'Saved Offline',
        `${numBags} bag(s) (${kgEstimated}kg) recorded for ${currentBatchName}.`,
        [{ text: 'OK', onPress: onSuccess }]
      );
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      <ScrollView contentContainerStyle={styles.content}>
      {onBack && (
        <TouchableOpacity onPress={onBack} style={styles.backRow} activeOpacity={0.7}>
          <ArrowLeft size={16} color="#09090b" />
          <Text style={styles.backRowText}>Back to Dashboard</Text>
        </TouchableOpacity>
      )}

      <SyncStatusBadge />

      <View style={styles.headerBlock}>
        <Text style={styles.title}>Record Feed Intake</Text>
        <Text style={styles.subtitle}>Daily feed dispensed and mash distribution</Text>

        {/* Locked Branch Indicator */}
        <View style={styles.branchLockBadge}>
          <Building2 size={13} color="#92400e" />
          <Text style={styles.branchLockText}>
            Branch: <Text style={{ fontWeight: '800' }}>{farmName || 'Assigned Farm'}</Text>
          </Text>
          <Lock size={12} color="#b45309" />
        </View>

        {/* Worker Author Indicator */}
        {authorName && (
          <View style={styles.authorBadge}>
            <User size={12} color="#475569" />
            <Text style={styles.authorText}>
              Recorded By: <Text style={{ fontWeight: '700', color: '#09090b' }}>{authorName}</Text>
            </Text>
          </View>
        )}
      </View>

      {/* Batch Selector if multiple flocks available */}
      {availableFlocks && availableFlocks.length > 1 ? (
        <View style={styles.batchSelectorContainer}>
          <Text style={styles.fieldHeading}>Select Batch *</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.batchChipScroll}>
            {availableFlocks.map((flock) => {
              const isSelected = flock.id === selectedFlockId;
              return (
                <TouchableOpacity
                  key={flock.id}
                  style={[styles.batchChip, isSelected && styles.batchChipActive]}
                  onPress={() => setSelectedFlockId(flock.id)}
                  activeOpacity={0.7}
                >
                  <Layers size={13} color={isSelected ? '#ffffff' : '#09090b'} />
                  <Text style={[styles.batchChipText, isSelected && styles.batchChipTextActive]}>
                    {flock.batchName} ({flock.currentCount} birds)
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      ) : (
        <View style={styles.singleBatchBanner}>
          <Layers size={15} color="#09090b" />
          <Text style={styles.singleBatchText}>Batch: {currentBatchName}</Text>
        </View>
      )}

      {/* Bags Input */}
      <View style={styles.summaryCard}>
        <Wheat size={24} color="#fef08a" style={{ marginBottom: 4 }} />
        <Text style={styles.summaryLabel}>Bags Dispensed (25kg standard)</Text>
        <TextInput
          style={styles.bagsInput}
          keyboardType="decimal-pad"
          value={bags}
          onChangeText={setBags}
          selectTextOnFocus
        />
        <Text style={styles.summarySubtext}>≈ {kgEstimated.toLocaleString()} kg Total Weight</Text>
      </View>

      {/* Feed Type Chips */}
      <Text style={styles.sectionHeader}>Feed Type / Formulation</Text>
      <View style={styles.chipContainer}>
        {FEED_TYPES.map((type) => {
          const isSelected = selectedFeedType === type;
          return (
            <TouchableOpacity
              key={type}
              style={[styles.chip, isSelected && styles.chipActive]}
              onPress={() => setSelectedFeedType(type)}
              activeOpacity={0.7}
            >
              <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                {type}
              </Text>
              {isSelected && <CheckCircle2 size={13} color="#ffffff" style={{ marginLeft: 4 }} />}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Notes */}
      <Text style={styles.label}>Notes / Quality (Optional)</Text>
      <TextInput
        style={[styles.input, styles.noteInput]}
        placeholder="e.g. Morning distribution, clean feeding troughs"
        placeholderTextColor="#a1a1aa"
        value={notes}
        onChangeText={setNotes}
      />

      {/* Save Button */}
      <TouchableOpacity
        style={[styles.saveBtn, saving && styles.btnDisabled]}
        onPress={handleSave}
        disabled={saving}
      >
        <Text style={styles.saveBtnText}>
          {saving ? 'RECORDING FEED...' : 'SAVE FEED RECORD'}
        </Text>
      </TouchableOpacity>
    </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fafafa' },
  content: { padding: 16, paddingBottom: 40 },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  backRowText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#09090b',
  },
  headerBlock: {
    marginBottom: 16,
  },
  title: { fontSize: 24, fontWeight: '900', color: '#09090b' },
  subtitle: { fontSize: 13, color: '#71717a', marginTop: 2, marginBottom: 10 },
  branchLockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fef3c7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 6,
  },
  branchLockText: {
    fontSize: 12,
    color: '#92400e',
    fontWeight: '600',
  },
  authorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f4f4f5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  authorText: {
    fontSize: 11,
    color: '#52525b',
  },
  fieldHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: '#3f3f46',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  batchSelectorContainer: {
    marginBottom: 16,
  },
  batchChipScroll: {
    flexDirection: 'row',
    gap: 8,
  },
  batchChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    marginRight: 8,
  },
  batchChipActive: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  batchChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#09090b',
  },
  batchChipTextActive: {
    color: '#ffffff',
  },
  singleBatchBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f4f4f5',
    padding: 10,
    borderRadius: 10,
    marginBottom: 16,
  },
  singleBatchText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#09090b',
  },
  summaryCard: {
    backgroundColor: '#b45309',
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#b45309',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  summaryLabel: { color: '#fef08a', fontSize: 12, textTransform: 'uppercase', fontWeight: '800', letterSpacing: 0.5 },
  bagsInput: {
    fontSize: 44,
    fontWeight: '900',
    color: '#ffffff',
    textAlign: 'center',
    minWidth: 100,
    paddingVertical: 4,
    marginVertical: 4,
    borderBottomWidth: 2,
    borderBottomColor: '#fde68a',
  },
  summarySubtext: { color: '#fef3c7', fontSize: 13, fontWeight: '600' },
  sectionHeader: { fontSize: 13, fontWeight: '800', color: '#3f3f46', marginBottom: 10, marginTop: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  chipContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
  },
  chipActive: {
    backgroundColor: '#b45309',
    borderColor: '#b45309',
  },
  chipText: { fontSize: 13, color: '#3f3f46', fontWeight: '700' },
  chipTextActive: { color: '#ffffff' },
  label: { fontSize: 12, fontWeight: '700', color: '#52525b', marginBottom: 6 },
  input: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    color: '#09090b',
  },
  noteInput: { minHeight: 60, textAlignVertical: 'top', marginBottom: 24 },
  saveBtn: {
    backgroundColor: '#b45309',
    paddingVertical: 18,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: '#b45309',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  btnDisabled: { backgroundColor: '#a1a1aa' },
  saveBtnText: { color: '#ffffff', fontSize: 16, fontWeight: '900', letterSpacing: 0.5 },
});
