import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { X, Layers, Plus, Calculator, AlertCircle, Check, ArrowRight, ArrowLeft } from 'lucide-react-native';
import { FarmBranch, CreateBatchPayload, createBatch, BatchItem } from '../../api/auth';
import { database } from '../../database';
import Flock from '../../database/models/Flock';
import { networkSyncManager } from '../../sync/networkStatus';

interface CreateBatchModalProps {
  visible: boolean;
  onClose: () => void;
  branches: FarmBranch[];
  token: string;
  onSuccess: (newBatch: BatchItem) => void;
}

const SPECIES_CONFIG: Record<string, { label: string; defaultType: string; breeds: string[] }> = {
  layer: {
    label: 'Layers (Egg Production)',
    defaultType: 'layer',
    breeds: ['ISA Brown', 'Lohmann Brown', 'Bovans Brown', 'Shaver Black', 'Dominant Black', 'DeKalb Amberlink', 'Custom'],
  },
  broiler: {
    label: 'Broilers (Meat Production)',
    defaultType: 'broiler',
    breeds: ['Ross 308', 'Cobb 500', 'Arbor Acres', 'Marshall', 'Hubbard Classic', 'Custom'],
  },
  cockerel: {
    label: 'Cockerels',
    defaultType: 'cockerel',
    breeds: ['White Leghorn Cockerel', 'Black Harco Cockerel', 'Spotted Cockerel', 'Custom'],
  },
  noiler: {
    label: 'Noilers / Dual Purpose',
    defaultType: 'noiler',
    breeds: ['Kuroiler', 'Amo Noiler', 'Goliath', 'Funcha Dual', 'Custom'],
  },
  goat: {
    label: 'Goat / Small Ruminants',
    defaultType: 'meat',
    breeds: ['Red Sokoto (Maradi)', 'West African Dwarf (WAD)', 'Boer', 'Sahelian', 'Kalahari Red', 'Custom'],
  },
  rabbit: {
    label: 'Rabbits',
    defaultType: 'meat',
    breeds: ['New Zealand White', 'Chinchilla', 'Flemish Giant', 'Dutch', 'California White', 'Custom'],
  },
  other: {
    label: 'Other Livestock',
    defaultType: 'general',
    breeds: ['Standard Breed', 'Local Breed', 'Custom'],
  },
};

const STANDARD_SOURCES = [
  'Agrited Hatchery',
  'Zartech Farms',
  'Amo Hatchery',
  'CHI Farms (Ajanla)',
  'Sayed Farms',
  'Dr. James Farms & Hatchery',
  'Local Breeder',
  'Other / Custom Source',
];

