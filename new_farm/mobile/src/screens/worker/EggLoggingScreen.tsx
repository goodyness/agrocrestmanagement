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
  Layers,
  Building2,
  Lock,
  User,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react-native';
import { database } from '../../database';
import DailyEggLog from '../../database/models/DailyEggLog';
import Flock from '../../database/models/Flock';
import { networkSyncManager } from '../../sync/networkStatus';
import { SyncStatusBadge } from '../../components/SyncStatusBadge';
import { recordEggProduction } from '../../api/auth';

export const CRACK_REASONS = [
  'Cage Belt / Friction',
  'Pecking / Cannibalism',
  'Rough Collection / Handling',
  'Thin Shell / Calcium Deficiency',
  'Overcrowded Nest Box',
  'Transport / Movement',
  'Other',
];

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

export const EggLoggingScreen: React.FC<Props> = ({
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
  const [logDate, setLogDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [crates, setCrates] = useState<string>('0');
  const [singles, setSingles] = useState<string>('0');
  const [cracked, setCracked] = useState<string>('0');
  const [crackReason, setCrackReason] = useState<string>('Cage Belt / Friction');
  const [broken, setBroken] = useState<string>('0');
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

  // Derived calculation: 1 crate = 30 eggs
  const numCrates = parseInt(crates, 10) || 0;
  const numSingles = parseInt(singles, 10) || 0;
  const numCracked = parseInt(cracked, 10) || 0;
  const numBroken = parseInt(broken, 10) || 0;

  const totalGoodEggs = numCrates * 30 + numSingles;
  const totalAllEggs = totalGoodEggs + numCracked + numBroken;

  const currentFlock = availableFlocks?.find((f) => f.id === selectedFlockId);
  const currentBatchName = currentFlock ? currentFlock.batchName : flockName;

  const handleSave = async () => {
    if (totalAllEggs <= 0) {
      Alert.alert('Empty Entry', 'Please enter egg counts before saving.');
      return;
    }

    if (numSingles >= 30) {
      Alert.alert(
        'Validation Warning',
        `Loose singles must be less than 30 (30 eggs = 1 crate). Please convert ${numSingles} pieces into crates.`
      );
      return;
    }

    setSaving(true);
    try {
      // 1. If online and token provided, push through canonical REST endpoint
      let restSaved = false;
      if (token) {
        try {
          await recordEggProduction(
            {
              farm_id: farmId,
              flock_id: selectedFlockId,
              log_date: logDate,
              crates: numCrates,
              pieces: numSingles,
              cracked_pieces: numCracked,
              crack_reason: numCracked > 0 ? crackReason : undefined,
              notes: notes.trim() || undefined,
            },
            token
          );
          restSaved = true;
        } catch (restErr) {
          console.log('[EggLogging] REST write failed, falling back to WatermelonDB local:', restErr);
        }
      }

      // 2. Persist locally to WatermelonDB
      await database.write(async () => {
        await database.get<DailyEggLog>('daily_egg_logs').create((record) => {
          record.organizationId = organizationId;
          record.farmId = farmId;
          record.flockId = selectedFlockId;
          record.logDate = logDate;
          record.goodEggs = totalGoodEggs;
          record.crackedEggs = numCracked;
          record.crackReason = numCracked > 0 ? crackReason : undefined;
          record.brokenEggs = numBroken;
          record.totalEggs = totalAllEggs;
          record.cratesCount = numCrates;
          record.singleEggsCount = numSingles;
          record.authorId = authorId;
          record.notes = notes.trim() || undefined;
        });
      });

      // Attempt silent background sync
      networkSyncManager.triggerSync();

      Alert.alert(
        'Saved',
        restSaved
          ? 'Egg collection recorded & synchronized with farm admin!'
          : 'Egg collection saved to local device! Will sync automatically when connected.',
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
      {/* Top back bar if onBack provided */}
      {onBack && (
        <TouchableOpacity onPress={onBack} style={styles.backRow} activeOpacity={0.7}>
          <ArrowLeft size={16} color="#09090b" />
          <Text style={styles.backRowText}>Back to Dashboard</Text>
        </TouchableOpacity>
      )}

      <SyncStatusBadge />

      {/* Header Info */}
      <View style={styles.headerBlock}>
        <Text style={styles.title}>Egg Collection</Text>
        <Text style={styles.subtitle}>Daily production log for active laying birds</Text>

        {/* Locked Branch Indicator */}
        <View style={styles.branchLockBadge}>
          <Building2 size={13} color="#166534" />
          <Text style={styles.branchLockText}>
            Branch: <Text style={{ fontWeight: '800' }}>{farmName || 'Assigned Farm'}</Text>
          </Text>
          <Lock size={12} color="#15803d" />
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

      {/* Summary Banner */}
      <View style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>Total Eggs Collected</Text>
        <Text style={styles.summaryValue}>{totalAllEggs.toLocaleString()}</Text>
        <Text style={styles.summarySubtext}>
          {numCrates} Crates + {numSingles} Singles ({totalGoodEggs} Good Eggs)
        </Text>
        {numCracked > 0 && (
          <Text style={styles.summaryCrackedSubtext}>
            ⚠️ {numCracked} Cracked ({crackReason})
          </Text>
        )}
      </View>

      {/* Date Field */}
      <View style={styles.formSection}>
        <Text style={styles.fieldHeading}>Harvest Date</Text>
        <View style={styles.dateInputWrap}>
          <Calendar size={16} color="#71717a" />
          <TextInput
            style={styles.dateInput}
            value={logDate}
            onChangeText={setLogDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor="#a1a1aa"
          />
        </View>
      </View>

      {/* Crates & Singles Input */}
      <View style={styles.row}>
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Crates (30 pcs)</Text>
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            value={crates}
            onChangeText={setCrates}
            selectTextOnFocus
          />
        </View>
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Singles / Pieces (&lt;30)</Text>
          <TextInput
            style={[styles.input, numSingles >= 30 && { borderColor: '#ef4444', borderWidth: 2 }]}
            keyboardType="number-pad"
            value={singles}
            onChangeText={setSingles}
            selectTextOnFocus
          />
        </View>
      </View>

      {numSingles >= 30 && (
        <View style={styles.warningBox}>
          <AlertTriangle size={13} color="#b91c1c" />
          <Text style={styles.warningText}>
            Loose singles should be 0-29. 30 pieces make 1 full crate.
          </Text>
        </View>
      )}

      {/* Quality Breakdown: Cracked & Broken */}
      <View style={styles.row}>
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Cracked / Leaking</Text>
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            value={cracked}
            onChangeText={setCracked}
            selectTextOnFocus
          />
        </View>
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Broken / Rejected</Text>
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            value={broken}
            onChangeText={setBroken}
            selectTextOnFocus
          />
        </View>
      </View>

      {/* CONDITIONAL: Reason for Crack (Only rendered when cracked > 0) */}
      {numCracked > 0 && (
        <View style={styles.crackReasonBox}>
          <View style={styles.crackReasonHeader}>
            <AlertTriangle size={14} color="#b45309" />
            <Text style={styles.crackReasonHeading}>Reason for Crack *</Text>
          </View>
          <Text style={styles.crackReasonSub}>
            Help feed farm intelligence by specifying why {numCracked} egg(s) cracked:
          </Text>

          <View style={styles.chipGrid}>
            {CRACK_REASONS.map((r) => {
              const isSelected = crackReason === r;
              return (
                <TouchableOpacity
                  key={r}
                  style={[styles.reasonChip, isSelected && styles.reasonChipSelected]}
                  onPress={() => setCrackReason(r)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.reasonChipText, isSelected && styles.reasonChipTextSelected]}>
                    {r}
                  </Text>
                  {isSelected && <CheckCircle2 size={13} color="#ffffff" style={{ marginLeft: 4 }} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {/* Optional Note */}
      <Text style={styles.label}>Observation / Note (Optional)</Text>
      <TextInput
        style={[styles.input, styles.noteInput]}
        placeholder="e.g. Shell thickness good, clean nest boxes..."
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
          {saving ? 'RECORDING HARVEST...' : 'SAVE RECORD'}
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
    backgroundColor: '#dcfce7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 6,
  },
  branchLockText: {
    fontSize: 12,
    color: '#15803d',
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
    backgroundColor: '#15803d',
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 18,
    shadowColor: '#15803d',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  summaryLabel: { color: '#bbf7d0', fontSize: 12, textTransform: 'uppercase', fontWeight: '800', letterSpacing: 0.5 },
  summaryValue: { color: '#ffffff', fontSize: 40, fontWeight: '900', marginVertical: 4 },
  summarySubtext: { color: '#dcfce7', fontSize: 13, fontWeight: '600' },
  summaryCrackedSubtext: { color: '#fef08a', fontSize: 12, fontWeight: '700', marginTop: 4 },
  formSection: {
    marginBottom: 14,
  },
  dateInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dateInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#09090b',
  },
  row: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  inputGroup: { flex: 1 },
  label: { fontSize: 12, fontWeight: '700', color: '#52525b', marginBottom: 6 },
  input: {
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    padding: 14,
    fontSize: 22,
    fontWeight: 'bold',
    color: '#09090b',
    textAlign: 'center',
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    padding: 8,
    borderRadius: 8,
    marginBottom: 14,
  },
  warningText: {
    fontSize: 11,
    color: '#b91c1c',
    fontWeight: '600',
    flex: 1,
  },
  crackReasonBox: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  crackReasonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  crackReasonHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: '#92400e',
  },
  crackReasonSub: {
    fontSize: 11,
    color: '#b45309',
    marginBottom: 10,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  reasonChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#fcd34d',
  },
  reasonChipSelected: {
    backgroundColor: '#92400e',
    borderColor: '#92400e',
  },
  reasonChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#78350f',
  },
  reasonChipTextSelected: {
    color: '#ffffff',
  },
  noteInput: {
    fontSize: 14,
    fontWeight: 'normal',
    textAlign: 'left',
    marginBottom: 20,
    padding: 12,
  },
  saveBtn: {
    backgroundColor: '#09090b',
    paddingVertical: 18,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  btnDisabled: { backgroundColor: '#a1a1aa' },
  saveBtnText: { color: '#ffffff', fontSize: 16, fontWeight: '900', letterSpacing: 0.5 },
});
