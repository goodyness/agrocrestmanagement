import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  Image,
  ActivityIndicator,
  PanResponder,
} from 'react-native';
import {
  Building2,
  Lock,
  User,
  Layers,
  ArrowLeft,
  Camera,
  Upload,
  X,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { database } from '../../database';
import MortalityLog from '../../database/models/MortalityLog';
import Flock from '../../database/models/Flock';
import { networkSyncManager } from '../../sync/networkStatus';
import { SyncStatusBadge } from '../../components/SyncStatusBadge';
import {
  recordBatchMortality,
  getMortalityUploadSetting,
  uploadMortalityPhotoMobile,
} from '../../api/auth';
import { compressEvidencePhoto } from '../../services/imageCompressor';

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

interface CauseOption {
  label: string;
  value: string;
  description: string;
}

const MORTALITY_CAUSE_OPTIONS: CauseOption[] = [
  { label: 'Natural / Weakness / Stunt', value: 'Natural / Weakness / Stunt', description: 'Early stage loss or unthrifty DOC' },
  { label: 'Heat / Weather Stress', value: 'Heat / Weather Stress', description: 'High temperatures, panting, or suffocation' },
  { label: 'Disease (General)', value: 'Disease', description: 'Clinical signs of infectious disease' },
  { label: 'Infectious Bursal Disease (Gumboro)', value: 'Infectious Bursal Disease (Gumboro)', description: 'Swollen bursa, ruffled feathers, diarrhea' },
  { label: 'Newcastle Disease', value: 'Newcastle Disease', description: 'Twisting neck, greenish droppings, dyspnea' },
  { label: 'Coccidiosis / Bloody Diarrhea', value: 'Coccidiosis / Bloody Diarrhea', description: 'Bloody cecal droppings, hunched posture' },
  { label: 'Chronic Respiratory Disease (CRD)', value: 'Chronic Respiratory Disease (CRD)', description: 'Snicking, nasal discharge, swollen sinus' },
  { label: 'Injury / Trampling / Smothering', value: 'Injury / Trampling / Smothering', description: 'Panic piling, heater smother, trauma' },
  { label: 'Hang Head and Died', value: 'Hang Head and Died', description: 'Depression followed by rapid death' },
  { label: 'Cannibalism / Vent Pecking', value: 'Cannibalism / Vent Pecking', description: 'Pecking wounds or prolapse cannibalism' },
  { label: 'Predator / Rodent Attack', value: 'Predator / Rodent Attack', description: 'Physical predator bite or rodent entry' },
  { label: 'Egg Bound / Prolapse', value: 'Egg Bound / Prolapse', description: 'Oviduct impaction in laying hens' },
  { label: 'Other (Specify Below)', value: 'Other', description: 'Unlisted or custom farm observation' },
];

export const MortalityLoggingScreen: React.FC<Props> = ({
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
  const [count, setCount] = useState<string>('1');
  const [selectedReason, setSelectedReason] = useState<string>('Natural / Weakness / Stunt');
  const [customCause, setCustomCause] = useState<string>('');
  const [causeDropdownOpen, setCauseDropdownOpen] = useState<boolean>(false);
  const [observationNotes, setObservationNotes] = useState<string>('');
  const [postMortemNotes, setPostMortemNotes] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [photos, setPhotos] = useState<Array<{ uri: string; url: string; hash?: string }>>([]);
  const [allowMortalityUpload, setAllowMortalityUpload] = useState<boolean>(false);
  const [uploadingPhoto, setUploadingPhoto] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  // Edge Swipe-Back gesture handler (slide to left-to-right to go back)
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

  // Load farmadmin config for allowed gallery upload
  useEffect(() => {
    if (token) {
      getMortalityUploadSetting(token)
        .then((setting) => {
          setAllowMortalityUpload(setting?.allow_mortality_file_upload ?? false);
        })
        .catch(() => {
          setAllowMortalityUpload(false);
        });
    }
  }, [token]);

  const numDead = parseInt(count, 10) || 0;
  const currentFlock = availableFlocks?.find((f) => f.id === selectedFlockId);
  const currentBatchName = currentFlock ? currentFlock.batchName : flockName;

  // Snap Photo via Camera
  const handleSnapPhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Needed', 'Camera access is required to capture carcass evidence.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        quality: 0.7,
        allowsEditing: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setUploadingPhoto(true);

        if (token) {
          try {
            const uploadRes = await uploadMortalityPhotoMobile(asset.uri, token);
            setPhotos((prev) => [...prev, { uri: asset.uri, url: uploadRes.url, hash: uploadRes.hash }]);
            return;
          } catch (uploadErr) {
            console.log('[Mortality] Upload failed, falling back to local compressed:', uploadErr);
          }
        }

        // Local compression fallback
        const compressed = await compressEvidencePhoto(asset.uri);
        setPhotos((prev) => [...prev, { uri: compressed, url: compressed }]);
      }
    } catch (err: any) {
      Alert.alert('Camera Error', err.message || 'Failed to capture photo');
    } finally {
      setUploadingPhoto(false);
    }
  };

  // Pick Photo via Gallery (only if allowed by farmadmin config)
  const handlePickPhoto = async () => {
    if (!allowMortalityUpload) {
      Alert.alert('Restricted', 'Farm administration enforces camera capture only. Gallery uploads are disabled.');
      return;
    }

    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Needed', 'Gallery access is required to select photo evidence.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        quality: 0.7,
        allowsEditing: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setUploadingPhoto(true);

        if (token) {
          try {
            const uploadRes = await uploadMortalityPhotoMobile(asset.uri, token);
            setPhotos((prev) => [...prev, { uri: asset.uri, url: uploadRes.url, hash: uploadRes.hash }]);
            return;
          } catch (uploadErr) {
            console.log('[Mortality] Gallery upload failed, using local:', uploadErr);
          }
        }

        const compressed = await compressEvidencePhoto(asset.uri);
        setPhotos((prev) => [...prev, { uri: compressed, url: compressed }]);
      }
    } catch (err: any) {
      Alert.alert('Gallery Error', err.message || 'Failed to select photo');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = (idx: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
  };

  // Save Mortality Record (Matching Admin Flow)
  const handleSave = async () => {
    if (numDead <= 0) {
      Alert.alert('Validation Error', 'Please enter a dead bird count of at least 1.');
      return;
    }

    if (selectedReason === 'Other' && !customCause.trim()) {
      Alert.alert('Validation Error', 'Please specify the custom suspected cause of death.');
      return;
    }

    if (!observationNotes.trim()) {
      Alert.alert('Validation Error', 'Observation symptoms (before or during discovery) are required.');
      return;
    }

    if (!postMortemNotes.trim()) {
      Alert.alert('Validation Error', 'Post-mortem examination notes are required.');
      return;
    }

    if (photos.length === 0) {
      Alert.alert('Evidence Required', 'At least one photo evidence of the dead bird is strictly required.');
      return;
    }

    setSaving(true);
    const todayStr = new Date().toISOString().slice(0, 10);
    const finalReason = selectedReason === 'Other' ? customCause.trim() : selectedReason;

    try {
      let savedOnline = false;

      // 1. Try canonical online endpoint if token is present
      if (token) {
        try {
          await recordBatchMortality(
            selectedFlockId,
            {
              count: numDead,
              suspected_cause: selectedReason,
              custom_cause: selectedReason === 'Other' ? customCause.trim() : undefined,
              observation_notes: observationNotes.trim(),
              post_mortem_notes: postMortemNotes.trim(),
              photo_url: photos[0]?.url,
              photo_urls: photos.map((p) => p.url),
              photo_hashes: photos.map((p) => p.hash || ''),
              notes: notes.trim() || undefined,
            },
            token
          );
          savedOnline = true;
        } catch (apiErr) {
          console.log('[Mortality] Online save failed, writing to local WatermelonDB:', apiErr);
        }
      }

      // 2. Persist locally to WatermelonDB
      await database.write(async () => {
        await database.get<MortalityLog>('mortality_logs').create((record) => {
          record.organizationId = organizationId;
          record.farmId = farmId;
          record.flockId = selectedFlockId;
          record.logDate = todayStr;
          record.count = numDead;
          record.knownReason = finalReason;
          record.authorId = authorId;
          record.photoUrl = photos[0]?.url || undefined;
          record.notes = `${observationNotes.trim()}\nPost-Mortem: ${postMortemNotes.trim()}\n${notes.trim()}`.trim();
        });

        // Update flock current count locally
        try {
          const flockModel = await database.get<Flock>('flocks').find(selectedFlockId);
          await flockModel.update((f) => {
            f.currentCount = Math.max(0, f.currentCount - numDead);
          });
        } catch {}
      });

      // Background silent sync
      networkSyncManager.triggerSync();

      Alert.alert(
        'Saved',
        savedOnline
          ? `${numDead} mortality record synced to farm ledger.`
          : `${numDead} mortality record saved locally. Will sync when online.`,
        [{ text: 'OK', onPress: onSuccess }]
      );
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save mortality record.');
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
          <Text style={styles.title}>Record Mortality</Text>
          <Text style={styles.subtitle}>Strict cause diagnostic & photo evidence audit</Text>

          {/* Locked Branch Indicator */}
          <View style={styles.branchLockBadge}>
            <Building2 size={13} color="#991b1b" />
            <Text style={styles.branchLockText}>
              Branch: <Text style={{ fontWeight: '800' }}>{farmName || 'Assigned Farm'}</Text>
            </Text>
            <Lock size={12} color="#dc2626" />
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

        {/* Count Input */}
        <View style={styles.countCard}>
          <Text style={styles.label}>Number of Dead Birds *</Text>
          <TextInput
            style={styles.countInput}
            keyboardType="number-pad"
            value={count}
            onChangeText={setCount}
            selectTextOnFocus
          />
        </View>

        {/* Suspected Cause Dropdown Picker */}
        <Text style={styles.fieldHeading}>Suspected Cause of Death *</Text>
        <TouchableOpacity
          style={styles.dropdownTrigger}
          onPress={() => setCauseDropdownOpen(!causeDropdownOpen)}
          activeOpacity={0.8}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.dropdownTriggerText}>{selectedReason}</Text>
            <Text style={styles.dropdownTriggerSub}>
              {MORTALITY_CAUSE_OPTIONS.find((o) => o.value === selectedReason)?.description}
            </Text>
          </View>
          {causeDropdownOpen ? <ChevronUp size={18} color="#09090b" /> : <ChevronDown size={18} color="#09090b" />}
        </TouchableOpacity>

        {causeDropdownOpen && (
          <View style={styles.dropdownMenu}>
            {MORTALITY_CAUSE_OPTIONS.map((opt) => {
              const isSel = selectedReason === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.dropdownMenuItem, isSel && styles.dropdownMenuItemSelected]}
                  onPress={() => {
                    setSelectedReason(opt.value);
                    setCauseDropdownOpen(false);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.dropdownMenuText, isSel && styles.dropdownMenuTextSelected]}>
                      {opt.label}
                    </Text>
                    <Text style={styles.dropdownMenuDesc}>{opt.description}</Text>
                  </View>
                  {isSel && <CheckCircle2 size={16} color="#09090b" />}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* If 'Other' is selected, custom cause text input */}
        {selectedReason === 'Other' && (
          <View style={{ marginTop: 12 }}>
            <Text style={styles.fieldHeading}>Specify Custom Suspected Cause *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Broken wing, snake bite..."
              placeholderTextColor="#a1a1aa"
              value={customCause}
              onChangeText={setCustomCause}
            />
          </View>
        )}

        {/* Observation Symptoms (Required) */}
        <Text style={[styles.fieldHeading, { marginTop: 16 }]}>
          Observation Symptoms (Before/During Death) *
        </Text>
        <TextInput
          style={[styles.input, styles.noteInput]}
          placeholder="e.g. Heavy panting, watery droppings, lethargy..."
          placeholderTextColor="#a1a1aa"
          multiline
          value={observationNotes}
          onChangeText={setObservationNotes}
        />

        {/* Post-Mortem Findings (Required) */}
        <Text style={styles.fieldHeading}>
          Post-Mortem Examination Findings *
        </Text>
        <TextInput
          style={[styles.input, styles.noteInput]}
          placeholder="e.g. Swollen liver, empty crop, pale comb, no bloody vent..."
          placeholderTextColor="#a1a1aa"
          multiline
          value={postMortemNotes}
          onChangeText={setPostMortemNotes}
        />

        {/* Photo Evidence Section (Matching Admin Config) */}
        <View style={styles.photoSection}>
          <View style={styles.photoHeader}>
            <Text style={styles.fieldHeading}>Photo Evidence (Required) *</Text>
            {!allowMortalityUpload ? (
              <View style={styles.enforcedBadge}>
                <Camera size={11} color="#b45309" />
                <Text style={styles.enforcedBadgeText}>Camera Snap Enforced</Text>
              </View>
            ) : (
              <View style={styles.allowedBadge}>
                <Upload size={11} color="#15803d" />
                <Text style={styles.allowedBadgeText}>Gallery Allowed by Admin</Text>
              </View>
            )}
          </View>

          {/* Photo Previews Grid */}
          {photos.length > 0 && (
            <View style={styles.photoGrid}>
              {photos.map((item, pIdx) => (
                <View key={pIdx} style={styles.photoThumbWrap}>
                  <Image source={{ uri: item.uri }} style={styles.photoThumb} />
                  <TouchableOpacity
                    onPress={() => handleRemovePhoto(pIdx)}
                    style={styles.photoRemoveBtn}
                  >
                    <X size={12} color="#ffffff" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {/* Photo Action Buttons */}
          <View style={styles.photoActionsRow}>
            <TouchableOpacity
              onPress={handleSnapPhoto}
              disabled={uploadingPhoto}
              style={styles.snapCameraBtn}
              activeOpacity={0.8}
            >
              {uploadingPhoto ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Camera size={18} color="#4ade80" />
                  <Text style={styles.snapCameraBtnText}>Snap Camera</Text>
                </>
              )}
            </TouchableOpacity>

            {allowMortalityUpload && (
              <TouchableOpacity
                onPress={handlePickPhoto}
                disabled={uploadingPhoto}
                style={styles.pickGalleryBtn}
                activeOpacity={0.8}
              >
                <Upload size={16} color="#3f3f46" />
                <Text style={styles.pickGalleryBtnText}>From Gallery</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Optional Notes */}
        <Text style={[styles.fieldHeading, { marginTop: 14 }]}>
          Environmental / General Notes (Optional)
        </Text>
        <TextInput
          style={[styles.input, styles.noteInput]}
          placeholder="e.g. Pen temperature 32°C, drinker line 3 clean..."
          placeholderTextColor="#a1a1aa"
          multiline
          value={notes}
          onChangeText={setNotes}
        />

        {/* Save Button */}
        <TouchableOpacity
          style={[styles.saveBtn, saving && styles.btnDisabled]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.85}
        >
          <Text style={styles.saveBtnText}>
            {saving ? 'RECORDING MORTALITY...' : 'SAVE MORTALITY RECORD'}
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
    backgroundColor: '#fee2e2',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 6,
  },
  branchLockText: {
    fontSize: 12,
    color: '#991b1b',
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
  countCard: {
    backgroundColor: '#ffffff',
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  label: { fontSize: 13, fontWeight: '700', color: '#52525b', marginBottom: 8 },
  countInput: {
    fontSize: 44,
    fontWeight: '900',
    color: '#dc2626',
    textAlign: 'center',
    width: 140,
    paddingVertical: 4,
    borderBottomWidth: 2,
    borderBottomColor: '#f87171',
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  dropdownTriggerText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
  },
  dropdownTriggerSub: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 2,
  },
  dropdownMenu: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    paddingVertical: 4,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
  },
  dropdownMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  dropdownMenuItemSelected: {
    backgroundColor: '#f4f4f5',
  },
  dropdownMenuText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#3f3f46',
  },
  dropdownMenuTextSelected: {
    color: '#09090b',
    fontWeight: '900',
  },
  dropdownMenuDesc: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 1,
  },
  photoSection: {
    marginTop: 16,
    marginBottom: 10,
  },
  photoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  enforcedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  enforcedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#b45309',
  },
  allowedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  allowedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#15803d',
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 10,
  },
  photoThumbWrap: {
    width: 68,
    height: 68,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    position: 'relative',
  },
  photoThumb: {
    width: '100%',
    height: '100%',
  },
  photoRemoveBtn: {
    position: 'absolute',
    top: 3,
    right: 3,
    backgroundColor: '#dc2626',
    borderRadius: 4,
    padding: 2,
  },
  photoActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  snapCameraBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#09090b',
    paddingVertical: 14,
    borderRadius: 12,
  },
  snapCameraBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  pickGalleryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e4e4e7',
    paddingVertical: 14,
    borderRadius: 12,
  },
  pickGalleryBtnText: {
    color: '#3f3f46',
    fontSize: 13,
    fontWeight: '800',
  },
  input: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: '#09090b',
  },
  noteInput: {
    minHeight: 65,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  saveBtn: {
    backgroundColor: '#dc2626',
    paddingVertical: 18,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: '#dc2626',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
    marginTop: 10,
  },
  btnDisabled: { backgroundColor: '#a1a1aa' },
  saveBtnText: { color: '#ffffff', fontSize: 16, fontWeight: '900', letterSpacing: 0.5 },
});