export const CreateBatchModal: React.FC<CreateBatchModalProps> = ({
  visible,
  onClose,
  branches,
  token,
  onSuccess,
}) => {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);

  // Step 1: Species & Pen
  const [selectedCategory, setSelectedCategory] = useState<string>('layer');
  const [batchName, setBatchName] = useState('');
  const [farmId, setFarmId] = useState(branches[0]?.id || '');
  const [selectedBreed, setSelectedBreed] = useState(SPECIES_CONFIG['layer'].breeds[0]);
  const [customBreed, setCustomBreed] = useState('');

  // Step 2: Quantity, Price & Supplier
  const [selectedSource, setSelectedSource] = useState(STANDARD_SOURCES[0]);
  const [customSource, setCustomSource] = useState('');
  const [initialCount, setInitialCount] = useState('500');
  const [costPerUnit, setCostPerUnit] = useState('850');

  // Step 3: Age & Placement
  const [ageType, setAgeType] = useState<'day_old' | 'point_of_cage' | 'point_of_lay' | 'custom'>('day_old');
  const [customWeeks, setCustomWeeks] = useState('0');
  const [customDays, setCustomDays] = useState('0');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const countNum = parseInt(initialCount) || 0;
  const costNum = parseFloat(costPerUnit) || 0;
  const totalCost = countNum * costNum;

  const handleCategoryChange = (cat: string) => {
    setSelectedCategory(cat);
    const config = SPECIES_CONFIG[cat];
    if (config && config.breeds.length > 0) {
      setSelectedBreed(config.breeds[0]);
      setCustomBreed('');
    }
  };

  const validateStep1 = (): boolean => {
    setError(null);
    if (!batchName.trim()) {
      setError('Please provide a batch name (e.g. Pen 1 - ISA Brown).');
      return false;
    }
    if (!farmId) {
      setError('Please select an assigned farm branch.');
      return false;
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    setError(null);
    if (countNum <= 0) {
      setError('Quantity / Bird count must be greater than zero.');
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (currentStep === 1) {
      if (validateStep1()) setCurrentStep(2);
    } else if (currentStep === 2) {
      if (validateStep2()) setCurrentStep(3);
    }
  };

  const handleBack = () => {
    setError(null);
    if (currentStep === 3) setCurrentStep(2);
    else if (currentStep === 2) setCurrentStep(1);
  };

  const handleSubmit = async () => {
    setError(null);
    if (!validateStep1() || !validateStep2()) return;

    const finalBreed = selectedBreed === 'Custom' ? customBreed.trim() || 'Custom Breed' : selectedBreed;
    const finalSource = selectedSource === 'Other / Custom Source' ? customSource.trim() || 'Custom Supplier' : selectedSource;

    let species = 'chicken';
    let speciesType = selectedCategory;

    if (selectedCategory === 'goat') {
      species = 'goat';
      speciesType = 'meat';
    } else if (selectedCategory === 'rabbit') {
      species = 'rabbit';
      speciesType = 'meat';
    } else if (selectedCategory === 'other') {
      species = 'other';
      speciesType = 'general';
    }

    let initialWeeks = 0;
    let initialDays = 0;
    if (ageType === 'point_of_cage') {
      initialWeeks = 16;
    } else if (ageType === 'point_of_lay') {
      initialWeeks = 18;
    } else if (ageType === 'custom') {
      initialWeeks = parseInt(customWeeks) || 0;
      initialDays = parseInt(customDays) || 0;
    }

    const payload: CreateBatchPayload = {
      batch_name: batchName.trim(),
      farm_id: farmId,
      species,
      species_type: speciesType,
      breed: finalBreed,
      source: finalSource,
      initial_count: countNum,
      cost_per_unit: costNum,
      total_cost: totalCost,
      age_type: ageType,
      initial_age_weeks: initialWeeks,
      initial_age_days: initialDays,
      start_date: startDate,
      notes: notes.trim() || undefined,
    };

    try {
      setSubmitting(true);
      const created = await createBatch(payload, token);
      onSuccess(created);
      onClose();
      setCurrentStep(1);
    } catch (err: any) {
      // Offline fallback: write directly to WatermelonDB 'flocks' table
      try {
        let localFlock: Flock | null = null;
        await database.write(async () => {
          localFlock = await database.get<Flock>('flocks').create((rec) => {
            rec.organizationId = (branches.find((b) => b.id === payload.farm_id) as any)?.organization_id || '';
            rec.farmId = payload.farm_id;
            rec.houseId = payload.house_id || undefined;
            rec.batchName = payload.batch_name;
            rec.flockType = payload.species_type || payload.species;
            rec.breed = payload.breed || undefined;
            rec.startDate = payload.start_date || new Date().toISOString().slice(0, 10);
            rec.initialCount = payload.initial_count;
            rec.currentCount = payload.initial_count;
            rec.status = 'active';
          });
        });
        if (localFlock) {
          const offlineBatch: BatchItem = {
            id: (localFlock as any).id,
            batch_name: payload.batch_name,
            farm_id: payload.farm_id,
            species: payload.species,
            species_type: payload.species_type,
            breed: payload.breed || '',
            initial_count: payload.initial_count,
            current_count: payload.initial_count,
            status: 'active',
            start_date: payload.start_date || new Date().toISOString().slice(0, 10),
            initial_age_weeks: payload.initial_age_weeks || 0,
            initial_age_days: payload.initial_age_days || 0,
            current_age_weeks: payload.initial_age_weeks || 0,
            current_age_days: payload.initial_age_days || 0,
            organization_id: (localFlock as any).organizationId,
            flock_type: payload.species_type || payload.species,
            created_at: new Date().toISOString(),
          };
          networkSyncManager.triggerSync();
          onSuccess(offlineBatch);
          onClose();
          setCurrentStep(1);
          Alert.alert('Saved Offline', 'Batch created locally! It will automatically sync to cloud when connected.');
          return;
        }
      } catch (localDbErr) {
        console.error('Failed to save flock to WatermelonDB:', localDbErr);
      }
      setError(err.message || 'Failed to create batch');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={styles.headerTitleRow}>
              <View style={styles.headerIcon}>
                <Layers size={18} color="#ffffff" />
              </View>
              <View>
                <Text style={styles.modalTitle}>Create Livestock Batch</Text>
                <Text style={styles.stepSubtitle}>Step {currentStep} of 3 • {currentStep === 1 ? 'Species & Pen' : currentStep === 2 ? 'Count & Supplier' : 'Age & Arrival'}</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color="#71717a" />
            </TouchableOpacity>
          </View>

          {/* Progress Bar */}
          <View style={styles.progressBarContainer}>
            <View style={[styles.progressBarFill, { width: currentStep === 1 ? '33%' : currentStep === 2 ? '66%' : '100%' }]} />
          </View>

          <ScrollView
            style={styles.formScroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets={true}
            contentContainerStyle={{ paddingBottom: 30 }}
          >
            {error && (
              <View style={styles.errorBox}>
                <AlertCircle size={15} color="#ef4444" />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {/* ===== STEP 1: SPECIES, BREED & PEN ===== */}
            {currentStep === 1 && (
              <View style={styles.stepContainer}>
                {/* 1. Category Selector */}
                <Text style={styles.fieldLabel}>Livestock Category / Species *</Text>
                <View style={styles.grid2Col}>
                  {Object.entries(SPECIES_CONFIG).map(([key, item]) => {
                    const isSelected = selectedCategory === key;
                    return (
                      <TouchableOpacity
                        key={key}
                        onPress={() => handleCategoryChange(key)}
                        style={[styles.catOption, isSelected && styles.catOptionActive]}
                      >
                        <Text style={[styles.catOptionTitle, isSelected && styles.catOptionTitleActive]}>
                          {item.label.split(' ')[0]}
                        </Text>
                        <Text style={[styles.catOptionSub, isSelected && styles.catOptionSubActive]}>
                          {item.label.includes('(') ? item.label.split('(')[1].replace(')', '') : key}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* 2. Batch Name */}
                <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Batch Name *</Text>
                <TextInput
                  style={styles.textInput}
                  value={batchName}
                  onChangeText={setBatchName}
                  placeholder="e.g. Pen 1 - ISA Brown Layers"
                  placeholderTextColor="#a1a1aa"
                />

                {/* 3. Assigned Branch */}
                <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Assigned Branch *</Text>
                <View style={styles.branchRow}>
                  {branches.map((b) => (
                    <TouchableOpacity
                      key={b.id}
                      onPress={() => setFarmId(b.id)}
                      style={[styles.branchChip, farmId === b.id && styles.branchChipActive]}
                    >
                      <Text style={[styles.branchChipText, farmId === b.id && styles.branchChipTextActive]}>
                        {b.name} ({b.state})
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* 4. Breed Selection */}
                <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Breed Selection *</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                  {(SPECIES_CONFIG[selectedCategory]?.breeds || ['Standard', 'Custom']).map((b) => {
                    const isSelected = selectedBreed === b;
                    return (
                      <TouchableOpacity
                        key={b}
                        onPress={() => setSelectedBreed(b)}
                        style={[styles.breedChip, isSelected && styles.breedChipActive]}
                      >
                        <Text style={[styles.breedChipText, isSelected && styles.breedChipTextActive]}>
                          {b === 'Custom' ? '✏️ Custom' : b}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                {selectedBreed === 'Custom' && (
                  <TextInput
                    style={[styles.textInput, { marginTop: 8 }]}
                    value={customBreed}
                    onChangeText={setCustomBreed}
                    placeholder="Enter custom breed name..."
                    placeholderTextColor="#a1a1aa"
                  />
                )}
              </View>
            )}

            {/* ===== STEP 2: QUANTITY & SUPPLIER ===== */}
            {currentStep === 2 && (
              <View style={styles.stepContainer}>
                {/* Bird Count & Unit Cost */}
                <View style={styles.row}>
                  <View style={styles.col}>
                    <Text style={styles.fieldLabel}>Quantity / Birds *</Text>
                    <TextInput
                      style={styles.textInput}
                      keyboardType="numeric"
                      value={initialCount}
                      onChangeText={setInitialCount}
                      placeholder="500"
                      placeholderTextColor="#a1a1aa"
                    />
                  </View>
                  <View style={styles.col}>
                    <Text style={styles.fieldLabel}>Cost Per Unit (₦)</Text>
                    <TextInput
                      style={styles.textInput}
                      keyboardType="numeric"
                      value={costPerUnit}
                      onChangeText={setCostPerUnit}
                      placeholder="850"
                      placeholderTextColor="#a1a1aa"
                    />
                  </View>
                </View>

                {/* Total Cost Display Box */}
                <View style={styles.calcBox}>
                  <View>
                    <Text style={styles.calcLabel}>Estimated Total Acquisition Outlay</Text>
                    <Text style={styles.calcValue}>₦{totalCost.toLocaleString()}</Text>
                  </View>
                  <Calculator size={20} color="#71717a" />
                </View>

                {/* Source / Hatchery Supplier */}
                <Text style={[styles.fieldLabel, { marginTop: 16 }]}>Hatchery / Vendor Supplier</Text>
                <View style={styles.sourcesGrid}>
                  {STANDARD_SOURCES.map((s) => {
                    const isSelected = selectedSource === s;
                    return (
                      <TouchableOpacity
                        key={s}
                        onPress={() => setSelectedSource(s)}
                        style={[styles.sourceChip, isSelected && styles.sourceChipActive]}
                      >
                        <Text style={[styles.sourceChipText, isSelected && styles.sourceChipTextActive]}>
                          {s}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {selectedSource === 'Other / Custom Source' && (
                  <TextInput
                    style={[styles.textInput, { marginTop: 8 }]}
                    value={customSource}
                    onChangeText={setCustomSource}
                    placeholder="Enter hatchery or supplier name..."
                    placeholderTextColor="#a1a1aa"
                  />
                )}
              </View>
            )}

            {/* ===== STEP 3: AGE & PLACEMENT ===== */}
            {currentStep === 3 && (
              <View style={styles.stepContainer}>
                {/* Age Stage */}
                <Text style={styles.fieldLabel}>Arrival Age &amp; Life Stage *</Text>
                <View style={styles.ageGrid}>
                  {[
                    { id: 'day_old', title: 'Day-Old DOC', desc: '0 weeks (DOC)' },
                    { id: 'point_of_cage', title: 'Point of Cage', desc: '~16 weeks' },
                    { id: 'point_of_lay', title: 'Point of Lay', desc: '~18-20 weeks' },
                    { id: 'custom', title: 'Custom Age', desc: 'Specify weeks/days' },
                  ].map((opt) => {
                    const isSelected = ageType === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => setAgeType(opt.id as any)}
                        style={[styles.ageCard, isSelected && styles.ageCardActive]}
                      >
                        <Text style={[styles.ageCardTitle, isSelected && styles.ageCardTitleActive]}>
                          {opt.title}
                        </Text>
                        <Text style={[styles.ageCardSub, isSelected && styles.ageCardSubActive]}>
                          {opt.desc}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {ageType === 'custom' && (
                  <View style={[styles.row, { marginTop: 10 }]}>
                    <View style={styles.col}>
                      <Text style={styles.subFieldLabel}>Age in Weeks:</Text>
                      <TextInput
                        style={styles.textInput}
                        keyboardType="numeric"
                        value={customWeeks}
                        onChangeText={setCustomWeeks}
                      />
                    </View>
                    <View style={styles.col}>
                      <Text style={styles.subFieldLabel}>Additional Days (0-6):</Text>
                      <TextInput
                        style={styles.textInput}
                        keyboardType="numeric"
                        value={customDays}
                        onChangeText={setCustomDays}
                      />
                    </View>
                  </View>
                )}

                {/* Placement Date */}
                <Text style={[styles.fieldLabel, { marginTop: 16 }]}>Placement / Arrival Date (YYYY-MM-DD)</Text>
                <TextInput
                  style={styles.textInput}
                  value={startDate}
                  onChangeText={setStartDate}
                  placeholder="2026-10-28"
                  placeholderTextColor="#a1a1aa"
                />

                {/* Notes */}
                <Text style={[styles.fieldLabel, { marginTop: 16 }]}>Optional Pen Notes</Text>
                <TextInput
                  style={[styles.textInput, { height: 70, textAlignVertical: 'top', paddingTop: 8 }]}
                  multiline
                  numberOfLines={3}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="e.g. Brooded under charcoal heater, pen disinfected"
                  placeholderTextColor="#a1a1aa"
                />
              </View>
            )}
          </ScrollView>

          {/* Wizard Action Footer */}
          <View style={styles.modalFooter}>
            {currentStep > 1 ? (
              <TouchableOpacity onPress={handleBack} style={styles.backBtn} activeOpacity={0.7}>
                <ArrowLeft size={16} color="#09090b" />
                <Text style={styles.backBtnText}>Back</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={onClose} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
            )}

            {currentStep < 3 ? (
              <TouchableOpacity onPress={handleNext} style={styles.nextBtn} activeOpacity={0.8}>
                <Text style={styles.nextBtnText}>Continue</Text>
                <ArrowRight size={16} color="#ffffff" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={handleSubmit}
                disabled={submitting}
                style={[styles.submitBtn, submitting && styles.btnDisabled]}
                activeOpacity={0.8}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Check size={16} color="#ffffff" />
                    <Text style={styles.submitBtnText}>Create Batch</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
    paddingBottom: Platform.OS === 'ios' ? 24 : 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#09090b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#09090b',
  },
  stepSubtitle: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 2,
    fontWeight: '600',
  },
  closeBtn: {
    padding: 6,
  },
  progressBarContainer: {
    height: 3,
    backgroundColor: '#f4f4f5',
    width: '100%',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#09090b',
  },
  formScroll: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    maxHeight: 460,
  },
  stepContainer: {
    paddingBottom: 16,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 12,
    color: '#b91c1c',
    flex: 1,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#09090b',
    marginBottom: 6,
  },
  subFieldLabel: {
    fontSize: 11,
    color: '#71717a',
    fontWeight: '600',
    marginBottom: 4,
  },
  grid2Col: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catOption: {
    width: '48%',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#ffffff',
  },
  catOptionActive: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  catOptionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#09090b',
  },
  catOptionTitleActive: {
    color: '#ffffff',
  },
  catOptionSub: {
    fontSize: 10,
    color: '#71717a',
    marginTop: 2,
  },
  catOptionSubActive: {
    color: '#a1a1aa',
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#d4d4d8',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#09090b',
    backgroundColor: '#ffffff',
  },
  branchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  branchChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#f4f4f5',
  },
  branchChipActive: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  branchChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#52525b',
  },
  branchChipTextActive: {
    color: '#ffffff',
  },
  chipScroll: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  breedChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#ffffff',
    marginRight: 6,
  },
  breedChipActive: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  breedChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#52525b',
  },
  breedChipTextActive: {
    color: '#ffffff',
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
  },
  calcBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f4f4f5',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
  },
  calcLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#71717a',
    textTransform: 'uppercase',
  },
  calcValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#09090b',
    marginTop: 2,
  },
  sourcesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  sourceChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#ffffff',
  },
  sourceChipActive: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  sourceChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#52525b',
  },
  sourceChipTextActive: {
    color: '#ffffff',
  },
  ageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  ageCard: {
    width: '48%',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#ffffff',
  },
  ageCardActive: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  ageCardTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#09090b',
  },
  ageCardTitleActive: {
    color: '#ffffff',
  },
  ageCardSub: {
    fontSize: 10,
    color: '#71717a',
    marginTop: 2,
  },
  ageCardSubActive: {
    color: '#a1a1aa',
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f4f4f5',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d4d4d8',
  },
  backBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#09090b',
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d4d4d8',
  },
  cancelBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#71717a',
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#09090b',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
  },
  nextBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#09090b',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  submitBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  btnDisabled: {
    opacity: 0.6,
  },
});
