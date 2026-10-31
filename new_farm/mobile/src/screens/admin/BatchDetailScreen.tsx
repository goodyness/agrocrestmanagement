import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  PanResponder,
} from 'react-native';
import {
  X,
  CheckCircle2,
  Plus,
  Skull,
  Pill,
  Calendar,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Camera,
  Upload,
  Trash2,
  Eye,
  TrendingUp,
  TrendingDown,
  Wheat,
  AlertTriangle,
  Clock,
  Sparkles,
  Info,
  Egg,
  Coins,
  Zap,
  Copy,
  Thermometer,
  Droplets,
  Building2,
  RefreshCw,
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  BatchItem,
  BatchScheduleGrouped,
  ScheduleItem,
  CareLogItem,
  BatchMetrics,
  MortalityItem,
  getBatchSchedule,
  getBatchCareLogs,
  logBatchCare,
  addCustomScheduleItems,
  getBatchMortality,
  recordBatchMortality,
  getBatchMetrics,
  getMortalityUploadSetting,
  uploadMortalityPhotoMobile,
  resolveImageUrl,
  BatchFeedProfitData,
  getBatchFeedProfit,
  saveBatchFeedRate,
  ExpenseItem,
  getExpenses,
  createExpense,
  BatchProductionAnalytics,
  EggProductionItem,
  getBatchProductionAnalytics,
  recordEggProduction,
  recordBulkEggProduction,
  getMissingEggProductionDates,
  updateBatchEggPrice,
  BatchEnvironmentData,
  getBatchEnvironmentData,
  recordEnvironmentLog,
} from '../../api/auth';
import { database } from '../../database';
import FlockModel from '../../database/models/Flock';
import MortalityLog from '../../database/models/MortalityLog';
import DailyEggLog from '../../database/models/DailyEggLog';
import Expense from '../../database/models/Expense';
import { networkSyncManager } from '../../sync/networkStatus';

interface DropdownOption {
  label: string;
  value: string;
  description?: string;
}

const MORTALITY_CAUSE_OPTIONS: DropdownOption[] = [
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

const CARE_TYPE_OPTIONS: DropdownOption[] = [
  { label: 'Antibiotics', value: 'antibiotics', description: 'CRD, bacterial enteritis, coryza' },
  { label: 'Medication', value: 'medication', description: 'General flock medication' },
  { label: 'Vaccine', value: 'vaccine', description: 'Gumboro, Lasota, Fowl pox, ND' },
  { label: 'Vitamin / Flush', value: 'vitamin', description: 'Vitalyte, stress pack, kidney flush' },
  { label: 'Deworming', value: 'deworming', description: 'Piperazine, Levamisole, albendazole' },
  { label: 'Disinfection', value: 'disinfection', description: 'Pen & drinker sanitation' },
  { label: 'Custom Care Type...', value: 'custom', description: 'Enter a custom routine category' },
];

const ROUTE_OPTIONS: DropdownOption[] = [
  { label: 'Drinking water (Stabilized)', value: 'Drinking water', description: 'Diluted in fresh clean water' },
  { label: 'Intraocular (Eye drop)', value: 'Intraocular (Eye drop)', description: 'Direct ocular application' },
  { label: 'Wing web puncture', value: 'Wing web puncture', description: 'Double needle web application' },
  { label: 'Subcutaneous injection', value: 'Subcutaneous injection', description: 'Under skin (neck region)' },
  { label: 'Intramuscular injection', value: 'Intramuscular injection', description: 'Breast / thigh muscle' },
  { label: 'Oral drench', value: 'Oral drench', description: 'Direct beak administration' },
  { label: 'Feed mix', value: 'Feed mix', description: 'Blended into daily feed' },
  { label: 'Spray / Aerosol', value: 'Spray / Aerosol', description: 'Coarse aerosol / fogging' },
];

const DropdownSelector: React.FC<{
  label: string;
  value: string;
  options: DropdownOption[];
  onSelect: (val: string) => void;
  placeholder?: string;
}> = ({ label, value, options, onSelect, placeholder }) => {
  const [isOpen, setIsOpen] = useState(false);
  const selectedOption = options.find((o) => o.value === value);

  return (
    <View style={styles.dropdownWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TouchableOpacity
        style={[styles.dropdownBtn, isOpen && styles.dropdownBtnOpen]}
        onPress={() => setIsOpen(!isOpen)}
        activeOpacity={0.7}
      >
        <Text style={[styles.dropdownBtnText, !selectedOption && { color: '#a1a1aa' }]}>
          {selectedOption ? selectedOption.label : placeholder || 'Select option...'}
        </Text>
        {isOpen ? <ChevronUp size={16} color="#71717a" /> : <ChevronDown size={16} color="#71717a" />}
      </TouchableOpacity>

      {isOpen && (
        <View style={styles.dropdownMenu}>
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <TouchableOpacity
                key={opt.value}
                style={[styles.dropdownOptionRow, isSelected && styles.dropdownOptionRowSelected]}
                onPress={() => {
                  onSelect(opt.value);
                  setIsOpen(false);
                }}
                activeOpacity={0.7}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.dropdownOptionText, isSelected && styles.dropdownOptionTextSelected]}>
                    {opt.label}
                  </Text>
                  {opt.description && (
                    <Text style={styles.dropdownOptionSub}>{opt.description}</Text>
                  )}
                </View>
                {isSelected && <CheckCircle2 size={15} color="#09090b" />}
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
};

interface BatchDetailScreenProps {
  visible?: boolean;
  onClose: () => void;
  batch: BatchItem;
  token: string;
  onBatchUpdated?: () => void;
  isWorker?: boolean;
}

export const BatchDetailScreen: React.FC<BatchDetailScreenProps> = ({
  visible,
  onClose,
  batch,
  token,
  onBatchUpdated,
  isWorker = false,
}) => {
  const [activeTab, setActiveTab] = useState<'schedule' | 'logs' | 'mortality' | 'production' | 'climate' | 'feed-profit' | 'expenses' | 'sales'>('schedule');

  // Data states
  const [schedule, setSchedule] = useState<BatchScheduleGrouped | null>(null);
  const [careLogs, setCareLogs] = useState<CareLogItem[]>([]);
  const [mortalityRecords, setMortalityRecords] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<BatchMetrics | null>(null);
  const [feedProfitData, setFeedProfitData] = useState<BatchFeedProfitData | null>(null);
  const [loading, setLoading] = useState(true);

  // Batch Climate & Environment state
  const [climateData, setClimateData] = useState<BatchEnvironmentData | null>(null);
  const [loadingClimate, setLoadingClimate] = useState(false);
  const [climateLogModal, setClimateLogModal] = useState(false);
  const [climateTempInput, setClimateTempInput] = useState('24.5');
  const [climateHumInput, setClimateHumInput] = useState('60');
  const [climateNotesInput, setClimateNotesInput] = useState('');
  const [submittingClimate, setSubmittingClimate] = useState(false);
  const [ambientFetchedTemp, setAmbientFetchedTemp] = useState<number | null>(null);

  // Batch Egg Production states
  const [prodData, setProdData] = useState<BatchProductionAnalytics | null>(null);
  const [loadingProd, setLoadingProd] = useState(false);
  const [prodRecordModal, setProdRecordModal] = useState(false);
  const [prodPriceModal, setProdPriceModal] = useState(false);
  const [prodCrates, setProdCrates] = useState('');
  const [prodPieces, setProdPieces] = useState('');
  const [prodCracked, setProdCracked] = useState('');
  const [prodCrackReason, setProdCrackReason] = useState('Cage Belt / Friction');
  const [prodDate, setProdDate] = useState(new Date().toISOString().split('T')[0]);
  const [prodNotes, setProdNotes] = useState('');
  const [submittingProd, setSubmittingProd] = useState(false);
  const [prodPriceInput, setProdPriceInput] = useState('');
  const [savingPrice, setSavingPrice] = useState(false);

  // Batch Bulk Production states
  const [batchBulkModal, setBatchBulkModal] = useState(false);
  const [batchBulkEntries, setBatchBulkEntries] = useState<
    Array<{
      id: string;
      date: string;
      crates: string;
      pieces: string;
      cracked: string;
      notes: string;
    }>
  >([]);
  const [loadingBatchMissing, setLoadingBatchMissing] = useState(false);
  const [submittingBatchBulk, setSubmittingBatchBulk] = useState(false);

  // Daily Feed Rate & Weight Form states
  const [feedRateStartDate, setFeedRateStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [feedRateKg, setFeedRateKg] = useState('');
  const [feedRateTargetGrams, setFeedRateTargetGrams] = useState('');
  const [feedRatePricePerBag, setFeedRatePricePerBag] = useState('15675');
  const [feedRateBagSize, setFeedRateBagSize] = useState('25');
  const [feedRateBirdWeight, setFeedRateBirdWeight] = useState('');
  const [feedRateNotes, setFeedRateNotes] = useState('');
  const [savingFeedRate, setSavingFeedRate] = useState(false);
  const [updatingWeight, setUpdatingWeight] = useState(false);

  // Batch Direct Expenses states
  const [batchExpenses, setBatchExpenses] = useState<ExpenseItem[]>([]);
  const [batchExpensesTotal, setBatchExpensesTotal] = useState<number>(0);
  const [loadingExpenses, setLoadingExpenses] = useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expCategory, setExpCategory] = useState('Feed');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(new Date().toISOString().split('T')[0]);
  const [expFeedBrand, setExpFeedBrand] = useState('TopFeed Layer Mash');
  const [expUnit, setExpUnit] = useState('bags');
  const [expQuantity, setExpQuantity] = useState('1');
  const [expPricePerUnit, setExpPricePerUnit] = useState('15600');
  const [expNotes, setExpNotes] = useState('');
  const [savingExpense, setSavingExpense] = useState(false);

  // Sub-modal states
  const [administerModalOpen, setAdministerModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<ScheduleItem | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [administering, setAdministering] = useState(false);

  // Custom Method Modal
  const [customMethodModalOpen, setCustomMethodModalOpen] = useState(false);
  const [customWeek, setCustomWeek] = useState(String(batch.current_age_weeks || 1));
  const [customTitle, setCustomTitle] = useState('');
  const [customCareType, setCustomCareType] = useState('vaccine');
  const [customCustomCareType, setCustomCustomCareType] = useState('');
  const [customProduct, setCustomProduct] = useState('');
  const [customDosage, setCustomDosage] = useState('');
  const [customMethod, setCustomMethod] = useState('Drinking water');
  const [customDesc, setCustomDesc] = useState('');
  const [savingCustom, setSavingCustom] = useState(false);

  // Record Mortality Modal (Enhanced with Species & Photo Evidence)
  const [mortalityModalOpen, setMortalityModalOpen] = useState(false);
  const [mortCount, setMortCount] = useState('1');
  const [mortReason, setMortReason] = useState('Natural / Weakness / Stunt');
  const [mortCustomCause, setMortCustomCause] = useState('');
  const [mortObservationNotes, setMortObservationNotes] = useState('');
  const [mortPostMortemNotes, setMortPostMortemNotes] = useState('');
  const [mortPhotos, setMortPhotos] = useState<Array<{ uri: string; url: string; hash: string }>>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [allowMortalityUpload, setAllowMortalityUpload] = useState(false);
  const [mortNotes, setMortNotes] = useState('');
  const [savingMortality, setSavingMortality] = useState(false);
  const [lightboxPhotoUri, setLightboxPhotoUri] = useState<string | null>(null);

  // Ad-hoc Care Log Modal (Single Day & Multi-Day Range)
  const [adHocModalOpen, setAdHocModalOpen] = useState(false);
  const [adHocMode, setAdHocMode] = useState<'single' | 'range'>('single');
  const [adHocTitle, setAdHocTitle] = useState('');
  const [adHocCareType, setAdHocCareType] = useState('antibiotics');
  const [adHocCustomCareType, setAdHocCustomCareType] = useState('');
  const [adHocProduct, setAdHocProduct] = useState('');
  const [adHocDosage, setAdHocDosage] = useState('');
  const [adHocRoute, setAdHocRoute] = useState('Drinking water');
  const [adHocDate, setAdHocDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [adHocEndDate, setAdHocEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 4);
    return d.toISOString().split('T')[0];
  });
  const [adHocDuration, setAdHocDuration] = useState(5);
  const [adHocNotes, setAdHocNotes] = useState('');
  const [savingAdHoc, setSavingAdHoc] = useState(false);

  const calculateEndDate = (startDateStr: string, days: number) => {
    try {
      const d = new Date(startDateStr);
      d.setDate(d.getDate() + Math.max(0, days - 1));
      return d.toISOString().split('T')[0];
    } catch {
      return startDateStr;
    }
  };

  const handleStartDateChange = (val: string) => {
    setAdHocDate(val);
    if (adHocMode === 'range') {
      setAdHocEndDate(calculateEndDate(val, adHocDuration));
    }
  };

  const handleDurationPreset = (days: number) => {
    setAdHocDuration(days);
    setAdHocEndDate(calculateEndDate(adHocDate, days));
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [sched, logs, mort, met, uploadSetting, fpData, expData, pData, cData] = await Promise.all([
        getBatchSchedule(batch.id, token).catch(() => null),
        getBatchCareLogs(batch.id, token).catch(() => []),
        getBatchMortality(batch.id, token).catch(() => []),
        getBatchMetrics(batch.id, token).catch(() => null),
        getMortalityUploadSetting(token).catch(() => ({ allow_mortality_file_upload: false })),
        getBatchFeedProfit(batch.id, token).catch(() => null),
        getExpenses({ flockId: batch.id }, token).catch(() => null),
        getBatchProductionAnalytics(batch.id, token).catch(() => null),
        getBatchEnvironmentData(batch.id, token).catch(() => null),
      ]);
      if (sched) setSchedule(sched);
      if (Array.isArray(logs) && logs.length > 0) setCareLogs(logs);
      if (Array.isArray(mort) && mort.length > 0) setMortalityRecords(mort);
      if (met) setMetrics(met);
      if (cData) setClimateData(cData);
      setAllowMortalityUpload(uploadSetting?.allow_mortality_file_upload ?? false);
      if (pData) {
        setProdData(pData);
        if (pData.flock?.price_per_crate && pData.flock.price_per_crate > 0) {
          setProdPriceInput(String(pData.flock.price_per_crate));
        }
      }
      if (expData) {
        setBatchExpenses(expData.expenses || []);
        setBatchExpensesTotal(expData.total_expenses || 0);
      }
      if (fpData) {
        setFeedProfitData(fpData);
        if (fpData.target_feed_per_bird_grams) {
          setFeedRateTargetGrams(String(fpData.target_feed_per_bird_grams));
        } else if (fpData.active_rate?.feed_per_day_kg) {
          const birdCount = metrics?.current_count || batch.current_count || 1;
          const calcG = Math.round((fpData.active_rate.feed_per_day_kg * 1000) / birdCount);
          setFeedRateTargetGrams(String(calcG));
        }
        if (fpData.active_rate) {
          setFeedRateKg(String(fpData.active_rate.feed_per_day_kg || ''));
          setFeedRatePricePerBag(String(fpData.active_rate.price_per_bag || '15675'));
          setFeedRateBagSize(String(fpData.active_rate.bag_size_kg || '25'));
          if (fpData.active_rate.bird_weight_grams) {
            setFeedRateBirdWeight(String(fpData.active_rate.bird_weight_grams));
          }
        }
        if (fpData.current_bird_weight_grams && !feedRateBirdWeight) {
          setFeedRateBirdWeight(String(fpData.current_bird_weight_grams));
        }
      }

      // Offline fallback: If metrics, mortality, or production are missing, populate from local WatermelonDB
      try {
        const [localFlocks, localMort, localEggs, localExpenses] = await Promise.all([
          database.get<FlockModel>('flocks').query().fetch(),
          database.get<MortalityLog>('mortality_logs').query().fetch(),
          database.get<DailyEggLog>('daily_egg_logs').query().fetch(),
          database.get<Expense>('expenses').query().fetch(),
        ]);
        const thisFlock = localFlocks.find((f) => f.id === batch.id);
        const thisMort = localMort.filter((m) => m.flockId === batch.id);
        const thisEggs = localEggs.filter((e) => e.flockId === batch.id);
        const thisExp = localExpenses.filter((e) => e.flockId === batch.id);

        if (!met && thisFlock) {
          const totMort = thisMort.reduce((acc, m) => acc + m.count, 0);
          const initCount = thisFlock.initialCount || batch.initial_count;
          const curCount = thisFlock.currentCount ?? (initCount - totMort);
          const mortRate = initCount > 0 ? (totMort / initCount) * 100 : 0;
          setMetrics({
            current_count: curCount,
            initial_count: initCount,
            total_mortality: totMort,
            mortality_rate_pct: Math.round(mortRate * 10) / 10,
            current_age_weeks: batch.current_age_weeks || 0,
            current_age_days: batch.current_age_days || 0,
            status: thisFlock.status || 'active',
          } as any);
        }

        if ((!mort || mort.length === 0) && thisMort.length > 0) {
          setMortalityRecords(
            thisMort.map((m) => ({
              id: m.id,
              flock_id: m.flockId,
              batch_name: batch.batch_name,
              farm_name: 'Main Farm',
              log_date: m.logDate,
              count: m.count,
              suspected_cause: m.knownReason,
              display_cause: m.knownReason,
              observation_notes: m.notes || '',
              post_mortem_notes: '',
              photo_url: m.photoUrl || null,
              photo_urls: m.photoUrl ? [m.photoUrl] : [],
              author_name: 'Staff',
              created_at: m.createdAt ? m.createdAt.toISOString() : new Date().toISOString(),
            } as MortalityItem))
          );
        }

        if ((!expData || !expData.expenses?.length) && thisExp.length > 0) {
          const mappedExp = thisExp.map((e) => ({
            id: e.id,
            branch_id: batch.farm_id,
            category: e.category,
            amount: e.amount,
            expense_date: e.expenseDate,
            description: e.description || '',
            payment_method: e.paymentMethod || 'CASH',
            flock_id: e.flockId,
            batch_name: batch.batch_name,
          } as ExpenseItem));
          setBatchExpenses(mappedExp);
          setBatchExpensesTotal(thisExp.reduce((acc, e) => acc + e.amount, 0));
        }

        if (!pData && thisEggs.length > 0) {
          const totalEggs = thisEggs.reduce((acc, e) => acc + e.totalEggs, 0);
          const totalCrates = thisEggs.reduce((acc, e) => acc + e.cratesCount, 0);
          const curBirds = thisFlock?.currentCount || batch.current_count || 1;
          const todayStr = new Date().toISOString().slice(0, 10);
          const todayEggs = thisEggs.filter((e) => e.logDate === todayStr).reduce((acc, e) => acc + e.totalEggs, 0);
          const layRate = curBirds > 0 ? (todayEggs / curBirds) * 100 : 0;
          setProdData({
            summary: {
              total_eggs_collected: totalEggs,
              total_crates_collected: totalCrates,
              current_laying_rate_pct: Math.min(100, Math.round(layRate * 10) / 10),
              active_layers_count: curBirds,
              estimated_egg_revenue: totalCrates * 3800,
            },
            history: thisEggs.map((e) => ({
              id: e.id,
              log_date: e.logDate,
              crates: e.cratesCount,
              pieces: e.singleEggsCount,
              cracked_pieces: e.crackedEggs,
              total_eggs: e.totalEggs,
              notes: e.notes,
            })),
          } as any);
        }
      } catch (localErr) {
        console.warn('Failed local WatermelonDB query for batch detail:', localErr);
      }
    } catch (err: any) {
      console.warn('Failed to load batch detail in mobile:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleTargetGramsChange = (valStr: string) => {
    setFeedRateTargetGrams(valStr);
    const grams = parseFloat(valStr);
    const count = metrics?.current_count || batch.current_count || 0;
    if (!isNaN(grams) && grams > 0 && count > 0) {
      const dailyKg = (grams * count) / 1000;
      setFeedRateKg(dailyKg.toFixed(2));
    }
  };

  const handleDailyKgChange = (valStr: string) => {
    setFeedRateKg(valStr);
    const kg = parseFloat(valStr);
    const count = metrics?.current_count || batch.current_count || 0;
    if (!isNaN(kg) && kg > 0 && count > 0) {
      const grams = Math.round((kg * 1000) / count);
      setFeedRateTargetGrams(String(grams));
    }
  };

  const handleSaveFeedRate = async () => {
    if (!feedRateKg || parseFloat(feedRateKg) <= 0) {
      Alert.alert('Required', 'Please enter valid daily feed (kg).');
      return;
    }
    if (!feedRatePricePerBag || parseFloat(feedRatePricePerBag) <= 0) {
      Alert.alert('Required', 'Please enter valid price per bag (₦).');
      return;
    }

    try {
      setSavingFeedRate(true);
      await saveBatchFeedRate(
        batch.id,
        {
          rate_date: feedRateStartDate,
          feed_per_day_kg: parseFloat(feedRateKg),
          target_feed_per_bird_grams: feedRateTargetGrams ? parseFloat(feedRateTargetGrams) : undefined,
          price_per_bag: parseFloat(feedRatePricePerBag),
          bag_size_kg: parseFloat(feedRateBagSize) || 25,
          bird_weight_grams: feedRateBirdWeight ? parseFloat(feedRateBirdWeight) : undefined,
          notes: feedRateNotes || undefined,
        },
        token
      );
      Alert.alert('Success', 'Feed configuration updated successfully!');
      const updated = await getBatchFeedProfit(batch.id, token);
      setFeedProfitData(updated);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to update feed configuration');
    } finally {
      setSavingFeedRate(false);
    }
  };

  const handleUpdateChickenWeight = async () => {
    if (!feedRateBirdWeight || parseFloat(feedRateBirdWeight) <= 0) {
      Alert.alert('Required', 'Please enter a valid chicken weight in grams.');
      return;
    }
    try {
      setUpdatingWeight(true);
      await saveBatchFeedRate(
        batch.id,
        {
          rate_date: new Date().toISOString().split('T')[0],
          feed_per_day_kg: parseFloat(feedRateKg) || (feedProfitData?.active_rate?.feed_per_day_kg || 25),
          price_per_bag: parseFloat(feedRatePricePerBag) || (feedProfitData?.active_rate?.price_per_bag || 15675),
          bag_size_kg: parseFloat(feedRateBagSize) || 25,
          bird_weight_grams: parseFloat(feedRateBirdWeight),
          notes: 'Bird weight measurement update',
        },
        token
      );
      Alert.alert('Success', 'Chicken weight updated and intelligence refreshed!');
      const updated = await getBatchFeedProfit(batch.id, token);
      setFeedProfitData(updated);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to update bird weight');
    } finally {
      setUpdatingWeight(false);
    }
  };

  const handleRecordBatchExpense = async () => {
    const isFeed = expCategory === 'Feed' || expCategory === 'Feed Purchase';
    const amountNum = isFeed
      ? (parseFloat(expQuantity) || 0) * (parseFloat(expPricePerUnit) || 0)
      : parseFloat(expAmount) || 0;

    if (amountNum <= 0) {
      Alert.alert('Required', 'Please enter a valid expense amount.');
      return;
    }

    try {
      setSavingExpense(true);
      await createExpense(
        {
          branch_id: batch.farm_id,
          flock_id: batch.id,
          category: expCategory,
          amount: amountNum,
          expense_date: expDate,
          price_per_unit: isFeed ? parseFloat(expPricePerUnit) : undefined,
          quantity_units: isFeed ? parseFloat(expQuantity) : undefined,
          unit: isFeed ? expUnit : undefined,
          feed_brand: isFeed ? expFeedBrand : undefined,
          notes: expNotes || undefined,
        },
        token
      );
      Alert.alert('Success', `Expense recorded for ${batch.batch_name}!`);
      setExpenseModalOpen(false);
      setExpAmount('');
      setExpNotes('');
      // Reload expenses and feed telemetry
      const [expRes, fpRes] = await Promise.all([
        getExpenses({ flockId: batch.id }, token).catch(() => null),
        getBatchFeedProfit(batch.id, token).catch(() => null),
      ]);
      if (expRes) {
        setBatchExpenses(expRes.expenses || []);
        setBatchExpensesTotal(expRes.total_expenses || 0);
      }
      if (fpRes) setFeedProfitData(fpRes);
    } catch (err: any) {
      // Offline fallback: write directly to WatermelonDB expenses table
      try {
        await database.write(async () => {
          await database.get<Expense>('expenses').create((rec) => {
            rec.organizationId = batch.organization_id || '';
            rec.farmId = batch.farm_id;
            rec.flockId = batch.id;
            rec.expenseDate = expDate;
            rec.category = expCategory;
            rec.amount = amountNum;
            rec.description = expNotes || `${expCategory} expense for ${batch.batch_name}`;
            rec.paymentMethod = 'CASH';
            rec.pricePerUnit = isFeed ? parseFloat(expPricePerUnit) || undefined : undefined;
            rec.quantityUnits = isFeed ? parseFloat(expQuantity) || undefined : undefined;
            rec.unit = isFeed ? expUnit : undefined;
            rec.feedBrand = isFeed ? expFeedBrand : undefined;
          });
        });
        networkSyncManager.triggerSync();
        setExpenseModalOpen(false);
        setExpAmount('');
        setExpNotes('');
        await loadData();
        Alert.alert('Saved Offline', 'Expense recorded locally! It will automatically sync to cloud when connected.');
        return;
      } catch (localDbErr) {
        console.error('Failed to save expense locally:', localDbErr);
      }
      Alert.alert('Error', err.message || 'Failed to record expense');
    } finally {
      setSavingExpense(false);
    }
  };

  const reloadProduction = async () => {
    try {
      setLoadingProd(true);
      const res = await getBatchProductionAnalytics(batch.id, token);
      setProdData(res);
      if (res.flock?.price_per_crate > 0 && !prodPriceInput) {
        setProdPriceInput(String(res.flock.price_per_crate));
      }
    } catch (err) {
      console.warn('Failed to reload production in mobile:', err);
      try {
        const localEggs = await database.get<DailyEggLog>('daily_egg_logs').query().fetch();
        const thisEggs = localEggs.filter((e) => e.flockId === batch.id);
        if (thisEggs.length > 0) {
          const totalEggs = thisEggs.reduce((acc, e) => acc + e.totalEggs, 0);
          const totalCrates = thisEggs.reduce((acc, e) => acc + e.cratesCount, 0);
          const curBirds = batch.current_count || 1;
          const todayStr = new Date().toISOString().slice(0, 10);
          const todayEggs = thisEggs.filter((e) => e.logDate === todayStr).reduce((acc, e) => acc + e.totalEggs, 0);
          const layRate = curBirds > 0 ? (todayEggs / curBirds) * 100 : 0;
          setProdData({
            summary: {
              total_eggs_collected: totalEggs,
              total_crates_collected: totalCrates,
              current_laying_rate_pct: Math.min(100, Math.round(layRate * 10) / 10),
              active_layers_count: curBirds,
              estimated_egg_revenue: totalCrates * 3800,
            },
            history: thisEggs.map((e) => ({
              id: e.id,
              log_date: e.logDate,
              crates: e.cratesCount,
              pieces: e.singleEggsCount,
              cracked_pieces: e.crackedEggs,
              total_eggs: e.totalEggs,
              notes: e.notes,
            })),
          } as any);
        }
      } catch (localDbErr) {
        console.warn('Failed local egg query in reloadProduction:', localDbErr);
      }
    } finally {
      setLoadingProd(false);
    }
  };

  const harvestPreview = useMemo(() => {
    const crates = parseInt(prodCrates) || 0;
    const pieces = parseInt(prodPieces) || 0;
    const cracked = parseInt(prodCracked) || 0;
    const total = crates * 30 + pieces;
    const good = Math.max(0, total - cracked);
    const birds = batch.current_count || prodData?.stats?.birds_count || 1;
    const layRate = birds > 0 ? ((total / birds) * 100).toFixed(1) : '0.0';
    const cratePrice = prodData?.flock?.price_per_crate || 0;
    const valuation = Math.round((total / 30) * cratePrice);
    return { crates, pieces, total, good, cracked, layRate, valuation, cratePrice };
  }, [prodCrates, prodPieces, prodCracked, batch.current_count, prodData]);

  const handleSaveProduction = async () => {
    const crates = parseInt(prodCrates) || 0;
    const pieces = parseInt(prodPieces) || 0;
    const cracked = parseInt(prodCracked) || 0;

    if (crates <= 0 && pieces <= 0) {
      Alert.alert('Validation Error', 'Please enter at least 1 crate or piece harvested.');
      return;
    }
    if (pieces >= 30) {
      Alert.alert(
        'Validation Error',
        `Pieces cannot be 30 or greater (30 pieces = 1 crate). Please enter less than 30 pieces and add to crates.`
      );
      return;
    }
    const totalEggs = crates * 30 + pieces;
    if (cracked > totalEggs) {
      Alert.alert('Validation Error', 'Cracked pieces cannot exceed total eggs harvested.');
      return;
    }

    try {
      setSubmittingProd(true);
      await recordEggProduction(
        {
          farm_id: batch.farm_id,
          flock_id: batch.id,
          crates,
          pieces,
          cracked_pieces: cracked,
          crack_reason: cracked > 0 ? prodCrackReason : undefined,
          log_date: prodDate,
          notes: prodNotes.trim() || undefined,
        },
        token
      );
      Alert.alert('Success', `Recorded ${crates} crate(s) and ${pieces} egg(s) successfully.`);
      setProdRecordModal(false);
      setProdCrates('');
      setProdPieces('');
      setProdCracked('');
      setProdCrackReason('Cage Belt / Friction');
      setProdNotes('');
      await reloadProduction();
      if (onBatchUpdated) onBatchUpdated();
    } catch (err: any) {
      // Offline fallback: write to WatermelonDB daily_egg_logs
      try {
        const total = crates * 30 + pieces;
        const good = Math.max(0, total - cracked);
        await database.write(async () => {
          await database.get<DailyEggLog>('daily_egg_logs').create((rec) => {
            rec.organizationId = batch.organization_id || '';
            rec.farmId = batch.farm_id;
            rec.flockId = batch.id;
            rec.logDate = prodDate;
            rec.goodEggs = good;
            rec.crackedEggs = cracked;
            rec.crackReason = cracked > 0 ? prodCrackReason : undefined;
            rec.brokenEggs = 0;
            rec.totalEggs = total;
            rec.cratesCount = crates;
            rec.singleEggsCount = pieces;
            rec.notes = prodNotes.trim() || undefined;
          });
        });
        networkSyncManager.triggerSync();
        setProdRecordModal(false);
        setProdCrates('');
        setProdPieces('');
        setProdCracked('');
        setProdCrackReason('Cage Belt / Friction');
        setProdNotes('');
        await reloadProduction();
        if (onBatchUpdated) onBatchUpdated();
        Alert.alert('Saved Offline', 'Egg harvest recorded locally! Will sync when connected.');
        return;
      } catch (localDbErr) {
        console.error('Failed to save egg log locally:', localDbErr);
      }
      Alert.alert('Error', err.message || 'Failed to record egg production');
    } finally {
      setSubmittingProd(false);
    }
  };

    const handleOpenBatchBulkModal = async () => {
    setBatchBulkModal(true);
    try {
      setLoadingBatchMissing(true);
      const res = await getMissingEggProductionDates(batch.id, token, 7);
      if (res.missing_dates && res.missing_dates.length > 0) {
        setBatchBulkEntries(
          res.missing_dates.map((d, idx) => ({
            id: `bb_${d}_${idx}`,
            date: d,
            crates: '',
            pieces: '',
            cracked: '',
            notes: '',
          }))
        );
      } else {
        const today = new Date();
        const defaultDays = [1, 2, 3].map((offset) => {
          const d = new Date(today);
          d.setDate(today.getDate() - offset);
          const dtStr = d.toISOString().split('T')[0];
          return {
            id: `bb_${dtStr}_${offset}`,
            date: dtStr,
            crates: '',
            pieces: '',
            cracked: '',
            notes: '',
          };
        });
        setBatchBulkEntries(defaultDays);
      }
    } catch {
      const today = new Date();
      const defaultDays = [1, 2, 3].map((offset) => {
        const d = new Date(today);
        d.setDate(today.getDate() - offset);
        const dtStr = d.toISOString().split('T')[0];
        return {
          id: `bb_${dtStr}_${offset}`,
          date: dtStr,
          crates: '',
          pieces: '',
          cracked: '',
          notes: '',
        };
      });
      setBatchBulkEntries(defaultDays);
    } finally {
      setLoadingBatchMissing(false);
    }
  };

  const handleCopyFirstDayBatchBulk = () => {
    if (batchBulkEntries.length === 0) return;
    const firstCrates = batchBulkEntries[0].crates;
    const firstPieces = batchBulkEntries[0].pieces;
    if (!firstCrates && !firstPieces) {
      Alert.alert('Notice', 'Enter crates in Day 1 first to copy across all days.');
      return;
    }
    setBatchBulkEntries((prev) =>
      prev.map((e, idx) => (idx === 0 ? e : { ...e, crates: firstCrates, pieces: firstPieces }))
    );
  };

  const batchBulkSummary = useMemo(() => {
    let totalCrates = 0;
    let totalPieces = 0;
    let totalCracked = 0;
    let invalidPieces = false;

    for (const e of batchBulkEntries) {
      const c = parseInt(e.crates) || 0;
      const p = parseInt(e.pieces) || 0;
      const cr = parseInt(e.cracked) || 0;
      if (p >= 30) invalidPieces = true;
      totalCrates += c;
      totalPieces += p;
      totalCracked += cr;
    }

    const totalEggs = totalCrates * 30 + totalPieces;
    const goodEggs = Math.max(0, totalEggs - totalCracked);
    return {
      daysCount: batchBulkEntries.length,
      totalCrates,
      totalPieces,
      totalCracked,
      totalEggs,
      goodEggs,
      invalidPieces,
    };
  }, [batchBulkEntries]);

  const handleSaveBatchBulkProduction = async () => {
    if (batchBulkEntries.length === 0) {
      Alert.alert('Validation Error', 'No date entries to record.');
      return;
    }
    if (batchBulkSummary.invalidPieces) {
      Alert.alert(
        'Validation Error',
        'Loose pieces must be strictly less than 30 (30 pieces = 1 crate). Please convert to crates.'
      );
      return;
    }

    const validEntries = batchBulkEntries.filter((e) => {
      const c = parseInt(e.crates) || 0;
      const p = parseInt(e.pieces) || 0;
      return c > 0 || p > 0;
    });

    if (validEntries.length === 0) {
      Alert.alert('Validation Error', 'Please enter crates or pieces for at least one day.');
      return;
    }

    try {
      setSubmittingBatchBulk(true);
      const res = await recordBulkEggProduction(
        {
          branch_id: batch.farm_id,
          farm_id: batch.farm_id,
          flock_id: batch.id,
          entries: validEntries.map((e) => ({
            log_date: e.date,
            crates: parseInt(e.crates) || 0,
            pieces: parseInt(e.pieces) || 0,
            cracked_pieces: parseInt(e.cracked) || 0,
            notes: e.notes.trim() || undefined,
          })),
        },
        token
      );
      setBatchBulkModal(false);
      await reloadProduction();
      if (onBatchUpdated) onBatchUpdated();
      Alert.alert('Bulk Recorded', res.message || `Saved ${validEntries.length} harvest days successfully!`);
    } catch (err: any) {
      // Offline fallback: write multiple records to WatermelonDB in one transaction
      try {
        await database.write(async () => {
          for (const e of validEntries) {
            const crates = parseInt(e.crates) || 0;
            const pieces = parseInt(e.pieces) || 0;
            const cracked = parseInt(e.cracked) || 0;
            const total = crates * 30 + pieces;
            const good = Math.max(0, total - cracked);
            await database.get<DailyEggLog>('daily_egg_logs').create((rec) => {
              rec.organizationId = batch.organization_id || '';
              rec.farmId = batch.farm_id;
              rec.flockId = batch.id;
              rec.logDate = e.date;
              rec.goodEggs = good;
              rec.crackedEggs = cracked;
              rec.brokenEggs = 0;
              rec.totalEggs = total;
              rec.cratesCount = crates;
              rec.singleEggsCount = pieces;
              rec.notes = e.notes.trim() || undefined;
            });
          }
        });
        networkSyncManager.triggerSync();
        setBatchBulkModal(false);
        await reloadProduction();
        if (onBatchUpdated) onBatchUpdated();
        Alert.alert('Saved Offline', `Saved ${validEntries.length} harvest days locally! Will sync when connected.`);
        return;
      } catch (localDbErr) {
        console.error('Failed to save bulk eggs locally in BatchDetail:', localDbErr);
      }
      Alert.alert('Error', err.message || 'Failed to save bulk production');
    } finally {
      setSubmittingBatchBulk(false);
    }
  };

  const handleSaveCratePrice = async () => {
    const price = parseFloat(prodPriceInput);
    if (!price || price <= 0) {
      Alert.alert('Validation Error', 'Please enter a valid price per crate in ₦.');
      return;
    }
    try {
      setSavingPrice(true);
      await updateBatchEggPrice(batch.id, price, token);
      Alert.alert('Success', `Crate price saved as ₦${price.toLocaleString()}/crate.`);
      setProdPriceModal(false);
      await reloadProduction();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to update crate price');
    } finally {
      setSavingPrice(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [batch.id]);

  if (visible === false) return null;

  // Handle Mark Administered
  const handleConfirmAdminister = async () => {
    if (!selectedTask) return;
    try {
      setAdministering(true);
      const res = await logBatchCare(
        batch.id,
        {
          template_id: selectedTask.id,
          care_type: selectedTask.care_type,
          title: selectedTask.title,
          product_name: selectedTask.product_name,
          dosage: selectedTask.dosage,
          cost: 0,
          notes: adminNotes.trim() || undefined,
        },
        token
      );
      // Immediately update local careLogs state so the user sees it in Care History immediately
      setCareLogs((prev) => [res, ...prev.filter((c) => c.id !== res.id)]);
      // Mark task as administered in current schedule state
      setSchedule((prev) => {
        if (!prev) return prev;
        const markItem = (it: ScheduleItem): ScheduleItem =>
          it.id === selectedTask.id ? { ...it, status: 'completed' } : it;
        return {
          ...prev,
          due_this_week: prev.due_this_week.map(markItem),
          upcoming: prev.upcoming.map(markItem),
          past_schedule: prev.past_schedule.map(markItem),
          completed: [
            { ...selectedTask, status: 'completed' },
            ...prev.completed.filter((c) => c.id !== selectedTask.id),
          ],
          completed_tasks: prev.completed_tasks + 1,
        };
      });
      setAdministerModalOpen(false);
      Alert.alert(
        res.is_offline ? 'Saved Offline' : 'Success',
        res.is_offline
          ? `Administered: ${selectedTask.title}\n(Recorded locally! Will sync when connected).`
          : `Administered: ${selectedTask.title}`
      );
      if (onBatchUpdated) onBatchUpdated();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to record care log');
    } finally {
      setAdministering(false);
    }
  };

  // Handle Add Custom Routine Method
  const handleSaveCustomMethod = async () => {
    if (!customTitle.trim()) {
      Alert.alert('Validation Error', 'Please enter a method title.');
      return;
    }
    const finalCareType = customCareType === 'custom' ? (customCustomCareType.trim() || 'Custom') : customCareType;
    try {
      setSavingCustom(true);
      const createdItems = await addCustomScheduleItems(
        batch.id,
        {
          week_number: parseInt(customWeek) || 1,
          care_type: finalCareType,
          title: customTitle.trim(),
          description: customDesc.trim() || undefined,
          product_name: customProduct.trim() || undefined,
          dosage: customDosage.trim() || undefined,
          administration_method: customMethod,
          is_critical: false,
        },
        token
      );
      setSchedule((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          upcoming: [...(createdItems || []), ...prev.upcoming],
          total_tasks: prev.total_tasks + (createdItems?.length || 1),
        };
      });
      Alert.alert('Success', 'Custom care routine method added to batch schedule!');
      setCustomMethodModalOpen(false);
      setCustomTitle('');
      setCustomProduct('');
      setCustomDosage('');
      setCustomDesc('');
      setCustomCustomCareType('');
      if (onBatchUpdated) onBatchUpdated();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save custom method');
    } finally {
      setSavingCustom(false);
    }
  };

  // Photo Evidence Helpers
  const handleSnapPhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Needed', 'Camera access is required to take photo evidence.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        quality: 0.7,
        allowsEditing: false,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setUploadingPhoto(true);
        const uploadRes = await uploadMortalityPhotoMobile(asset.uri, token);
        setMortPhotos((prev) => [...prev, { uri: asset.uri, url: uploadRes.url, hash: uploadRes.hash }]);
      }
    } catch (err: any) {
      Alert.alert('Verification Rejected', err.message || 'Failed to capture photo evidence');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handlePickPhoto = async () => {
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
        const uploadRes = await uploadMortalityPhotoMobile(asset.uri, token);
        setMortPhotos((prev) => [...prev, { uri: asset.uri, url: uploadRes.url, hash: uploadRes.hash }]);
      }
    } catch (err: any) {
      Alert.alert('Verification Rejected', err.message || 'Failed to select photo evidence');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = (idx: number) => {
    setMortPhotos((prev) => prev.filter((_, i) => i !== idx));
  };

  // Handle Record Mortality (Species-Aware & Strict Evidence)
  const handleSaveMortality = async () => {
    const count = parseInt(mortCount);
    const speciesNoun = batch.species === 'chicken' ? 'birds' : `${batch.species || 'livestock'}`;
    if (!count || count <= 0) {
      Alert.alert('Validation Error', `Please enter a valid count of dead ${speciesNoun}.`);
      return;
    }
    if (mortReason === 'Other' && !mortCustomCause.trim()) {
      Alert.alert('Validation Error', 'Please specify the custom suspected cause.');
      return;
    }
    if (!mortObservationNotes.trim()) {
      Alert.alert('Validation Error', 'Observation symptoms (before or during discovery) are required.');
      return;
    }
    if (!mortPostMortemNotes.trim()) {
      Alert.alert('Validation Error', 'Post-mortem examination notes are required.');
      return;
    }
    if (mortPhotos.length === 0) {
      Alert.alert('Evidence Required', 'At least one photo evidence of the dead animal is strictly required.');
      return;
    }

    try {
      setSavingMortality(true);
      await recordBatchMortality(
        batch.id,
        {
          count,
          suspected_cause: mortReason,
          custom_cause: mortReason === 'Other' ? mortCustomCause.trim() : undefined,
          observation_notes: mortObservationNotes.trim(),
          post_mortem_notes: mortPostMortemNotes.trim(),
          photo_url: mortPhotos[0]?.url,
          photo_urls: mortPhotos.map((p) => p.url),
          photo_hashes: mortPhotos.map((p) => p.hash),
          notes: mortNotes.trim() || undefined,
        },
        token
      );
      Alert.alert('Recorded', `${count} mortality recorded. Flock count updated.`);
      setMortalityModalOpen(false);
      setMortCount('1');
      setMortReason('Natural / Weakness / Stunt');
      setMortCustomCause('');
      setMortObservationNotes('');
      setMortPostMortemNotes('');
      setMortPhotos([]);
      setMortNotes('');
      await loadData();
      if (onBatchUpdated) onBatchUpdated();
    } catch (err: any) {
      // Offline fallback: write directly to WatermelonDB mortality_logs and update local flock count
      try {
        await database.write(async () => {
          await database.get<MortalityLog>('mortality_logs').create((rec) => {
            rec.organizationId = batch.organization_id || '';
            rec.farmId = batch.farm_id;
            rec.flockId = batch.id;
            rec.logDate = new Date().toISOString().slice(0, 10);
            rec.count = count;
            rec.knownReason = mortReason === 'Other' ? mortCustomCause.trim() : mortReason;
            rec.photoUrl = mortPhotos[0]?.url || undefined;
            rec.notes = (mortObservationNotes.trim() + ' ' + mortNotes.trim()).trim() || undefined;
          });
          try {
            const flock = await database.get<FlockModel>('flocks').find(batch.id);
            await flock.update((f) => {
              f.currentCount = Math.max(0, f.currentCount - count);
            });
          } catch {}
        });
        networkSyncManager.triggerSync();
        setMortalityModalOpen(false);
        setMortCount('1');
        setMortReason('Natural / Weakness / Stunt');
        setMortCustomCause('');
        setMortObservationNotes('');
        setMortPostMortemNotes('');
        setMortPhotos([]);
        setMortNotes('');
        Alert.alert('Saved Offline', `${count} mortality recorded locally. Flock count decremented.`);
        await loadData();
        if (onBatchUpdated) onBatchUpdated();
        return;
      } catch (localDbErr) {
        console.error('Failed to save mortality locally in BatchDetail:', localDbErr);
      }
      Alert.alert('Verification Rejected', err.message || 'Failed to record mortality');
    } finally {
      setSavingMortality(false);
    }
  };

  // Handle Ad-hoc Care Log
  const handleSaveAdHoc = async () => {
    if (!adHocTitle.trim()) {
      Alert.alert('Validation Error', 'Please enter a treatment title.');
      return;
    }
    const finalCareType = adHocCareType === 'custom' ? (adHocCustomCareType.trim() || 'Custom') : adHocCareType;
    try {
      setSavingAdHoc(true);
      const payload: any = {
        care_type: finalCareType,
        title: adHocTitle.trim(),
        administered_date: adHocDate,
        product_name: adHocProduct.trim() || undefined,
        dosage: adHocDosage.trim() || undefined,
        route: adHocRoute,
        cost: 0,
        notes: adHocNotes.trim() ? `[Route: ${adHocRoute}] ${adHocNotes.trim()}` : `Route: ${adHocRoute}`,
      };
      if (adHocMode === 'range') {
        payload.start_date = adHocDate;
        payload.end_date = adHocEndDate;
        payload.duration_days = adHocDuration;
      }
      const res = await logBatchCare(batch.id, payload, token);
      // Immediately update local careLogs state so the user sees it in Care History immediately
      setCareLogs((prev) => [res, ...prev.filter((c) => c.id !== res.id)]);
      Alert.alert(
        res.is_offline ? 'Saved Offline' : 'Success',
        res.is_offline
          ? (adHocMode === 'range'
              ? `${adHocDuration}-Day Treatment Course recorded locally! Will sync when connected.`
              : 'Care event recorded locally! Will sync when connected.')
          : (adHocMode === 'range' ? `${adHocDuration}-Day Treatment Course recorded.` : 'Care event logged.')
      );
      setAdHocModalOpen(false);
      setAdHocTitle('');
      setAdHocCustomCareType('');
      setAdHocProduct('');
      setAdHocDosage('');
      setAdHocNotes('');
      if (onBatchUpdated) onBatchUpdated();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save care log');
    } finally {
      setSavingAdHoc(false);
    }
  };

  const currentCount = metrics?.current_count ?? batch.current_count;
  const initialCount = metrics?.initial_count ?? batch.initial_count;
  const totalMortality = metrics?.total_mortality ?? 0;
  const mortalityPct = metrics?.mortality_pct ?? 0.0;
  const totalInvestment = metrics?.total_investment ?? (batch.total_cost || 0);

  const loadBatchClimate = async () => {
    if (!token || !batch?.id) return;
    try {
      setLoadingClimate(true);
      const res = await getBatchEnvironmentData(batch.id, token);
      setClimateData(res);
    } catch {
      // offline fallback
    } finally {
      setLoadingClimate(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'climate') {
      loadBatchClimate();
      fetch('https://api.open-meteo.com/v1/forecast?latitude=7.3775&longitude=3.9470&current=temperature_2m,relative_humidity_2m')
        .then((r) => r.json())
        .then((w) => {
          if (w.current?.temperature_2m != null) {
            const t = Math.round(w.current.temperature_2m * 10) / 10;
            setAmbientFetchedTemp(t);
            setClimateTempInput(String(t));
          }
          if (w.current?.relative_humidity_2m != null) {
            setClimateHumInput(String(Math.round(w.current.relative_humidity_2m)));
          }
        })
        .catch(() => {});
    }
  }, [activeTab, batch?.id, token]);

  const handleSaveClimateReading = async () => {
    const t = parseFloat(climateTempInput);
    if (isNaN(t) || t < 0 || t > 55) {
      Alert.alert('Invalid Temperature', 'Enter a valid temperature between 0°C and 55°C.');
      return;
    }
    const h = climateHumInput ? parseFloat(climateHumInput) : undefined;
    if (h !== undefined && (isNaN(h) || h < 0 || h > 100)) {
      Alert.alert('Invalid Humidity', 'Humidity percentage must be between 0% and 100%.');
      return;
    }

    try {
      setSubmittingClimate(true);
      await recordEnvironmentLog(
        {
          flock_id: batch.id,
          house_id: batch.house_id || undefined,
          farm_id: batch.farm_id,
          temperature_celsius: t,
          humidity_pct: h,
          notes: climateNotesInput || undefined,
          is_manual: true,
        },
        token
      );
      setClimateLogModal(false);
      setClimateNotesInput('');
      Alert.alert('Reading Saved', `Temperature of ${t}°C recorded for this pen.`);
      await loadBatchClimate();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save environmental log.');
    } finally {
      setSubmittingClimate(false);
    }
  };

  const getClimateVerdictStyle = (level?: string) => {
    switch (level) {
      case 'favorable':
        return { bg: '#f0fdf4', border: '#bbf7d0', text: '#15803d', label: 'Favorable Microclimate' };
      case 'concerning':
        return { bg: '#fff1f2', border: '#fecdd3', text: '#be123c', label: 'Heat Stress Flagged' };
      case 'mild':
        return { bg: '#f0f9ff', border: '#bae6fd', text: '#0369a1', label: 'Mild Fluctuations' };
      default:
        return { bg: '#f4f4f5', border: '#e4e4e7', text: '#52525b', label: 'Baseline Monitoring' };
    }
  };

  const climateVerdictStyle = getClimateVerdictStyle(climateData?.summary_30d?.verdict_level);

  // Edge Swipe-Back gesture handler (slide left-to-right to go back)
  const panResponder = useMemo(() => {
    return PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        return evt.nativeEvent.pageX < 45 && gestureState.dx > 25 && Math.abs(gestureState.dy) < 30;
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx > 60 && Math.abs(gestureState.vy) < 1.5) {
          if (onClose) onClose();
        }
      },
    });
  }, [onClose]);

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.backBtn} activeOpacity={0.7}>
          <ArrowLeft size={18} color="#09090b" />
          <Text style={styles.backBtnText}>Batches</Text>
        </TouchableOpacity>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.batchTitle} numberOfLines={1}>{batch.batch_name}</Text>
          <View style={styles.badgeRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{batch.species} • {batch.species_type}</Text>
            </View>
            <View style={[styles.badge, styles.badgeActive]}>
              <Text style={styles.badgeActiveText}>{batch.status}</Text>
            </View>
            <Text style={styles.ageText}>
              Age: Wk {schedule?.current_age_weeks ?? batch.current_age_weeks} ({schedule?.current_age_days ?? batch.current_age_days}d)
            </Text>
          </View>
        </View>
      </View>

        {/* Quick KPI Strip */}
        <View style={styles.kpiStrip}>
          <View style={styles.kpiCol}>
            <Text style={styles.kpiLabel}>Live Count</Text>
            <Text style={styles.kpiVal}>{currentCount} <Text style={styles.kpiSub}>/ {initialCount}</Text></Text>
          </View>
          <View style={styles.kpiCol}>
            <Text style={styles.kpiLabel}>Total Deaths</Text>
            <Text style={[styles.kpiVal, { color: '#ef4444' }]}>{totalMortality} <Text style={styles.kpiSub}>({mortalityPct}%)</Text></Text>
          </View>
          {!isWorker ? (
            <View style={styles.kpiCol}>
              <Text style={styles.kpiLabel}>Total Invested</Text>
              <Text style={styles.kpiVal}>₦{Math.round(totalInvestment / 1000)}k</Text>
            </View>
          ) : (
            <View style={styles.kpiCol}>
              <Text style={styles.kpiLabel}>Batch Status</Text>
              <Text style={[styles.kpiVal, { color: '#16a34a' }]}>{batch.status || 'Active'}</Text>
            </View>
          )}
        </View>

        {/* Horizontal Navigation Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabBar}>
          {[
            { id: 'schedule', label: 'Schedule', badge: schedule?.due_this_week.length },
            { id: 'logs', label: 'Care Logs', badge: careLogs.length },
            { id: 'mortality', label: 'Mortality', badge: totalMortality > 0 ? totalMortality : undefined },
            { id: 'production', label: '🥚 Production', badge: prodData?.stats?.records_count },
            { id: 'climate', label: '🌡️ Climate', badge: climateData?.recent_logs?.length },
            ...(!isWorker
              ? [
                  { id: 'feed-profit', label: 'Feed Configuration' },
                  { id: 'expenses', label: 'Expenses' },
                  { id: 'sales', label: 'Sales' },
                ]
              : []),
          ].map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => setActiveTab(tab.id as any)}
                style={[styles.tabChip, isSelected && styles.tabChipActive]}
              >
                <Text style={[styles.tabChipText, isSelected && styles.tabChipTextActive]}>
                  {tab.label}
                </Text>
                {tab.badge !== undefined && tab.badge > 0 && (
                  <View style={[styles.tabBadge, isSelected && styles.tabBadgeActive]}>
                    <Text style={[styles.tabBadgeText, isSelected && styles.tabBadgeTextActive]}>
                      {tab.badge}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Content Area */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color="#09090b" />
            <Text style={styles.loadingText}>Loading care schedule &amp; logs...</Text>
          </View>
        ) : (
          <ScrollView style={styles.contentScroll} showsVerticalScrollIndicator={false}>
            {/* TAB: SCHEDULE */}
            {activeTab === 'schedule' && (
              <View style={styles.tabSection}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Vaccination &amp; Care Schedule</Text>
                  <TouchableOpacity
                    onPress={() => setCustomMethodModalOpen(true)}
                    style={styles.actionBtnSmall}
                  >
                    <Plus size={13} color="#09090b" />
                    <Text style={styles.actionBtnSmallText}>Custom Method</Text>
                  </TouchableOpacity>
                </View>

                {/* Due This Week */}
                <Text style={styles.subSectionTitle}>⏰ Due This Week ({schedule?.due_this_week.length || 0})</Text>
                {(!schedule?.due_this_week || schedule.due_this_week.length === 0) ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>No tasks due this week.</Text>
                  </View>
                ) : (
                  schedule.due_this_week.map((item) => (
                    <View key={item.id} style={styles.dueCard}>
                      <View style={{ flex: 1 }}>
                        <View style={styles.taskTitleRow}>
                          <Text style={styles.taskTypeTag}>{item.care_type}</Text>
                          {item.is_custom && <Text style={styles.customTag}>Custom</Text>}
                          <Text style={styles.taskTitle}>{item.title}</Text>
                        </View>
                        {item.description && <Text style={styles.taskDesc}>{item.description}</Text>}
                        {item.product_name && (
                          <Text style={styles.taskProduct}>
                            💊 {item.product_name} {item.dosage ? `• ${item.dosage}` : ''}
                          </Text>
                        )}
                      </View>
                      <TouchableOpacity
                        onPress={() => {
                          setSelectedTask(item);
                          setAdminNotes('');
                          setAdministerModalOpen(true);
                        }}
                        style={styles.administerBtn}
                      >
                        <CheckCircle2 size={14} color="#ffffff" />
                        <Text style={styles.administerBtnText}>Mark Done</Text>
                      </TouchableOpacity>
                    </View>
                  ))
                )}

                {/* Upcoming */}
                <Text style={[styles.subSectionTitle, { marginTop: 18 }]}>
                  📅 Upcoming Tasks ({schedule?.upcoming.length || 0})
                </Text>
                {(!schedule?.upcoming || schedule.upcoming.length === 0) ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>No future routine tasks.</Text>
                  </View>
                ) : (
                  schedule.upcoming.map((item) => (
                    <View key={item.id} style={styles.upcomingRow}>
                      <View style={styles.weekPill}>
                        <Text style={styles.weekPillLabel}>Wk</Text>
                        <Text style={styles.weekPillVal}>{item.week_number}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.upcomingTitle}>{item.title}</Text>
                        <Text style={styles.upcomingSub}>
                          Due: {item.due_date || 'Scheduled'} {item.product_name ? `• ${item.product_name}` : ''}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => {
                          setSelectedTask(item);
                          setAdminNotes('');
                          setAdministerModalOpen(true);
                        }}
                        style={styles.logPillBtn}
                      >
                        <Text style={styles.logPillText}>Log</Text>
                      </TouchableOpacity>
                    </View>
                  ))
                )}

                {/* Completed */}
                {schedule?.completed && schedule.completed.length > 0 && (
                  <View style={{ marginTop: 18 }}>
                    <Text style={styles.subSectionTitle}>
                      ✅ Completed Tasks ({schedule.completed.length})
                    </Text>
                    {schedule.completed.map((item) => (
                      <View key={item.id} style={styles.completedRow}>
                        <CheckCircle2 size={16} color="#16a34a" />
                        <View style={{ flex: 1, marginLeft: 8 }}>
                          <Text style={styles.completedTitle}>{item.title}</Text>
                          <Text style={styles.completedSub}>
                            Done {item.administered_date} by {item.administered_by_name || 'Staff'}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}

            {/* TAB: CARE LOGS */}
            {activeTab === 'logs' && (
              <View style={styles.tabSection}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Treatment &amp; Care Logs</Text>
                  <TouchableOpacity
                    onPress={() => setAdHocModalOpen(true)}
                    style={styles.actionBtnSmall}
                  >
                    <Plus size={13} color="#09090b" />
                    <Text style={styles.actionBtnSmallText}>+ Log Care</Text>
                  </TouchableOpacity>
                </View>

                {careLogs.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>No care records logged yet.</Text>
                  </View>
                ) : (
                  careLogs.map((log) => (
                    <View key={log.id} style={styles.logCard}>
                      <View style={styles.logTopRow}>
                        <Text style={styles.logTitle}>{log.title}</Text>
                        <Text style={styles.logDate}>{log.administered_date}</Text>
                      </View>
                      <View style={styles.logBadgeRow}>
                        <View style={styles.careTypePill}>
                          <Text style={styles.careTypePillText}>{log.care_type}</Text>
                        </View>
                        {log.course_id && (
                          <View style={styles.courseBadgePill}>
                            <Text style={styles.courseBadgePillText}>
                              💊 Day {log.course_day_number || 1} of {log.course_total_days || 1}
                            </Text>
                          </View>
                        )}
                      </View>
                      {log.product_name && (
                        <Text style={styles.logProduct}>
                          {log.product_name} {log.dosage ? `(${log.dosage})` : ''}
                        </Text>
                      )}
                      {log.notes && <Text style={styles.logNotes}>"{log.notes}"</Text>}
                      <View style={styles.logFooter}>
                        <Text style={styles.logAuthor}>By {log.administered_by_name || 'Staff'}</Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {/* TAB: MORTALITY */}
            {activeTab === 'mortality' && (
              <View style={styles.tabSection}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Mortality Records</Text>
                  <TouchableOpacity
                    onPress={() => setMortalityModalOpen(true)}
                    style={[styles.actionBtnSmall, { backgroundColor: '#ef4444', borderColor: '#ef4444' }]}
                  >
                    <Skull size={13} color="#ffffff" />
                    <Text style={[styles.actionBtnSmallText, { color: '#ffffff' }]}>Record Mortality</Text>
                  </TouchableOpacity>
                </View>

                {mortalityRecords.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>No mortality recorded for this batch.</Text>
                  </View>
                ) : (
                  mortalityRecords.map((m) => {
                    const photos = m.photo_urls && m.photo_urls.length > 0
                      ? m.photo_urls
                      : m.photo_url
                      ? [m.photo_url]
                      : [];
                    const displayCause = m.display_cause || m.suspected_cause || m.known_reason || 'Unknown';

                    return (
                      <View key={m.id} style={styles.mortCard}>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                            <Text style={styles.mortCount}>
                              -{m.count} {batch.species === 'chicken' ? 'dead birds' : `${batch.species || 'dead'}`}
                            </Text>
                            <View style={[styles.careTypePill, { backgroundColor: '#fee2e2', borderColor: '#fca5a5' }]}>
                              <Text style={[styles.careTypePillText, { color: '#dc2626' }]}>{displayCause}</Text>
                            </View>
                          </View>

                          {m.observation_notes ? (
                            <Text style={styles.mortNotes}>
                              <Text style={{ fontWeight: '700', color: '#3f3f46' }}>Symptoms: </Text>
                              {m.observation_notes}
                            </Text>
                          ) : null}

                          {m.post_mortem_notes ? (
                            <Text style={[styles.mortNotes, { marginTop: 2 }]}>
                              <Text style={{ fontWeight: '700', color: '#3f3f46' }}>Post-Mortem: </Text>
                              {m.post_mortem_notes}
                            </Text>
                          ) : null}

                          {photos.length > 0 && (
                            <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
                              {photos.map((pUrl: string, pIdx: number) => (
                                <TouchableOpacity
                                  key={pIdx}
                                  onPress={() => setLightboxPhotoUri(pUrl)}
                                  style={{
                                    width: 44,
                                    height: 44,
                                    borderRadius: 8,
                                    overflow: 'hidden',
                                    borderWidth: 1,
                                    borderColor: '#e4e4e7',
                                  }}
                                >
                                  <Image
                                    source={{ uri: resolveImageUrl(pUrl) }}
                                    style={{ width: '100%', height: '100%' }}
                                    resizeMode="cover"
                                  />
                                </TouchableOpacity>
                              ))}
                            </View>
                          )}
                        </View>
                        <View style={{ alignItems: 'flex-end', justifyContent: 'flex-start' }}>
                          <Text style={styles.mortDate}>{m.log_date}</Text>
                          <Text style={styles.mortAuthor}>By {m.author_name || 'Staff'}</Text>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            )}

            {/* TAB: EGG PRODUCTION */}
            {activeTab === 'production' && (
              <View style={styles.tabSection}>
                {/* 1. Production KPIs Grid */}
                <View style={styles.prodKpiGrid}>
                  {/* Current Lay Rate */}
                  <View style={styles.prodKpiCard}>
                    <View style={styles.prodKpiHeader}>
                      <Text style={styles.prodKpiLabel}>Hen-Day Lay Rate</Text>
                      {prodData?.stats?.change_pct !== undefined && prodData.stats.change_pct !== 0 && (
                        <View
                          style={[
                            styles.trendBadge,
                            prodData.stats.change_pct > 0 ? styles.trendUp : styles.trendDown,
                          ]}
                        >
                          {prodData.stats.change_pct > 0 ? (
                            <TrendingUp size={10} color="#15803d" />
                          ) : (
                            <TrendingDown size={10} color="#dc2626" />
                          )}
                          <Text
                            style={[
                              styles.trendText,
                              prodData.stats.change_pct > 0 ? { color: '#15803d' } : { color: '#dc2626' },
                            ]}
                          >
                            {prodData.stats.change_pct > 0 ? `+${prodData.stats.change_pct}%` : `${prodData.stats.change_pct}%`}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.prodKpiValue}>
                      {prodData?.stats?.current_lay_rate ? `${prodData.stats.current_lay_rate}%` : '--'}
                    </Text>
                    <Text style={styles.prodKpiSub}>
                      7d rolling: {prodData?.stats?.last7_avg ?? 0}% · Target: 80%
                    </Text>
                  </View>

                  {/* Total Harvested */}
                  <View style={styles.prodKpiCard}>
                    <Text style={styles.prodKpiLabel}>Total Harvested</Text>
                    <Text style={styles.prodKpiValue}>
                      {(prodData?.stats?.total_eggs || 0).toLocaleString()}{' '}
                      <Text style={{ fontSize: 13, fontWeight: '700', color: '#71717a' }}>eggs</Text>
                    </Text>
                    <Text style={styles.prodKpiSub}>
                      {(prodData?.stats?.total_crates || 0).toLocaleString()} crt · {prodData?.stats?.total_pieces || 0} pcs
                    </Text>
                  </View>

                  {/* Good vs Cracked */}
                  <View style={styles.prodKpiCard}>
                    <Text style={styles.prodKpiLabel}>Good vs Cracked</Text>
                    <Text style={[styles.prodKpiValue, { color: '#16a34a' }]}>
                      {(prodData?.stats?.total_good || 0).toLocaleString()}{' '}
                      <Text style={{ fontSize: 13, fontWeight: '700', color: '#71717a' }}>good</Text>
                    </Text>
                    <Text style={[styles.prodKpiSub, { color: '#d97706' }]}>
                      {prodData?.stats?.total_cracked || 0} cracked pieces
                    </Text>
                  </View>

                  {/* Crate Price & Valuation (Admin Only) */}
                  {!isWorker && (
                    <View style={styles.prodKpiCard}>
                      <View style={styles.prodKpiHeader}>
                        <Text style={styles.prodKpiLabel}>Price / Crate</Text>
                        <TouchableOpacity
                          onPress={() => setProdPriceModal(true)}
                          style={styles.setPricePill}
                        >
                          <Text style={styles.setPricePillText}>Edit</Text>
                        </TouchableOpacity>
                      </View>
                      <Text style={styles.prodKpiValue}>
                        {prodData?.flock?.price_per_crate ? `₦${prodData.flock.price_per_crate.toLocaleString()}` : 'Not Set'}
                      </Text>
                      <Text style={styles.prodKpiSub}>
                        Valuation: ₦{Math.round(prodData?.stats?.total_valuation || 0).toLocaleString()}
                      </Text>
                    </View>
                  )}
                </View>

                {/* 2. Diagnostic & Health Alerts */}
                {prodData?.stats?.decline_alert && (
                  <View style={[styles.alertCardSmall, styles.alertCardCritical]}>
                    <AlertTriangle size={18} color="#dc2626" style={{ marginTop: 2 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.alertCardTitle, { color: '#b91c1c' }]}>
                        Lay Rate Decline Alert &bull; {prodData.stats.change_pct}% Drop
                      </Text>
                      <Text style={styles.alertCardSub}>
                        Egg production has dropped significantly compared to the previous 7-day baseline. Inspect feed intake, water availability, ventilation, or sudden disease symptoms immediately.
                      </Text>
                    </View>
                  </View>
                )}

                {prodData?.stats?.low_rate_alert && (
                  <View style={[styles.alertCardSmall, { backgroundColor: '#fffbeb', borderColor: '#fde68a' }]}>
                    <Info size={18} color="#d97706" style={{ marginTop: 2 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.alertCardTitle, { color: '#b45309' }]}>
                        Suboptimal Lay Rate &bull; {prodData.stats.current_lay_rate}% (Target 80%)
                      </Text>
                      <Text style={styles.alertCardSub}>
                        The flock is currently laying below standard commercial benchmark. Review feed crude protein levels and flock age schedule.
                      </Text>
                    </View>
                  </View>
                )}

                {/* 3. Action Buttons */}
                <View style={styles.prodActionRow}>
                  <TouchableOpacity
                    onPress={() => setProdRecordModal(true)}
                    style={styles.prodRecordBtn}
                  >
                    <Egg size={16} color="#ffffff" />
                    <Text style={styles.prodRecordBtnText}>+ Record Harvest</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setProdPriceModal(true)}
                    style={styles.prodPriceBtn}
                  >
                    <Coins size={16} color="#09090b" />
                    <Text style={styles.prodPriceBtnText}>Configure Price</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleOpenBatchBulkModal}
                    style={styles.prodBulkBtn}
                  >
                    <Zap size={14} color="#92400e" />
                    <Text style={styles.prodBulkBtnText}>Bulk</Text>
                  </TouchableOpacity>
                </View>

                {/* 4. Harvest Ledger */}
                <View style={styles.prodLedgerHeader}>
                  <View>
                    <Text style={styles.sectionTitle}>Daily Harvest History</Text>
                    <Text style={{ fontSize: 11, color: '#71717a' }}>
                      {prodData?.ledger?.length || 0} production entry(ies) recorded
                    </Text>
                  </View>
                </View>

                {loadingProd ? (
                  <ActivityIndicator size="small" color="#09090b" style={{ marginVertical: 16 }} />
                ) : !prodData?.ledger || prodData.ledger.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>
                      No egg production recorded for this batch yet. Tap "+ Record Harvest" to log crates and pieces collected today.
                    </Text>
                  </View>
                ) : (
                  prodData.ledger.map((item) => (
                    <View key={item.id} style={styles.prodLedgerCard}>
                      <View style={styles.prodLedgerTop}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <View style={styles.eggIconWrap}>
                            <Egg size={14} color="#f59e0b" />
                          </View>
                          <Text style={styles.prodLedgerDate}>{item.log_date}</Text>
                        </View>
                        <View style={styles.prodLayRatePill}>
                          <Text style={styles.prodLayRatePillText}>
                            {item.lay_rate_pct ? `${item.lay_rate_pct.toFixed(1)}% Lay Rate` : 'Lay Rate --'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.prodLedgerNumbers}>
                        <View>
                          <Text style={styles.prodLedgerEggs}>
                            {item.total_eggs.toLocaleString()}{' '}
                            <Text style={{ fontSize: 11, fontWeight: '600', color: '#71717a' }}>total eggs</Text>
                          </Text>
                          <Text style={styles.prodLedgerBreakdown}>
                            {item.crates_count} crates · {item.single_eggs_count} pieces
                          </Text>
                        </View>

                        <View style={{ alignItems: 'flex-end' }}>
                          {!isWorker && item.egg_value ? (
                            <Text style={styles.prodLedgerValuation}>
                              ₦{Math.round(item.egg_value).toLocaleString()}
                            </Text>
                          ) : null}
                          <Text style={[styles.prodLedgerCracked, item.cracked_eggs > 0 && { color: '#dc2626' }]}>
                            {item.cracked_eggs > 0 ? `${item.cracked_eggs} cracked` : '0 cracks'}
                          </Text>
                          {item.crack_reason ? (
                            <Text style={{ fontSize: 10, color: '#b45309', fontWeight: '700', marginTop: 1 }}>
                              ⚡ {item.crack_reason}
                            </Text>
                          ) : null}
                        </View>
                      </View>

                      {item.notes ? (
                        <Text style={styles.prodLedgerNotes} numberOfLines={1}>
                          Note: {item.notes}
                        </Text>
                      ) : null}

                      {item.author_name ? (
                        <Text style={{ fontSize: 11, color: '#71717a', marginTop: 4, fontStyle: 'italic' }}>
                          Recorded by: {item.author_name}
                        </Text>
                      ) : null}
                    </View>
                  ))
                )}
              </View>
            )}

            {/* TAB: FEED CONFIGURATION */}
            {activeTab === 'feed-profit' && (
              <View style={styles.tabSection}>
                {/* 1. Available Bags Badge & Stock Depletion (Top Left) */}
                <View style={styles.stockSummaryCard}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.stockSummaryLabel}>Available Feed Stock</Text>
                      <Text style={styles.stockSummaryBags}>
                        {Number(feedProfitData?.available_stock_bags ?? 0).toFixed(1)}{' '}
                        <Text style={{ fontSize: 16, fontWeight: '700', color: '#71717a' }}>Bags</Text>
                      </Text>
                      <Text style={styles.stockSummaryKg}>
                        {Number(feedProfitData?.available_stock_kg ?? 0).toFixed(1)} kg remaining &bull;{' '}
                        {feedProfitData?.bag_size_kg || 25}kg = 1 bag
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.stockRunoutBadge,
                        (feedProfitData?.days_remaining ?? 999) <= 3 && styles.stockRunoutBadgeAlert,
                      ]}
                    >
                      <Text
                        style={[
                          styles.stockRunoutText,
                          (feedProfitData?.days_remaining ?? 999) <= 3 && { color: '#dc2626' },
                        ]}
                      >
                        ~{Number(feedProfitData?.days_remaining ?? 0).toFixed(1)} days left
                      </Text>
                      <Text style={styles.stockDepletionSub}>
                        -{Number(feedProfitData?.active_rate?.feed_per_day_kg ?? 0).toFixed(1)} kg/day
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Low Stock Alert Notice */}
                {feedProfitData && (feedProfitData.days_remaining ?? 999) <= 3 && (
                  <View style={[styles.alertCardSmall, styles.alertCardCritical]}>
                    <AlertTriangle size={18} color="#dc2626" style={{ marginTop: 2 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.alertCardTitle, { color: '#b91c1c' }]}>
                        Feed Depletion Warning &bull; {Number(feedProfitData.days_remaining).toFixed(1)}d Remaining
                      </Text>
                      <Text style={styles.alertCardSub}>
                        Stock is running low. At the current daily intake of{' '}
                        {Number(feedProfitData.active_rate?.feed_per_day_kg ?? 0).toFixed(1)}kg/day, this batch will run out in ~{Number(feedProfitData.days_remaining).toFixed(1)} day(s). Restock feed promptly.
                      </Text>
                    </View>
                  </View>
                )}

                {/* 2. Feeding Intelligence & FCR Engine */}
                {feedProfitData?.feeding_intelligence && (
                  <View style={styles.intelCard}>
                    <View style={styles.intelHeader}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Sparkles size={16} color="#4f46e5" />
                        <Text style={styles.intelTitle}>Feeding Intelligence &amp; FCR</Text>
                      </View>
                      <View style={styles.intelStatusBadge}>
                        <Text style={styles.intelStatusText}>
                          {feedProfitData.feeding_intelligence.status || 'Active'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.intelPillars}>
                      <View style={styles.pillarCol}>
                        <Text style={styles.pillarVal}>
                          {feedProfitData.feeding_intelligence.actual_g_per_bird_day}g
                        </Text>
                        <Text style={styles.pillarLabel}>Actual g/bird/day</Text>
                      </View>
                      <View style={styles.pillarCol}>
                        <Text style={styles.pillarVal}>
                          {feedProfitData.feeding_intelligence.expected_g_per_bird_day}g
                        </Text>
                        <Text style={styles.pillarLabel}>Expected Target</Text>
                      </View>
                      <View style={styles.pillarCol}>
                        <Text style={styles.pillarVal}>
                          {feedProfitData.feeding_intelligence.fcr
                            ? feedProfitData.feeding_intelligence.fcr.toFixed(2)
                            : '-'}
                        </Text>
                        <Text style={styles.pillarLabel}>FCR (Conversion)</Text>
                      </View>
                    </View>

                    {/* Current Chicken Weight Input */}
                    <View style={styles.weightCard}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <Text style={styles.weightLabel}>Current Chicken Weight</Text>
                        {feedProfitData.expected_bird_weight_grams ? (
                          <Text style={styles.weightTargetText}>
                            Age Benchmark: ~{Number(feedProfitData.expected_bird_weight_grams || 0).toLocaleString()}g
                          </Text>
                        ) : null}
                      </View>
                      <View style={styles.weightInputRow}>
                        <TextInput
                          style={styles.weightInput}
                          keyboardType="numeric"
                          placeholder="e.g. 1850"
                          placeholderTextColor="#a1a1aa"
                          value={feedRateBirdWeight}
                          onChangeText={setFeedRateBirdWeight}
                        />
                        <Text style={styles.weightUnitText}>grams</Text>
                        <TouchableOpacity
                          onPress={handleUpdateChickenWeight}
                          disabled={updatingWeight}
                          style={styles.weightBtn}
                        >
                          {updatingWeight ? (
                            <ActivityIndicator size="small" color="#ffffff" />
                          ) : (
                            <Text style={styles.weightBtnText}>Update Weight</Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Clinical Intelligence Bullets */}
                    <View style={styles.intelBullets}>
                      {feedProfitData.feeding_intelligence.bullets.map((b, idx) => (
                        <View key={idx} style={styles.bulletRow}>
                          <CheckCircle2 size={13} color="#16a34a" style={{ marginTop: 2 }} />
                          <Text style={styles.bulletText}>{b}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {/* 3. Daily Feed Rate Configuration Form */}
                <View style={styles.rateCard}>
                  <View style={styles.rateCardHeader}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Wheat size={16} color="#d97706" />
                      <Text style={styles.rateCardTitle}>Daily Feed Rate Configuration</Text>
                    </View>
                    <View style={styles.ratePill}>
                      <Text style={styles.ratePillText}>{feedRateBagSize || '25'}kg = 1 bag</Text>
                    </View>
                  </View>

                  {feedProfitData?.active_rate && (
                    <Text style={styles.rateCurrentSub}>
                      Effective: {feedProfitData.active_rate.feed_per_day_kg}kg/day &bull; ₦
                      {Number(feedProfitData?.active_rate?.price_per_bag || 0).toLocaleString()}/bag
                    </Text>
                  )}

                  <Text style={styles.rateNote}>
                    Set once &mdash; automatically deducts from available feed stock daily and updates conversion intelligence.
                  </Text>

                  <View style={styles.rateForm}>
                    <View style={styles.rateInputRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputMiniLabel}>Starts from</Text>
                        <TextInput
                          style={styles.miniInput}
                          value={feedRateStartDate}
                          onChangeText={setFeedRateStartDate}
                          placeholder="YYYY-MM-DD"
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputMiniLabel}>Target/Bird (g)</Text>
                        <TextInput
                          style={styles.miniInput}
                          keyboardType="numeric"
                          value={feedRateTargetGrams}
                          onChangeText={handleTargetGramsChange}
                          placeholder="e.g. 120"
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputMiniLabel}>Feed/day (kg)</Text>
                        <TextInput
                          style={styles.miniInput}
                          keyboardType="numeric"
                          value={feedRateKg}
                          onChangeText={handleDailyKgChange}
                          placeholder="e.g. 30"
                        />
                      </View>
                    </View>

                    <View style={[styles.rateInputRow, { marginTop: 6 }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputMiniLabel}>Price/bag (₦)</Text>
                        <TextInput
                          style={styles.miniInput}
                          keyboardType="numeric"
                          value={feedRatePricePerBag}
                          onChangeText={setFeedRatePricePerBag}
                          placeholder="15675"
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.inputMiniLabel}>Bag Size (kg)</Text>
                        <TextInput
                          style={styles.miniInput}
                          keyboardType="numeric"
                          value={feedRateBagSize}
                          onChangeText={setFeedRateBagSize}
                          placeholder="25"
                        />
                      </View>
                    </View>

                    <TextInput
                      style={[styles.miniInput, { marginTop: 6 }]}
                      value={feedRateNotes}
                      onChangeText={setFeedRateNotes}
                      placeholder="Notes (feed brand, formula, batch reason...)"
                    />

                    <TouchableOpacity
                      onPress={handleSaveFeedRate}
                      disabled={savingFeedRate}
                      style={styles.saveRateBtn}
                    >
                      <Text style={styles.saveRateBtnText}>
                        {savingFeedRate ? 'Saving...' : 'Save Feed Configuration'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* 4. Consumption & Rate History */}
                {feedProfitData?.rates_history && feedProfitData.rates_history.length > 0 && (
                  <View style={{ marginTop: 14 }}>
                    <Text style={styles.sectionTitle}>Consumption &amp; Rate History</Text>
                    <View style={{ gap: 8, marginTop: 8 }}>
                      {feedProfitData.rates_history.map((r, idx) => (
                        <View key={idx} style={styles.weeklyCard}>
                          <View style={styles.weeklyCardHeader}>
                            <Text style={styles.weeklyDate}>{r.rate_date}</Text>
                            <Text style={styles.weeklyNet}>{r.feed_per_day_kg} kg/day</Text>
                          </View>
                          <View style={styles.weeklyDetailsRow}>
                            <Text style={styles.weeklyDetailText}>
                              ₦{Number(r.price_per_bag || 0).toLocaleString()} / {r.bag_size_kg || 25}kg bag
                            </Text>
                            {r.bird_weight_grams ? (
                              <Text style={styles.weeklyDetailText}>Recorded Weight: {r.bird_weight_grams}g</Text>
                            ) : null}
                            {r.notes ? (
                              <Text style={[styles.weeklyDetailText, { fontStyle: 'italic' }]}>{r.notes}</Text>
                            ) : null}
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
                {/* 5. Intelligent Feeding History Log */}
                <View style={{ marginTop: 18 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View>
                      <Text style={styles.sectionTitle}>Feeding History Log &amp; Intelligence</Text>
                      <Text style={styles.intelSubText}>
                        Intake telemetry vs target, variance alerts, and egg conversion.
                      </Text>
                    </View>
                  </View>

                  {/* Summary Metric Strip */}
                  {feedProfitData?.feeding_summary && (
                    <View style={styles.feedHistorySummaryCard}>
                      <View style={styles.historySummaryGrid}>
                        <View style={styles.historySummaryCol}>
                          <Text style={styles.historySummaryLabel}>Avg Intake</Text>
                          <Text style={styles.historySummaryVal}>
                            {feedProfitData.feeding_summary.avg_g_per_bird}g
                          </Text>
                          <Text style={styles.historySummarySub}>
                            Target: {feedProfitData.target_feed_per_bird_grams || 120}g
                          </Text>
                        </View>
                        <View style={styles.historySummaryCol}>
                          <Text style={styles.historySummaryLabel}>Compliance</Text>
                          <Text style={[
                            styles.historySummaryVal,
                            { color: feedProfitData.feeding_summary.compliance_rate_pct >= 85 ? '#16a34a' : '#d97706' }
                          ]}>
                            {feedProfitData.feeding_summary.compliance_rate_pct}%
                          </Text>
                          <Text style={styles.historySummarySub}>
                            {feedProfitData.feeding_summary.optimal_days} / {feedProfitData.feeding_summary.total_days} Days
                          </Text>
                        </View>
                        <View style={styles.historySummaryCol}>
                          <Text style={styles.historySummaryLabel}>Total Feed</Text>
                          <Text style={styles.historySummaryVal}>
                            {Math.round(feedProfitData.feeding_summary.total_kg_fed).toLocaleString()} kg
                          </Text>
                          <Text style={styles.historySummarySub}>
                            {feedProfitData.feeding_summary.total_days} Days Logged
                          </Text>
                        </View>
                      </View>
                    </View>
                  )}

                  {/* List of feeding history records */}
                  {(!feedProfitData?.feeding_history || feedProfitData.feeding_history.length === 0) ? (
                    <View style={styles.emptyHistoryBox}>
                      <Wheat size={28} color="#a1a1aa" />
                      <Text style={styles.emptyHistoryTitle}>No Feeding Records Yet</Text>
                      <Text style={styles.emptyHistorySub}>
                        Configure the daily feed rate above to automatically generate intake telemetry and clinical tracking.
                      </Text>
                    </View>
                  ) : (
                    <View style={{ gap: 10, marginTop: 10 }}>
                      {feedProfitData.feeding_history.slice(0, 15).map((log, idx) => {
                        const isSevere = log.status === 'severe_underfed';
                        const isUnder = log.status === 'underfed';
                        const isOver = log.status === 'overfed';
                        const isOpt = log.status === 'optimal';

                        const badgeBg = isSevere ? '#fee2e2' : isUnder ? '#fef3c7' : isOver ? '#e0e7ff' : '#dcfce7';
                        const badgeColor = isSevere ? '#dc2626' : isUnder ? '#d97706' : isOver ? '#4338ca' : '#16a34a';
                        const badgeText = isSevere
                          ? `Severe Deficit (${log.variance_pct}%)`
                          : isUnder
                          ? `Underfed (${log.variance_pct}%)`
                          : isOver
                          ? `Overfed (+${log.variance_pct}%)`
                          : 'Optimal (±5%)';

                        return (
                          <View key={idx} style={styles.feedHistoryItemCard}>
                            <View style={styles.feedHistoryHeaderRow}>
                              <View>
                                <Text style={styles.feedHistoryDate}>{log.display_date || log.log_date}</Text>
                                <Text style={styles.feedHistorySource}>
                                  {log.source === 'manual_log' ? 'Manual Measurement' : 'Configured Daily Rate'}
                                </Text>
                              </View>
                              <View style={[styles.feedHistoryStatusBadge, { backgroundColor: badgeBg }]}>
                                <Text style={[styles.feedHistoryStatusText, { color: badgeColor }]}>
                                  {badgeText}
                                </Text>
                              </View>
                            </View>

                            <View style={styles.feedHistoryMetricsRow}>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.feedHistoryMetricLabel}>Actual Intake</Text>
                                <Text style={styles.feedHistoryMetricVal}>{log.actual_g_per_bird}g / bird</Text>
                                <Text style={styles.feedHistoryMetricSub}>Target: {log.target_g_per_bird}g</Text>
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.feedHistoryMetricLabel}>Daily Feed Fed</Text>
                                <Text style={styles.feedHistoryMetricVal}>{log.feed_kg} kg</Text>
                                <Text style={styles.feedHistoryMetricSub}>
                                  ₦{Math.round(log.feed_cost).toLocaleString()}
                                </Text>
                              </View>
                              {log.crates_count !== undefined && log.crates_count > 0 && (
                                <View style={{ flex: 1 }}>
                                  <Text style={styles.feedHistoryMetricLabel}>Yield &amp; FCR</Text>
                                  <Text style={styles.feedHistoryMetricVal}>{log.crates_count} crates</Text>
                                  <Text style={styles.feedHistoryMetricSub}>
                                    {log.fcr ? `${log.fcr} kg/cr` : 'Laying'}
                                  </Text>
                                </View>
                              )}
                            </View>

                            {/* Clinical intelligence advisory */}
                            {log.clinical_advice ? (
                              <View style={[
                                styles.feedHistoryAdviceBox,
                                { backgroundColor: isSevere ? '#fff1f2' : isUnder ? '#fffbeb' : '#f0fdf4' }
                              ]}>
                                <Sparkles size={13} color={isSevere ? '#e11d48' : isUnder ? '#d97706' : '#16a34a'} style={{ marginTop: 1 }} />
                                <Text style={[
                                  styles.feedHistoryAdviceText,
                                  { color: isSevere ? '#9f1239' : isUnder ? '#92400e' : '#166534' }
                                ]}>
                                  {log.clinical_advice}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              </View>
            )}

            {/* TAB: EXPENSES */}
            {activeTab === 'expenses' && (
              <View style={styles.tabSection}>
                {/* 1. Direct Investment KPI Boxes */}
                <Text style={styles.sectionTitle}>Batch Investment &amp; Expenses</Text>
                <View style={styles.expenseBox}>
                  <Text style={styles.expenseLabel}>Chick Acquisition Cost</Text>
                  <Text style={styles.expenseVal}>₦{(batch.total_cost || 0).toLocaleString()}</Text>
                  <Text style={styles.expenseSub}>{batch.initial_count} birds @ ₦{batch.cost_per_unit || 0}/unit</Text>
                </View>
                <View style={styles.expenseBox}>
                  <Text style={styles.expenseLabel}>Operational Expenses (Feed &amp; Care)</Text>
                  <Text style={styles.expenseVal}>₦{Number(batchExpensesTotal || 0).toLocaleString()}</Text>
                  <Text style={styles.expenseSub}>{batchExpenses.length} direct batch expenses</Text>
                </View>
                <View style={[styles.expenseBox, { backgroundColor: '#09090b' }]}>
                  <Text style={[styles.expenseLabel, { color: '#a1a1aa' }]}>Total Direct Investment</Text>
                  <Text style={[styles.expenseVal, { color: '#ffffff' }]}>
                    ₦{Number((batch.total_cost || 0) + (batchExpensesTotal || 0)).toLocaleString()}
                  </Text>
                </View>

                {/* 2. Expenses Header Row with Record Button */}
                <View style={styles.expenseHeaderRow}>
                  <View>
                    <Text style={styles.sectionTitle}>Batch Expenses History</Text>
                    <Text style={{ fontSize: 10, color: '#71717a' }}>
                      {batchExpenses.length} record(s) linked to this flock
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setExpenseModalOpen(true)}
                    style={styles.recordExpenseBtn}
                  >
                    <Plus size={14} color="#ffffff" />
                    <Text style={styles.recordExpenseBtnText}>Record Expense</Text>
                  </TouchableOpacity>
                </View>

                {/* 3. Expenses List */}
                {loadingExpenses ? (
                  <ActivityIndicator size="small" color="#09090b" style={{ marginVertical: 16 }} />
                ) : batchExpenses.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>
                      No operational expenses recorded for this batch yet. Tap "+ Record Expense" to log feed purchases, vaccines, or medications.
                    </Text>
                  </View>
                ) : (
                  batchExpenses.map((exp) => (
                    <View key={exp.id} style={styles.batchExpenseCard}>
                      <View style={styles.batchExpenseTop}>
                        <View style={styles.batchExpenseCategoryPill}>
                          <Text style={styles.batchExpenseCategoryText}>{exp.category}</Text>
                        </View>
                        <Text style={styles.batchExpenseAmount}>
                          ₦{Number(exp.amount || 0).toLocaleString()}
                        </Text>
                      </View>

                      {exp.feed_brand || exp.notes || exp.description ? (
                        <Text style={styles.batchExpenseDesc}>
                          {exp.feed_brand ? `Brand: ${exp.feed_brand} ` : ''}
                          {exp.quantity_units ? `(${exp.quantity_units} ${exp.unit || 'units'} @ ₦${(exp.price_per_unit || 0).toLocaleString()}) ` : ''}
                          {exp.notes || exp.description || ''}
                        </Text>
                      ) : null}

                      <View style={styles.batchExpenseFooter}>
                        <Text style={styles.batchExpenseDate}>{exp.expense_date}</Text>
                        <Text style={styles.batchExpenseAuthor}>By {exp.author_name || exp.created_by_name || 'Staff'}</Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {/* TAB: CLIMATE & MICROCLIMATE */}
            {activeTab === 'climate' && (
              <View style={styles.tabSection}>
                {/* 30-Day Climate Overview Banner */}
                <View style={[styles.climateBanner, { backgroundColor: climateVerdictStyle.bg, borderColor: climateVerdictStyle.border }]}>
                  <View style={styles.climateBannerTop}>
                    <View style={[styles.climateVerdictBadge, { borderColor: climateVerdictStyle.border, backgroundColor: '#ffffff' }]}>
                      <View style={[styles.climateVerdictDot, { backgroundColor: climateVerdictStyle.text }]} />
                      <Text style={[styles.climateVerdictText, { color: climateVerdictStyle.text }]}>
                        {climateVerdictStyle.label}
                      </Text>
                    </View>
                    <Text style={styles.climatePeriod}>Past 30 Days</Text>
                  </View>

                  <Text style={styles.climateTitle}>
                    {climateData?.summary_30d?.verdict_title || 'Past 30 Days: Microclimate Overview'}
                  </Text>
                  <Text style={styles.climateDesc}>
                    {climateData?.summary_30d?.verdict_summary ||
                      'Safe temperature parameters maintained across recorded days.'}
                  </Text>

                  {/* 4 Stats Chips */}
                  <View style={styles.climateStatsGrid}>
                    <View style={styles.climateStatChip}>
                      <Text style={styles.climateStatChipLabel}>Avg Temp</Text>
                      <Text style={styles.climateStatChipVal}>
                        {climateData?.summary_30d?.avg_temperature != null ? `${climateData.summary_30d.avg_temperature}°C` : '--'}
                      </Text>
                    </View>
                    <View style={styles.climateStatChip}>
                      <Text style={styles.climateStatChipLabel}>Safe Range</Text>
                      <Text style={[styles.climateStatChipVal, { color: '#15803d' }]}>
                        {climateData?.summary_30d?.optimal_days_pct ?? 100}%
                      </Text>
                    </View>
                    <View style={styles.climateStatChip}>
                      <Text style={styles.climateStatChipLabel}>Heat Alerts</Text>
                      <Text style={[styles.climateStatChipVal, (climateData?.summary_30d?.heat_stress_count || 0) > 0 && { color: '#dc2626' }]}>
                        {climateData?.summary_30d?.heat_stress_count ?? 0}
                      </Text>
                    </View>
                    <View style={styles.climateStatChip}>
                      <Text style={styles.climateStatChipLabel}>Total Logs</Text>
                      <Text style={styles.climateStatChipVal}>
                        {climateData?.summary_30d?.total_readings ?? 0}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Species Microclimate Intelligence */}
                {climateData?.summary_30d?.species_intelligence && (
                  <View style={styles.climateSpeciesCard}>
                    <View style={styles.climateSpeciesHeader}>
                      <Sparkles size={15} color="#0284c7" />
                      <Text style={styles.climateSpeciesBadge}>
                        {climateData.summary_30d.species_intelligence.species} Laying &amp; Climate Insight
                      </Text>
                    </View>
                    <Text style={styles.climateSpeciesTitle}>
                      {climateData.summary_30d.species_intelligence.title}
                    </Text>
                    <Text style={styles.climateSpeciesImpact}>
                      {climateData.summary_30d.species_intelligence.impact}
                    </Text>
                    <View style={styles.climateActionBox}>
                      <Info size={13} color="#0369a1" />
                      <Text style={styles.climateActionText}>
                        Action: {climateData.summary_30d.species_intelligence.action}
                      </Text>
                    </View>
                  </View>
                )}

                {/* Pen Safety Range Card */}
                <View style={styles.penThresholdCard}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Building2 size={16} color="#71717a" />
                    <Text style={styles.penThresholdTitle}>
                      {climateData?.flock?.house_name || 'Assigned Housing Unit'}
                    </Text>
                  </View>
                  <View style={styles.penThresholdPills}>
                    <Text style={styles.penThresholdPill}>
                      Min: {climateData?.thresholds?.min_temp_celsius ?? 18}°C
                    </Text>
                    <Text style={styles.penThresholdPill}>
                      Max: {climateData?.thresholds?.max_temp_celsius ?? 28}°C
                    </Text>
                  </View>
                </View>

                {/* Action Header */}
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>
                    Temperature Logs ({climateData?.recent_logs?.length || 0})
                  </Text>
                  <TouchableOpacity
                    onPress={() => setClimateLogModal(true)}
                    style={styles.actionBtnSmall}
                  >
                    <Plus size={13} color="#09090b" />
                    <Text style={styles.actionBtnSmallText}>Log Reading</Text>
                  </TouchableOpacity>
                </View>

                {/* Logs list */}
                {loadingClimate ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator size="small" color="#09090b" />
                    <Text style={styles.loadingText}>Loading pen climate records...</Text>
                  </View>
                ) : !climateData?.recent_logs || climateData.recent_logs.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>No temperature readings recorded for this batch yet.</Text>
                  </View>
                ) : (
                  climateData.recent_logs.map((log) => {
                    const isHot = log.evaluation?.status === 'TOO_HOT';
                    const isCold = log.evaluation?.status === 'TOO_COLD';
                    return (
                      <View key={log.id} style={styles.climateLogRow}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Text style={styles.climateLogTemp}>{log.temperature_celsius}°C</Text>
                          {log.humidity_pct != null && (
                            <Text style={styles.climateLogHum}>{log.humidity_pct}% RH</Text>
                          )}
                          <View
                            style={[
                              styles.climateEvalPill,
                              isHot
                                ? styles.climateEvalPillHot
                                : isCold
                                ? styles.climateEvalPillCold
                                : styles.climateEvalPillSafe,
                            ]}
                          >
                            <Text
                              style={[
                                styles.climateEvalPillText,
                                isHot
                                  ? styles.climateEvalTextHot
                                  : isCold
                                  ? styles.climateEvalTextCold
                                  : styles.climateEvalTextSafe,
                              ]}
                            >
                              {log.evaluation?.status === 'NORMAL' ? 'Optimal' : log.evaluation?.status}
                            </Text>
                          </View>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={styles.climateLogDate}>
                            {new Date(log.reading_time).toLocaleDateString()}
                          </Text>
                          <Text style={styles.climateLogAuthor}>{log.logged_by}</Text>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            )}

            {/* TAB: SALES */}
            {activeTab === 'sales' && (
              <View style={styles.tabSection}>
                <Text style={styles.sectionTitle}>Batch Sales Records</Text>
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>
                    Sales are synchronized directly from the canonical sales engine. Records will populate here when production starts.
                  </Text>
                </View>
              </View>
            )}

            <View style={{ height: 40 }} />
          </ScrollView>
        )}

        {/* Modal: Log Pen Climate */}
        {climateLogModal && (
          <Modal transparent visible={climateLogModal} animationType="fade">
            <View style={styles.subModalOverlay}>
              <View style={styles.subModalBox}>
                <Text style={styles.subModalTitle}>Log Pen Temperature</Text>
                <Text style={styles.subModalSubtitle}>
                  {batch.batch_name} • {climateData?.flock?.house_name || 'Assigned Pen'}
                </Text>

                {ambientFetchedTemp != null && (
                  <View style={styles.ambientModalBox}>
                    <Info size={13} color="#0369a1" />
                    <Text style={styles.ambientModalText}>
                      Ambient weather auto-filled ({ambientFetchedTemp}°C). Adjust to match inside pen thermometer.
                    </Text>
                  </View>
                )}

                <Text style={styles.fieldLabel}>Temperature (°C) *</Text>
                <TextInput
                  style={styles.textInput}
                  keyboardType="numeric"
                  value={climateTempInput}
                  onChangeText={setClimateTempInput}
                  placeholder="e.g. 24.5"
                />

                <Text style={styles.fieldLabel}>Humidity (%) (Optional)</Text>
                <TextInput
                  style={styles.textInput}
                  keyboardType="numeric"
                  value={climateHumInput}
                  onChangeText={setClimateHumInput}
                  placeholder="e.g. 60"
                />

                <Text style={styles.fieldLabel}>Notes / Observations</Text>
                <TextInput
                  style={[styles.textInput, { height: 60, textAlignVertical: 'top' }]}
                  multiline
                  value={climateNotesInput}
                  onChangeText={setClimateNotesInput}
                  placeholder="e.g. Clean drinking water replenished"
                />

                <View style={styles.subModalActions}>
                  <TouchableOpacity
                    onPress={() => setClimateLogModal(false)}
                    style={styles.cancelBtn}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSaveClimateReading}
                    disabled={submittingClimate}
                    style={styles.confirmBtn}
                  >
                    {submittingClimate ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.confirmBtnText}>Save Reading</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        )}

        {/* Sub-modal: Administer Task */}
        {administerModalOpen && selectedTask && (
          <Modal transparent visible={administerModalOpen} animationType="fade">
            <View style={styles.subModalOverlay}>
              <View style={styles.subModalBox}>
                <Text style={styles.subModalTitle}>Mark Administered</Text>
                <Text style={styles.subModalSubtitle}>{selectedTask.title}</Text>

                <Text style={styles.fieldLabel}>Notes / Observations</Text>
                <TextInput
                  style={[styles.textInput, { height: 70, textAlignVertical: 'top' }]}
                  multiline
                  value={adminNotes}
                  onChangeText={setAdminNotes}
                  placeholder="e.g. Mixed in stabilized water, all consumed"
                  placeholderTextColor="#a1a1aa"
                />

                <View style={styles.subModalActions}>
                  <TouchableOpacity
                    onPress={() => setAdministerModalOpen(false)}
                    style={styles.cancelBtn}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleConfirmAdminister}
                    disabled={administering}
                    style={styles.confirmBtn}
                  >
                    {administering ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.confirmBtnText}>Confirm Done</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        )}

        {/* Sub-modal: Bulk Egg Production Catch-Up */}
        {batchBulkModal && (
          <Modal
            transparent
            visible={batchBulkModal}
            animationType="slide"
            onRequestClose={() => setBatchBulkModal(false)}
          >
            <KeyboardAvoidingView style={styles.slideModalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
              <TouchableOpacity
                style={styles.slideModalBackdrop}
                activeOpacity={1}
                onPress={() => setBatchBulkModal(false)}
              />
              <View style={[styles.slideModalSheet, { maxHeight: '88%' }]}>
                <View style={styles.slideModalDragBar} />
                <View style={styles.slideModalHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: '#fef3c7', alignItems: 'center', justifyContent: 'center' }}>
                      <Zap size={16} color="#d97706" />
                    </View>
                    <View>
                      <Text style={styles.subModalTitle}>Bulk Production Catch-Up</Text>
                      <Text style={styles.subModalSubtitle}>
                        Backfill missed egg harvests for {batch.batch_name}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={() => setBatchBulkModal(false)}
                    style={styles.modalCloseBtn}
                  >
                    <X size={18} color="#71717a" />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 460 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 8, paddingHorizontal: 2 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#d97706' }}>
                      ⚡ {batchBulkEntries.length} day(s) ready
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <TouchableOpacity
                        onPress={handleCopyFirstDayBatchBulk}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e4e4e7', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 }}
                      >
                        <Copy size={11} color="#09090b" />
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#09090b' }}>Copy Day 1</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          const nextD = new Date();
                          nextD.setDate(nextD.getDate() - (batchBulkEntries.length + 1));
                          const dtStr = nextD.toISOString().split('T')[0];
                          setBatchBulkEntries(prev => [...prev, { id: `bb_${Date.now()}`, date: dtStr, crates: '', pieces: '', cracked: '', notes: '' }]);
                        }}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e4e4e7', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 }}
                      >
                        <Plus size={11} color="#09090b" />
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#09090b' }}>+ Add Day</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {batchBulkEntries.map((item, idx) => {
                    const c = parseInt(item.crates) || 0;
                    const p = parseInt(item.pieces) || 0;
                    const cr = parseInt(item.cracked) || 0;
                    const dTotal = c * 30 + p;
                    const dGood = Math.max(0, dTotal - cr);

                    return (
                      <View key={item.id} style={{ backgroundColor: '#f8fafc', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 8 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Calendar size={13} color="#475569" />
                            <TextInput
                              style={{ fontSize: 12, fontWeight: '800', color: '#0f172a', padding: 0 }}
                              value={item.date}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, date: t } : e));
                              }}
                            />
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', backgroundColor: '#e2e8f0', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4 }}>
                              Day {idx + 1}
                            </Text>
                          </View>
                          {batchBulkEntries.length > 1 && (
                            <TouchableOpacity onPress={() => setBatchBulkEntries(prev => prev.filter(e => e.id !== item.id))}>
                              <Trash2 size={12} color="#ef4444" />
                            </TouchableOpacity>
                          )}
                        </View>

                        <View style={styles.row}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 2 }}>Crates (30 pcs)</Text>
                            <TextInput
                              style={styles.textInput}
                              keyboardType="numeric"
                              placeholder="e.g. 15"
                              value={item.crates}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, crates: t } : e));
                              }}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 2 }}>Loose (&lt; 30)</Text>
                            <TextInput
                              style={[styles.textInput, parseInt(item.pieces) >= 30 && { borderColor: '#ef4444', borderWidth: 1.5 }]}
                              keyboardType="numeric"
                              placeholder="0 - 29"
                              value={item.pieces}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, pieces: t } : e));
                              }}
                            />
                          </View>
                          <View style={{ flex: 0.8 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 2 }}>Cracked</Text>
                            <TextInput
                              style={styles.textInput}
                              keyboardType="numeric"
                              placeholder="0"
                              value={item.cracked}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, cracked: t } : e));
                              }}
                            />
                          </View>
                        </View>

                        {parseInt(item.pieces) >= 30 && (
                          <View style={styles.piecesWarningBox}>
                            <AlertTriangle size={12} color="#dc2626" />
                            <Text style={styles.piecesWarningText}>Must be &lt; 30 pcs</Text>
                          </View>
                        )}

                        <Text style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>
                          Day total: {dTotal} eggs ({dGood} good · {cr} cracked)
                        </Text>
                      </View>
                    );
                  })}
                </ScrollView>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTopWidth: 1, borderTopColor: '#e4e4e7', marginTop: 6 }}>
                  <View>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b' }}>TOTAL BULK EGGS</Text>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#09090b' }}>
                      {batchBulkSummary.totalEggs.toLocaleString()} eggs
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={handleSaveBatchBulkProduction}
                    disabled={submittingBatchBulk || batchBulkSummary.invalidPieces}
                    style={[styles.confirmBtn, (submittingBatchBulk || batchBulkSummary.invalidPieces) && { opacity: 0.6 }]}
                  >
                    {submittingBatchBulk ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.confirmBtnText}>Save All ({batchBulkSummary.daysCount} Days)</Text>
                    )}
                  </TouchableOpacity>
                </View>
                <View style={{ height: 20 }} />
              </View>
            </KeyboardAvoidingView>
          </Modal>
        )}

        {/* Sub-modal: Configure Crate Price */}
        {prodPriceModal && (
          <Modal
            transparent
            visible={prodPriceModal}
            animationType="fade"
            onRequestClose={() => setProdPriceModal(false)}
          >
            <View style={styles.subModalOverlay}>
              <View style={styles.subModalBox}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <Text style={styles.subModalTitle}>Configure Crate Price</Text>
                    <Text style={styles.subModalSubtitle}>
                      Standard 30-egg crate price for {batch.batch_name}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setProdPriceModal(false)}>
                    <X size={20} color="#71717a" />
                  </TouchableOpacity>
                </View>

                <Text style={styles.fieldLabel}>Price Per Crate (₦) *</Text>
                <TextInput
                  style={styles.textInput}
                  keyboardType="numeric"
                  placeholder="e.g. 4500"
                  placeholderTextColor="#a1a1aa"
                  value={prodPriceInput}
                  onChangeText={setProdPriceInput}
                />
                <Text style={{ fontSize: 10, color: '#71717a', marginTop: 4 }}>
                  Updating crate price automatically updates valuation across all recorded harvests for this batch.
                </Text>

                <View style={styles.subModalActions}>
                  <TouchableOpacity
                    onPress={() => setProdPriceModal(false)}
                    style={styles.cancelBtn}
                    disabled={savingPrice}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSaveCratePrice}
                    disabled={savingPrice}
                    style={[styles.confirmBtn, savingPrice && { opacity: 0.6 }]}
                  >
                    {savingPrice ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.confirmBtnText}>Save Price</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        )}

        {/* Sub-modal: Add Custom Method (Slide-in Bottom Sheet) */}
        {customMethodModalOpen && (
          <Modal transparent visible={customMethodModalOpen} animationType="slide" onRequestClose={() => setCustomMethodModalOpen(false)}>
            <KeyboardAvoidingView style={styles.slideModalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
              <TouchableOpacity
                style={styles.slideModalBackdrop}
                activeOpacity={1}
                onPress={() => setCustomMethodModalOpen(false)}
              />
              <View style={styles.slideModalSheet}>
                <View style={styles.slideModalDragBar} />
                <View style={styles.slideModalHeader}>
                  <View>
                    <Text style={styles.subModalTitle}>Add Custom Routine Method</Text>
                    <Text style={styles.subModalSubtitle}>Link a custom care routine or flush to this batch.</Text>
                  </View>
                  <TouchableOpacity onPress={() => setCustomMethodModalOpen(false)} style={styles.modalCloseBtn}>
                    <X size={18} color="#71717a" />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 520 }}>
                  <Text style={styles.fieldLabel}>Week Number *</Text>
                  <TextInput
                    style={styles.textInput}
                    keyboardType="numeric"
                    value={customWeek}
                    onChangeText={setCustomWeek}
                  />

                  {/* Dropdown: Care Type */}
                  <DropdownSelector
                    label="Care Type *"
                    value={customCareType}
                    options={CARE_TYPE_OPTIONS}
                    onSelect={setCustomCareType}
                  />

                  {customCareType === 'custom' && (
                    <TextInput
                      style={[styles.textInput, { marginTop: 4 }]}
                      value={customCustomCareType}
                      onChangeText={setCustomCustomCareType}
                      placeholder="Enter custom care type..."
                      placeholderTextColor="#a1a1aa"
                    />
                  )}

                  <Text style={styles.fieldLabel}>Method Title *</Text>
                  <TextInput
                    style={styles.textInput}
                    value={customTitle}
                    onChangeText={setCustomTitle}
                    placeholder="e.g. Garlic & Ginger Stress Flush"
                    placeholderTextColor="#a1a1aa"
                  />

                  <View style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.fieldLabel}>Product Name</Text>
                      <TextInput
                        style={styles.textInput}
                        value={customProduct}
                        onChangeText={setCustomProduct}
                        placeholder="e.g. Vitalyte Extra"
                        placeholderTextColor="#a1a1aa"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.fieldLabel}>Dosage</Text>
                      <TextInput
                        style={styles.textInput}
                        value={customDosage}
                        onChangeText={setCustomDosage}
                        placeholder="e.g. 100g in 50L"
                        placeholderTextColor="#a1a1aa"
                      />
                    </View>
                  </View>

                  {/* Dropdown: Administration Route */}
                  <DropdownSelector
                    label="Administration Route *"
                    value={customMethod}
                    options={ROUTE_OPTIONS}
                    onSelect={setCustomMethod}
                  />

                  <Text style={styles.fieldLabel}>Instructions / Description (Optional)</Text>
                  <TextInput
                    style={[styles.textInput, { height: 60, textAlignVertical: 'top' }]}
                    multiline
                    value={customDesc}
                    onChangeText={setCustomDesc}
                    placeholder="Provide timing or feed restriction notes..."
                    placeholderTextColor="#a1a1aa"
                  />

                  <View style={styles.subModalActions}>
                    <TouchableOpacity
                      onPress={() => setCustomMethodModalOpen(false)}
                      style={styles.cancelBtn}
                    >
                      <Text style={styles.cancelBtnText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleSaveCustomMethod}
                      disabled={savingCustom}
                      style={styles.confirmBtn}
                    >
                      {savingCustom ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <Text style={styles.confirmBtnText}>Save Method</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                  <View style={{ height: 30 }} />
                </ScrollView>
              </View>
            </KeyboardAvoidingView>
          </Modal>
        )}

        {/* Sub-modal: Bulk Egg Production Catch-Up */}
        {batchBulkModal && (
          <Modal
            transparent
            visible={batchBulkModal}
            animationType="slide"
            onRequestClose={() => setBatchBulkModal(false)}
          >
            <KeyboardAvoidingView style={styles.slideModalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
              <TouchableOpacity
                style={styles.slideModalBackdrop}
                activeOpacity={1}
                onPress={() => setBatchBulkModal(false)}
              />
              <View style={[styles.slideModalSheet, { maxHeight: '88%' }]}>
                <View style={styles.slideModalDragBar} />
                <View style={styles.slideModalHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: '#fef3c7', alignItems: 'center', justifyContent: 'center' }}>
                      <Zap size={16} color="#d97706" />
                    </View>
                    <View>
                      <Text style={styles.subModalTitle}>Bulk Production Catch-Up</Text>
                      <Text style={styles.subModalSubtitle}>
                        Backfill missed egg harvests for {batch.batch_name}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={() => setBatchBulkModal(false)}
                    style={styles.modalCloseBtn}
                  >
                    <X size={18} color="#71717a" />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 460 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 8, paddingHorizontal: 2 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#d97706' }}>
                      ⚡ {batchBulkEntries.length} day(s) ready
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <TouchableOpacity
                        onPress={handleCopyFirstDayBatchBulk}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e4e4e7', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 }}
                      >
                        <Copy size={11} color="#09090b" />
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#09090b' }}>Copy Day 1</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          const nextD = new Date();
                          nextD.setDate(nextD.getDate() - (batchBulkEntries.length + 1));
                          const dtStr = nextD.toISOString().split('T')[0];
                          setBatchBulkEntries(prev => [...prev, { id: `bb_${Date.now()}`, date: dtStr, crates: '', pieces: '', cracked: '', notes: '' }]);
                        }}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e4e4e7', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 }}
                      >
                        <Plus size={11} color="#09090b" />
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#09090b' }}>+ Add Day</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {batchBulkEntries.map((item, idx) => {
                    const c = parseInt(item.crates) || 0;
                    const p = parseInt(item.pieces) || 0;
                    const cr = parseInt(item.cracked) || 0;
                    const dTotal = c * 30 + p;
                    const dGood = Math.max(0, dTotal - cr);

                    return (
                      <View key={item.id} style={{ backgroundColor: '#f8fafc', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 8 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Calendar size={13} color="#475569" />
                            <TextInput
                              style={{ fontSize: 12, fontWeight: '800', color: '#0f172a', padding: 0 }}
                              value={item.date}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, date: t } : e));
                              }}
                            />
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', backgroundColor: '#e2e8f0', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4 }}>
                              Day {idx + 1}
                            </Text>
                          </View>
                          {batchBulkEntries.length > 1 && (
                            <TouchableOpacity onPress={() => setBatchBulkEntries(prev => prev.filter(e => e.id !== item.id))}>
                              <Trash2 size={12} color="#ef4444" />
                            </TouchableOpacity>
                          )}
                        </View>

                        <View style={styles.row}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 2 }}>Crates (30 pcs)</Text>
                            <TextInput
                              style={styles.textInput}
                              keyboardType="numeric"
                              placeholder="e.g. 15"
                              value={item.crates}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, crates: t } : e));
                              }}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 2 }}>Loose (&lt; 30)</Text>
                            <TextInput
                              style={[styles.textInput, parseInt(item.pieces) >= 30 && { borderColor: '#ef4444', borderWidth: 1.5 }]}
                              keyboardType="numeric"
                              placeholder="0 - 29"
                              value={item.pieces}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, pieces: t } : e));
                              }}
                            />
                          </View>
                          <View style={{ flex: 0.8 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 2 }}>Cracked</Text>
                            <TextInput
                              style={styles.textInput}
                              keyboardType="numeric"
                              placeholder="0"
                              value={item.cracked}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, cracked: t } : e));
                              }}
                            />
                          </View>
                        </View>

                        {parseInt(item.pieces) >= 30 && (
                          <View style={styles.piecesWarningBox}>
                            <AlertTriangle size={12} color="#dc2626" />
                            <Text style={styles.piecesWarningText}>Must be &lt; 30 pcs</Text>
                          </View>
                        )}

                        <Text style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>
                          Day total: {dTotal} eggs ({dGood} good · {cr} cracked)
                        </Text>
                      </View>
                    );
                  })}
                </ScrollView>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTopWidth: 1, borderTopColor: '#e4e4e7', marginTop: 6 }}>
                  <View>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b' }}>TOTAL BULK EGGS</Text>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#09090b' }}>
                      {batchBulkSummary.totalEggs.toLocaleString()} eggs
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={handleSaveBatchBulkProduction}
                    disabled={submittingBatchBulk || batchBulkSummary.invalidPieces}
                    style={[styles.confirmBtn, (submittingBatchBulk || batchBulkSummary.invalidPieces) && { opacity: 0.6 }]}
                  >
                    {submittingBatchBulk ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.confirmBtnText}>Save All ({batchBulkSummary.daysCount} Days)</Text>
                    )}
                  </TouchableOpacity>
                </View>
                <View style={{ height: 20 }} />
              </View>
            </KeyboardAvoidingView>
          </Modal>
        )}

        {/* Sub-modal: Configure Crate Price */}
        {prodPriceModal && (
          <Modal
            transparent
            visible={prodPriceModal}
            animationType="fade"
            onRequestClose={() => setProdPriceModal(false)}
          >
            <View style={styles.subModalOverlay}>
              <View style={styles.subModalBox}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <Text style={styles.subModalTitle}>Configure Crate Price</Text>
                    <Text style={styles.subModalSubtitle}>
                      Standard 30-egg crate price for {batch.batch_name}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setProdPriceModal(false)}>
                    <X size={20} color="#71717a" />
                  </TouchableOpacity>
                </View>

                <Text style={styles.fieldLabel}>Price Per Crate (₦) *</Text>
                <TextInput
                  style={styles.textInput}
                  keyboardType="numeric"
                  placeholder="e.g. 4500"
                  placeholderTextColor="#a1a1aa"
                  value={prodPriceInput}
                  onChangeText={setProdPriceInput}
                />
                <Text style={{ fontSize: 10, color: '#71717a', marginTop: 4 }}>
                  Updating crate price automatically updates valuation across all recorded harvests for this batch.
                </Text>

                <View style={styles.subModalActions}>
                  <TouchableOpacity
                    onPress={() => setProdPriceModal(false)}
                    style={styles.cancelBtn}
                    disabled={savingPrice}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSaveCratePrice}
                    disabled={savingPrice}
                    style={[styles.confirmBtn, savingPrice && { opacity: 0.6 }]}
                  >
                    {savingPrice ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.confirmBtnText}>Save Price</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        )}

        {/* Sub-modal: Record Mortality (Species-Aware & Strict Evidence) */}
        {mortalityModalOpen && (
          <Modal transparent visible={mortalityModalOpen} animationType="slide">
            <View style={styles.subModalOverlay}>
              <View style={[styles.subModalBox, { maxHeight: '90%', paddingBottom: 16 }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <Text style={[styles.subModalTitle, { color: '#ef4444' }]}>
                    Record {batch.species === 'chicken' ? 'Bird' : (batch.species ? batch.species : 'Livestock')} Mortality
                  </Text>
                  <TouchableOpacity onPress={() => setMortalityModalOpen(false)}>
                    <X size={20} color="#71717a" />
                  </TouchableOpacity>
                </View>
                <Text style={styles.subModalSubtitle}>
                  Log casualty count, discovery symptoms, post-mortem findings &amp; photo evidence.
                </Text>

                <ScrollView showsVerticalScrollIndicator={false} style={{ marginTop: 8 }}>
                  <Text style={styles.fieldLabel}>
                    Dead Count ({batch.species === 'chicken' ? 'Birds' : (batch.species || 'Animals')}) *
                  </Text>
                  <TextInput
                    style={[styles.textInput, { fontSize: 16, fontWeight: '700', color: '#ef4444' }]}
                    keyboardType="numeric"
                    value={mortCount}
                    onChangeText={setMortCount}
                  />

                  {/* Dropdown: Suspected Cause */}
                  <DropdownSelector
                    label="Suspected Cause *"
                    value={mortReason}
                    options={MORTALITY_CAUSE_OPTIONS}
                    onSelect={setMortReason}
                  />

                  {mortReason === 'Other' && (
                    <View style={{ marginBottom: 8 }}>
                      <Text style={styles.fieldLabel}>Specify Custom Cause *</Text>
                      <TextInput
                        style={styles.textInput}
                        value={mortCustomCause}
                        onChangeText={setMortCustomCause}
                        placeholder="e.g. Electrical shock from exposed cable"
                        placeholderTextColor="#a1a1aa"
                      />
                    </View>
                  )}

                  <Text style={styles.fieldLabel}>Observation Symptoms (Before/During Discovery) *</Text>
                  <TextInput
                    style={[styles.textInput, { height: 50, textAlignVertical: 'top' }]}
                    multiline
                    value={mortObservationNotes}
                    onChangeText={setMortObservationNotes}
                    placeholder="e.g. Drooping wings, sluggish movement, found near feeder 2..."
                    placeholderTextColor="#a1a1aa"
                  />

                  <Text style={styles.fieldLabel}>Post-Mortem Findings (Carcass Examination) *</Text>
                  <TextInput
                    style={[styles.textInput, { height: 50, textAlignVertical: 'top' }]}
                    multiline
                    value={mortPostMortemNotes}
                    onChangeText={setMortPostMortemNotes}
                    placeholder="e.g. Swollen bursa, pale liver, empty crop, no bloody vent..."
                    placeholderTextColor="#a1a1aa"
                  />

                  {/* Photo Evidence Section */}
                  <View style={{ marginTop: 6, marginBottom: 8 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <Text style={styles.fieldLabel}>Photo Evidence (Required) *</Text>
                      {!allowMortalityUpload && (
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#b45309' }}>
                          Camera Snap Enforced
                        </Text>
                      )}
                    </View>

                    {/* Photo Previews */}
                    {mortPhotos.length > 0 && (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                        {mortPhotos.map((item, pIdx) => (
                          <View
                            key={pIdx}
                            style={{
                              width: 60,
                              height: 60,
                              borderRadius: 8,
                              overflow: 'hidden',
                              borderWidth: 1,
                              borderColor: '#e4e4e7',
                              position: 'relative',
                            }}
                          >
                            <Image source={{ uri: item.uri }} style={{ width: '100%', height: '100%' }} />
                            <TouchableOpacity
                              onPress={() => handleRemovePhoto(pIdx)}
                              style={{
                                position: 'absolute',
                                top: 2,
                                right: 2,
                                backgroundColor: '#dc2626',
                                borderRadius: 4,
                                padding: 2,
                              }}
                            >
                              <X size={12} color="#ffffff" />
                            </TouchableOpacity>
                          </View>
                        ))}
                      </View>
                    )}

                    {/* Snap & Pick Buttons */}
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        onPress={handleSnapPhoto}
                        disabled={uploadingPhoto}
                        style={{
                          flex: 1,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          backgroundColor: '#09090b',
                          paddingVertical: 10,
                          borderRadius: 10,
                        }}
                      >
                        {uploadingPhoto ? (
                          <ActivityIndicator size="small" color="#ffffff" />
                        ) : (
                          <>
                            <Camera size={16} color="#4ade80" />
                            <Text style={{ color: '#ffffff', fontSize: 12, fontWeight: '700' }}>
                              Snap Camera
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>

                      {allowMortalityUpload && (
                        <TouchableOpacity
                          onPress={handlePickPhoto}
                          disabled={uploadingPhoto}
                          style={{
                            flex: 1,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            backgroundColor: '#ffffff',
                            borderWidth: 1,
                            borderColor: '#e4e4e7',
                            paddingVertical: 10,
                            borderRadius: 10,
                          }}
                        >
                          <Upload size={16} color="#71717a" />
                          <Text style={{ color: '#3f3f46', fontSize: 12, fontWeight: '700' }}>
                            From Gallery
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>

                  <Text style={styles.fieldLabel}>Additional Notes (Optional)</Text>
                  <TextInput
                    style={styles.textInput}
                    value={mortNotes}
                    onChangeText={setMortNotes}
                    placeholder="e.g. Deep burial disposal completed"
                    placeholderTextColor="#a1a1aa"
                  />

                  <View style={[styles.subModalActions, { marginTop: 14 }]}>
                    <TouchableOpacity
                      onPress={() => setMortalityModalOpen(false)}
                      style={styles.cancelBtn}
                    >
                      <Text style={styles.cancelBtnText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleSaveMortality}
                      disabled={savingMortality || uploadingPhoto}
                      style={[styles.confirmBtn, { backgroundColor: '#ef4444' }]}
                    >
                      {savingMortality ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <Text style={styles.confirmBtnText}>Save Mortality</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                  <View style={{ height: 20 }} />
                </ScrollView>
              </View>
            </View>
          </Modal>
        )}

        {/* Sub-modal: Bulk Egg Production Catch-Up */}
        {batchBulkModal && (
          <Modal
            transparent
            visible={batchBulkModal}
            animationType="slide"
            onRequestClose={() => setBatchBulkModal(false)}
          >
            <KeyboardAvoidingView style={styles.slideModalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
              <TouchableOpacity
                style={styles.slideModalBackdrop}
                activeOpacity={1}
                onPress={() => setBatchBulkModal(false)}
              />
              <View style={[styles.slideModalSheet, { maxHeight: '88%' }]}>
                <View style={styles.slideModalDragBar} />
                <View style={styles.slideModalHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: '#fef3c7', alignItems: 'center', justifyContent: 'center' }}>
                      <Zap size={16} color="#d97706" />
                    </View>
                    <View>
                      <Text style={styles.subModalTitle}>Bulk Production Catch-Up</Text>
                      <Text style={styles.subModalSubtitle}>
                        Backfill missed egg harvests for {batch.batch_name}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={() => setBatchBulkModal(false)}
                    style={styles.modalCloseBtn}
                  >
                    <X size={18} color="#71717a" />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 460 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 8, paddingHorizontal: 2 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#d97706' }}>
                      ⚡ {batchBulkEntries.length} day(s) ready
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <TouchableOpacity
                        onPress={handleCopyFirstDayBatchBulk}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e4e4e7', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 }}
                      >
                        <Copy size={11} color="#09090b" />
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#09090b' }}>Copy Day 1</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          const nextD = new Date();
                          nextD.setDate(nextD.getDate() - (batchBulkEntries.length + 1));
                          const dtStr = nextD.toISOString().split('T')[0];
                          setBatchBulkEntries(prev => [...prev, { id: `bb_${Date.now()}`, date: dtStr, crates: '', pieces: '', cracked: '', notes: '' }]);
                        }}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e4e4e7', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 }}
                      >
                        <Plus size={11} color="#09090b" />
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#09090b' }}>+ Add Day</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {batchBulkEntries.map((item, idx) => {
                    const c = parseInt(item.crates) || 0;
                    const p = parseInt(item.pieces) || 0;
                    const cr = parseInt(item.cracked) || 0;
                    const dTotal = c * 30 + p;
                    const dGood = Math.max(0, dTotal - cr);

                    return (
                      <View key={item.id} style={{ backgroundColor: '#f8fafc', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 8 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Calendar size={13} color="#475569" />
                            <TextInput
                              style={{ fontSize: 12, fontWeight: '800', color: '#0f172a', padding: 0 }}
                              value={item.date}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, date: t } : e));
                              }}
                            />
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', backgroundColor: '#e2e8f0', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4 }}>
                              Day {idx + 1}
                            </Text>
                          </View>
                          {batchBulkEntries.length > 1 && (
                            <TouchableOpacity onPress={() => setBatchBulkEntries(prev => prev.filter(e => e.id !== item.id))}>
                              <Trash2 size={12} color="#ef4444" />
                            </TouchableOpacity>
                          )}
                        </View>

                        <View style={styles.row}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 2 }}>Crates (30 pcs)</Text>
                            <TextInput
                              style={styles.textInput}
                              keyboardType="numeric"
                              placeholder="e.g. 15"
                              value={item.crates}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, crates: t } : e));
                              }}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 2 }}>Loose (&lt; 30)</Text>
                            <TextInput
                              style={[styles.textInput, parseInt(item.pieces) >= 30 && { borderColor: '#ef4444', borderWidth: 1.5 }]}
                              keyboardType="numeric"
                              placeholder="0 - 29"
                              value={item.pieces}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, pieces: t } : e));
                              }}
                            />
                          </View>
                          <View style={{ flex: 0.8 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 2 }}>Cracked</Text>
                            <TextInput
                              style={styles.textInput}
                              keyboardType="numeric"
                              placeholder="0"
                              value={item.cracked}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, cracked: t } : e));
                              }}
                            />
                          </View>
                        </View>

                        {parseInt(item.pieces) >= 30 && (
                          <View style={styles.piecesWarningBox}>
                            <AlertTriangle size={12} color="#dc2626" />
                            <Text style={styles.piecesWarningText}>Must be &lt; 30 pcs</Text>
                          </View>
                        )}

                        <Text style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>
                          Day total: {dTotal} eggs ({dGood} good · {cr} cracked)
                        </Text>
                      </View>
                    );
                  })}
                </ScrollView>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTopWidth: 1, borderTopColor: '#e4e4e7', marginTop: 6 }}>
                  <View>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b' }}>TOTAL BULK EGGS</Text>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#09090b' }}>
                      {batchBulkSummary.totalEggs.toLocaleString()} eggs
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={handleSaveBatchBulkProduction}
                    disabled={submittingBatchBulk || batchBulkSummary.invalidPieces}
                    style={[styles.confirmBtn, (submittingBatchBulk || batchBulkSummary.invalidPieces) && { opacity: 0.6 }]}
                  >
                    {submittingBatchBulk ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.confirmBtnText}>Save All ({batchBulkSummary.daysCount} Days)</Text>
                    )}
                  </TouchableOpacity>
                </View>
                <View style={{ height: 20 }} />
              </View>
            </KeyboardAvoidingView>
          </Modal>
        )}

        {/* Sub-modal: Configure Crate Price */}
        {prodPriceModal && (
          <Modal
            transparent
            visible={prodPriceModal}
            animationType="fade"
            onRequestClose={() => setProdPriceModal(false)}
          >
            <View style={styles.subModalOverlay}>
              <View style={styles.subModalBox}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <Text style={styles.subModalTitle}>Configure Crate Price</Text>
                    <Text style={styles.subModalSubtitle}>
                      Standard 30-egg crate price for {batch.batch_name}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setProdPriceModal(false)}>
                    <X size={20} color="#71717a" />
                  </TouchableOpacity>
                </View>

                <Text style={styles.fieldLabel}>Price Per Crate (₦) *</Text>
                <TextInput
                  style={styles.textInput}
                  keyboardType="numeric"
                  placeholder="e.g. 4500"
                  placeholderTextColor="#a1a1aa"
                  value={prodPriceInput}
                  onChangeText={setProdPriceInput}
                />
                <Text style={{ fontSize: 10, color: '#71717a', marginTop: 4 }}>
                  Updating crate price automatically updates valuation across all recorded harvests for this batch.
                </Text>

                <View style={styles.subModalActions}>
                  <TouchableOpacity
                    onPress={() => setProdPriceModal(false)}
                    style={styles.cancelBtn}
                    disabled={savingPrice}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSaveCratePrice}
                    disabled={savingPrice}
                    style={[styles.confirmBtn, savingPrice && { opacity: 0.6 }]}
                  >
                    {savingPrice ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.confirmBtnText}>Save Price</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        )}

        {/* Fullscreen Photo Lightbox Modal */}
        {lightboxPhotoUri && (
          <Modal transparent visible={!!lightboxPhotoUri} animationType="fade" onRequestClose={() => setLightboxPhotoUri(null)}>
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', alignItems: 'center', padding: 16 }}>
              <TouchableOpacity
                onPress={() => setLightboxPhotoUri(null)}
                style={{ position: 'absolute', top: 40, right: 20, zIndex: 10, padding: 8 }}
              >
                <X size={26} color="#ffffff" />
              </TouchableOpacity>
              <Image
                source={{ uri: resolveImageUrl(lightboxPhotoUri) }}
                style={{ width: '100%', height: '80%', borderRadius: 12 }}
                resizeMode="contain"
              />
            </View>
          </Modal>
        )}

        {/* Sub-modal: Bulk Egg Production Catch-Up */}
        {batchBulkModal && (
          <Modal
            transparent
            visible={batchBulkModal}
            animationType="slide"
            onRequestClose={() => setBatchBulkModal(false)}
          >
            <KeyboardAvoidingView style={styles.slideModalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
              <TouchableOpacity
                style={styles.slideModalBackdrop}
                activeOpacity={1}
                onPress={() => setBatchBulkModal(false)}
              />
              <View style={[styles.slideModalSheet, { maxHeight: '88%' }]}>
                <View style={styles.slideModalDragBar} />
                <View style={styles.slideModalHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: '#fef3c7', alignItems: 'center', justifyContent: 'center' }}>
                      <Zap size={16} color="#d97706" />
                    </View>
                    <View>
                      <Text style={styles.subModalTitle}>Bulk Production Catch-Up</Text>
                      <Text style={styles.subModalSubtitle}>
                        Backfill missed egg harvests for {batch.batch_name}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={() => setBatchBulkModal(false)}
                    style={styles.modalCloseBtn}
                  >
                    <X size={18} color="#71717a" />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 460 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 8, paddingHorizontal: 2 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#d97706' }}>
                      ⚡ {batchBulkEntries.length} day(s) ready
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <TouchableOpacity
                        onPress={handleCopyFirstDayBatchBulk}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e4e4e7', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 }}
                      >
                        <Copy size={11} color="#09090b" />
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#09090b' }}>Copy Day 1</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          const nextD = new Date();
                          nextD.setDate(nextD.getDate() - (batchBulkEntries.length + 1));
                          const dtStr = nextD.toISOString().split('T')[0];
                          setBatchBulkEntries(prev => [...prev, { id: `bb_${Date.now()}`, date: dtStr, crates: '', pieces: '', cracked: '', notes: '' }]);
                        }}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e4e4e7', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 }}
                      >
                        <Plus size={11} color="#09090b" />
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#09090b' }}>+ Add Day</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {batchBulkEntries.map((item, idx) => {
                    const c = parseInt(item.crates) || 0;
                    const p = parseInt(item.pieces) || 0;
                    const cr = parseInt(item.cracked) || 0;
                    const dTotal = c * 30 + p;
                    const dGood = Math.max(0, dTotal - cr);

                    return (
                      <View key={item.id} style={{ backgroundColor: '#f8fafc', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 8 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Calendar size={13} color="#475569" />
                            <TextInput
                              style={{ fontSize: 12, fontWeight: '800', color: '#0f172a', padding: 0 }}
                              value={item.date}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, date: t } : e));
                              }}
                            />
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', backgroundColor: '#e2e8f0', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4 }}>
                              Day {idx + 1}
                            </Text>
                          </View>
                          {batchBulkEntries.length > 1 && (
                            <TouchableOpacity onPress={() => setBatchBulkEntries(prev => prev.filter(e => e.id !== item.id))}>
                              <Trash2 size={12} color="#ef4444" />
                            </TouchableOpacity>
                          )}
                        </View>

                        <View style={styles.row}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 2 }}>Crates (30 pcs)</Text>
                            <TextInput
                              style={styles.textInput}
                              keyboardType="numeric"
                              placeholder="e.g. 15"
                              value={item.crates}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, crates: t } : e));
                              }}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 2 }}>Loose (&lt; 30)</Text>
                            <TextInput
                              style={[styles.textInput, parseInt(item.pieces) >= 30 && { borderColor: '#ef4444', borderWidth: 1.5 }]}
                              keyboardType="numeric"
                              placeholder="0 - 29"
                              value={item.pieces}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, pieces: t } : e));
                              }}
                            />
                          </View>
                          <View style={{ flex: 0.8 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 2 }}>Cracked</Text>
                            <TextInput
                              style={styles.textInput}
                              keyboardType="numeric"
                              placeholder="0"
                              value={item.cracked}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, cracked: t } : e));
                              }}
                            />
                          </View>
                        </View>

                        {parseInt(item.pieces) >= 30 && (
                          <View style={styles.piecesWarningBox}>
                            <AlertTriangle size={12} color="#dc2626" />
                            <Text style={styles.piecesWarningText}>Must be &lt; 30 pcs</Text>
                          </View>
                        )}

                        <Text style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>
                          Day total: {dTotal} eggs ({dGood} good · {cr} cracked)
                        </Text>
                      </View>
                    );
                  })}
                </ScrollView>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTopWidth: 1, borderTopColor: '#e4e4e7', marginTop: 6 }}>
                  <View>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b' }}>TOTAL BULK EGGS</Text>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#09090b' }}>
                      {batchBulkSummary.totalEggs.toLocaleString()} eggs
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={handleSaveBatchBulkProduction}
                    disabled={submittingBatchBulk || batchBulkSummary.invalidPieces}
                    style={[styles.confirmBtn, (submittingBatchBulk || batchBulkSummary.invalidPieces) && { opacity: 0.6 }]}
                  >
                    {submittingBatchBulk ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.confirmBtnText}>Save All ({batchBulkSummary.daysCount} Days)</Text>
                    )}
                  </TouchableOpacity>
                </View>
                <View style={{ height: 20 }} />
              </View>
            </KeyboardAvoidingView>
          </Modal>
        )}

        {/* Sub-modal: Configure Crate Price */}
        {prodPriceModal && (
          <Modal
            transparent
            visible={prodPriceModal}
            animationType="fade"
            onRequestClose={() => setProdPriceModal(false)}
          >
            <View style={styles.subModalOverlay}>
              <View style={styles.subModalBox}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <Text style={styles.subModalTitle}>Configure Crate Price</Text>
                    <Text style={styles.subModalSubtitle}>
                      Standard 30-egg crate price for {batch.batch_name}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setProdPriceModal(false)}>
                    <X size={20} color="#71717a" />
                  </TouchableOpacity>
                </View>

                <Text style={styles.fieldLabel}>Price Per Crate (₦) *</Text>
                <TextInput
                  style={styles.textInput}
                  keyboardType="numeric"
                  placeholder="e.g. 4500"
                  placeholderTextColor="#a1a1aa"
                  value={prodPriceInput}
                  onChangeText={setProdPriceInput}
                />
                <Text style={{ fontSize: 10, color: '#71717a', marginTop: 4 }}>
                  Updating crate price automatically updates valuation across all recorded harvests for this batch.
                </Text>

                <View style={styles.subModalActions}>
                  <TouchableOpacity
                    onPress={() => setProdPriceModal(false)}
                    style={styles.cancelBtn}
                    disabled={savingPrice}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSaveCratePrice}
                    disabled={savingPrice}
                    style={[styles.confirmBtn, savingPrice && { opacity: 0.6 }]}
                  >
                    {savingPrice ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.confirmBtnText}>Save Price</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        )}

        {/* Sub-modal: Ad-Hoc Care Log (Single & Multi-Day Range, Slide-in Bottom Sheet) */}
        {adHocModalOpen && (
          <Modal transparent visible={adHocModalOpen} animationType="slide" onRequestClose={() => setAdHocModalOpen(false)}>
            <KeyboardAvoidingView style={styles.slideModalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
              <TouchableOpacity
                style={styles.slideModalBackdrop}
                activeOpacity={1}
                onPress={() => setAdHocModalOpen(false)}
              />
              <View style={styles.slideModalSheet}>
                <View style={styles.slideModalDragBar} />
                <View style={styles.slideModalHeader}>
                  <View>
                    <Text style={styles.subModalTitle}>Log Care Treatment</Text>
                    <Text style={styles.subModalSubtitle}>Emergency treatment or multi-day course.</Text>
                  </View>
                  <TouchableOpacity onPress={() => setAdHocModalOpen(false)} style={styles.modalCloseBtn}>
                    <X size={18} color="#71717a" />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 540 }}>
                  {/* Mode Toggle: Single Day vs Multi-Day Course */}
                  <View style={styles.modeToggleRow}>
                    <TouchableOpacity
                      onPress={() => setAdHocMode('single')}
                      style={[styles.modeToggleBtn, adHocMode === 'single' && styles.modeToggleBtnActive]}
                    >
                      <Text style={[styles.modeToggleText, adHocMode === 'single' && styles.modeToggleTextActive]}>
                        📅 Single Day
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setAdHocMode('range')}
                      style={[styles.modeToggleBtn, adHocMode === 'range' && styles.modeToggleBtnActive]}
                    >
                      <Text style={[styles.modeToggleText, adHocMode === 'range' && styles.modeToggleTextActive]}>
                        💊 Multi-Day Course
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Date or Range Inputs */}
                  {adHocMode === 'range' ? (
                    <View>
                      <View style={styles.presetRow}>
                        <Text style={styles.presetLabel}>Presets:</Text>
                        {[
                          { label: '3 Days', days: 3 },
                          { label: '5 Days (Antibiotics)', days: 5 },
                          { label: '7 Days', days: 7 },
                        ].map((p) => (
                          <TouchableOpacity
                            key={p.days}
                            onPress={() => handleDurationPreset(p.days)}
                            style={[
                              styles.chip,
                              adHocDuration === p.days && styles.chipActive,
                              { marginRight: 4, paddingVertical: 3 },
                            ]}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                adHocDuration === p.days && styles.chipTextActive,
                                { fontSize: 10 },
                              ]}
                            >
                              {p.label}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>

                      <View style={styles.row}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLabel}>Start Date (YYYY-MM-DD)</Text>
                          <TextInput
                            style={styles.textInput}
                            value={adHocDate}
                            onChangeText={handleStartDateChange}
                            placeholder="YYYY-MM-DD"
                            placeholderTextColor="#a1a1aa"
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLabel}>End Date ({adHocDuration}d)</Text>
                          <TextInput
                            style={styles.textInput}
                            value={adHocEndDate}
                            onChangeText={setAdHocEndDate}
                            placeholder="YYYY-MM-DD"
                            placeholderTextColor="#a1a1aa"
                          />
                        </View>
                      </View>

                      <View style={styles.rangeInfoBox}>
                        <Text style={styles.rangeInfoText}>
                          Continuous treatment for {adHocDuration} days. Will create {adHocDuration} linked daily audit records.
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <View>
                      <Text style={styles.fieldLabel}>Date Administered (YYYY-MM-DD) *</Text>
                      <TextInput
                        style={styles.textInput}
                        value={adHocDate}
                        onChangeText={setAdHocDate}
                        placeholder="YYYY-MM-DD"
                        placeholderTextColor="#a1a1aa"
                      />
                    </View>
                  )}

                  <Text style={styles.fieldLabel}>Treatment Title *</Text>
                  <TextInput
                    style={styles.textInput}
                    value={adHocTitle}
                    onChangeText={setAdHocTitle}
                    placeholder={adHocMode === 'range' ? 'e.g. Tylodox 5-Day CRD Treatment' : 'e.g. Newcastle Booster'}
                    placeholderTextColor="#a1a1aa"
                  />

                  {/* Dropdown: Care Type */}
                  <DropdownSelector
                    label="Care Type *"
                    value={adHocCareType}
                    options={CARE_TYPE_OPTIONS}
                    onSelect={setAdHocCareType}
                  />

                  {adHocCareType === 'custom' && (
                    <TextInput
                      style={[styles.textInput, { marginTop: 4 }]}
                      value={adHocCustomCareType}
                      onChangeText={setAdHocCustomCareType}
                      placeholder="Enter custom care type..."
                      placeholderTextColor="#a1a1aa"
                    />
                  )}

                  <View style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.fieldLabel}>Product Name</Text>
                      <TextInput
                        style={styles.textInput}
                        value={adHocProduct}
                        onChangeText={setAdHocProduct}
                        placeholder="e.g. Tylodox 10%"
                        placeholderTextColor="#a1a1aa"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.fieldLabel}>Dosage</Text>
                      <TextInput
                        style={styles.textInput}
                        value={adHocDosage}
                        onChangeText={setAdHocDosage}
                        placeholder="e.g. 1g / 2L"
                        placeholderTextColor="#a1a1aa"
                      />
                    </View>
                  </View>

                  {/* Dropdown: Administration Route */}
                  <DropdownSelector
                    label="Administration Route *"
                    value={adHocRoute}
                    options={ROUTE_OPTIONS}
                    onSelect={setAdHocRoute}
                  />

                  <Text style={styles.fieldLabel}>Notes / Observations</Text>
                  <TextInput
                    style={[styles.textInput, { height: 60, textAlignVertical: 'top' }]}
                    multiline
                    value={adHocNotes}
                    onChangeText={setAdHocNotes}
                    placeholder="Describe flock condition, symptoms, or bird response..."
                    placeholderTextColor="#a1a1aa"
                  />

                  <View style={styles.subModalActions}>
                    <TouchableOpacity
                      onPress={() => setAdHocModalOpen(false)}
                      style={styles.cancelBtn}
                    >
                      <Text style={styles.cancelBtnText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleSaveAdHoc}
                      disabled={savingAdHoc}
                      style={styles.confirmBtn}
                    >
                      {savingAdHoc ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <Text style={styles.confirmBtnText}>
                          {adHocMode === 'range' ? `Record ${adHocDuration}-Day Course` : 'Save Log'}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                  <View style={{ height: 30 }} />
                </ScrollView>
              </View>
            </KeyboardAvoidingView>
          </Modal>
        )}

        {/* Sub-modal: Bulk Egg Production Catch-Up */}
        {batchBulkModal && (
          <Modal
            transparent
            visible={batchBulkModal}
            animationType="slide"
            onRequestClose={() => setBatchBulkModal(false)}
          >
            <KeyboardAvoidingView style={styles.slideModalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
              <TouchableOpacity
                style={styles.slideModalBackdrop}
                activeOpacity={1}
                onPress={() => setBatchBulkModal(false)}
              />
              <View style={[styles.slideModalSheet, { maxHeight: '88%' }]}>
                <View style={styles.slideModalDragBar} />
                <View style={styles.slideModalHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: '#fef3c7', alignItems: 'center', justifyContent: 'center' }}>
                      <Zap size={16} color="#d97706" />
                    </View>
                    <View>
                      <Text style={styles.subModalTitle}>Bulk Production Catch-Up</Text>
                      <Text style={styles.subModalSubtitle}>
                        Backfill missed egg harvests for {batch.batch_name}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={() => setBatchBulkModal(false)}
                    style={styles.modalCloseBtn}
                  >
                    <X size={18} color="#71717a" />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 460 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 8, paddingHorizontal: 2 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#d97706' }}>
                      ⚡ {batchBulkEntries.length} day(s) ready
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <TouchableOpacity
                        onPress={handleCopyFirstDayBatchBulk}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e4e4e7', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 }}
                      >
                        <Copy size={11} color="#09090b" />
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#09090b' }}>Copy Day 1</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          const nextD = new Date();
                          nextD.setDate(nextD.getDate() - (batchBulkEntries.length + 1));
                          const dtStr = nextD.toISOString().split('T')[0];
                          setBatchBulkEntries(prev => [...prev, { id: `bb_${Date.now()}`, date: dtStr, crates: '', pieces: '', cracked: '', notes: '' }]);
                        }}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e4e4e7', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 }}
                      >
                        <Plus size={11} color="#09090b" />
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#09090b' }}>+ Add Day</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {batchBulkEntries.map((item, idx) => {
                    const c = parseInt(item.crates) || 0;
                    const p = parseInt(item.pieces) || 0;
                    const cr = parseInt(item.cracked) || 0;
                    const dTotal = c * 30 + p;
                    const dGood = Math.max(0, dTotal - cr);

                    return (
                      <View key={item.id} style={{ backgroundColor: '#f8fafc', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 8 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Calendar size={13} color="#475569" />
                            <TextInput
                              style={{ fontSize: 12, fontWeight: '800', color: '#0f172a', padding: 0 }}
                              value={item.date}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, date: t } : e));
                              }}
                            />
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', backgroundColor: '#e2e8f0', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4 }}>
                              Day {idx + 1}
                            </Text>
                          </View>
                          {batchBulkEntries.length > 1 && (
                            <TouchableOpacity onPress={() => setBatchBulkEntries(prev => prev.filter(e => e.id !== item.id))}>
                              <Trash2 size={12} color="#ef4444" />
                            </TouchableOpacity>
                          )}
                        </View>

                        <View style={styles.row}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 2 }}>Crates (30 pcs)</Text>
                            <TextInput
                              style={styles.textInput}
                              keyboardType="numeric"
                              placeholder="e.g. 15"
                              value={item.crates}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, crates: t } : e));
                              }}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 2 }}>Loose (&lt; 30)</Text>
                            <TextInput
                              style={[styles.textInput, parseInt(item.pieces) >= 30 && { borderColor: '#ef4444', borderWidth: 1.5 }]}
                              keyboardType="numeric"
                              placeholder="0 - 29"
                              value={item.pieces}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, pieces: t } : e));
                              }}
                            />
                          </View>
                          <View style={{ flex: 0.8 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 2 }}>Cracked</Text>
                            <TextInput
                              style={styles.textInput}
                              keyboardType="numeric"
                              placeholder="0"
                              value={item.cracked}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, cracked: t } : e));
                              }}
                            />
                          </View>
                        </View>

                        {parseInt(item.pieces) >= 30 && (
                          <View style={styles.piecesWarningBox}>
                            <AlertTriangle size={12} color="#dc2626" />
                            <Text style={styles.piecesWarningText}>Must be &lt; 30 pcs</Text>
                          </View>
                        )}

                        <Text style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>
                          Day total: {dTotal} eggs ({dGood} good · {cr} cracked)
                        </Text>
                      </View>
                    );
                  })}
                </ScrollView>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTopWidth: 1, borderTopColor: '#e4e4e7', marginTop: 6 }}>
                  <View>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b' }}>TOTAL BULK EGGS</Text>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#09090b' }}>
                      {batchBulkSummary.totalEggs.toLocaleString()} eggs
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={handleSaveBatchBulkProduction}
                    disabled={submittingBatchBulk || batchBulkSummary.invalidPieces}
                    style={[styles.confirmBtn, (submittingBatchBulk || batchBulkSummary.invalidPieces) && { opacity: 0.6 }]}
                  >
                    {submittingBatchBulk ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.confirmBtnText}>Save All ({batchBulkSummary.daysCount} Days)</Text>
                    )}
                  </TouchableOpacity>
                </View>
                <View style={{ height: 20 }} />
              </View>
            </KeyboardAvoidingView>
          </Modal>
        )}

        {/* Sub-modal: Configure Crate Price */}
        {prodPriceModal && (
          <Modal
            transparent
            visible={prodPriceModal}
            animationType="fade"
            onRequestClose={() => setProdPriceModal(false)}
          >
            <View style={styles.subModalOverlay}>
              <View style={styles.subModalBox}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <Text style={styles.subModalTitle}>Configure Crate Price</Text>
                    <Text style={styles.subModalSubtitle}>
                      Standard 30-egg crate price for {batch.batch_name}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setProdPriceModal(false)}>
                    <X size={20} color="#71717a" />
                  </TouchableOpacity>
                </View>

                <Text style={styles.fieldLabel}>Price Per Crate (₦) *</Text>
                <TextInput
                  style={styles.textInput}
                  keyboardType="numeric"
                  placeholder="e.g. 4500"
                  placeholderTextColor="#a1a1aa"
                  value={prodPriceInput}
                  onChangeText={setProdPriceInput}
                />
                <Text style={{ fontSize: 10, color: '#71717a', marginTop: 4 }}>
                  Updating crate price automatically updates valuation across all recorded harvests for this batch.
                </Text>

                <View style={styles.subModalActions}>
                  <TouchableOpacity
                    onPress={() => setProdPriceModal(false)}
                    style={styles.cancelBtn}
                    disabled={savingPrice}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSaveCratePrice}
                    disabled={savingPrice}
                    style={[styles.confirmBtn, savingPrice && { opacity: 0.6 }]}
                  >
                    {savingPrice ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.confirmBtnText}>Save Price</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        )}

        {/* Sub-modal: Record Batch Expense (Slide-in Bottom Sheet) */}
        {expenseModalOpen && (
          <Modal
            transparent
            visible={expenseModalOpen}
            animationType="slide"
            onRequestClose={() => setExpenseModalOpen(false)}
          >
            <KeyboardAvoidingView style={styles.slideModalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
              <TouchableOpacity
                style={styles.slideModalBackdrop}
                activeOpacity={1}
                onPress={() => setExpenseModalOpen(false)}
              />
              <View style={styles.slideModalSheet}>
                <View style={styles.slideModalDragBar} />
                <View style={styles.slideModalHeader}>
                  <View>
                    <Text style={styles.subModalTitle}>Record Batch Expense</Text>
                    <Text style={styles.subModalSubtitle}>
                      Assign direct financial cost to {batch.batch_name}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setExpenseModalOpen(false)}
                    style={styles.modalCloseBtn}
                  >
                    <X size={18} color="#71717a" />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 520 }}>
                  {/* Category */}
                  <DropdownSelector
                    label="Expense Category *"
                    value={expCategory}
                    options={[
                      { label: 'Feed Purchase', value: 'Feed' },
                      { label: 'Medications / Vaccines', value: 'Medication / Vaccines' },
                      { label: 'Supplements & Vitamins', value: 'Supplements / Vitamins' },
                      { label: 'Chicks / Stock Acquisition', value: 'Chicks / Stock Acquisition' },
                      { label: 'Care & Health Treatment', value: 'Care & Health' },
                      { label: 'Bedding, Litter & Charcoal', value: 'Bedding & Litter' },
                      { label: 'Equipment & Feeders', value: 'Equipment' },
                      { label: 'Other Direct Batch Expense', value: 'Other' },
                    ]}
                    onSelect={setExpCategory}
                  />

                  {/* Feed specific fields */}
                  {(expCategory === 'Feed' || expCategory === 'Feed Purchase') ? (
                    <>
                      <Text style={styles.fieldLabel}>Feed Brand / Formula *</Text>
                      <TextInput
                        style={styles.textInput}
                        value={expFeedBrand}
                        onChangeText={setExpFeedBrand}
                        placeholder="e.g. TopFeed Layer Mash"
                        placeholderTextColor="#a1a1aa"
                      />

                      <View style={styles.row}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.fieldLabel}>Quantity (Bags) *</Text>
                          <TextInput
                            style={styles.textInput}
                            keyboardType="numeric"
                            value={expQuantity}
                            onChangeText={setExpQuantity}
                            placeholder="e.g. 4"
                            placeholderTextColor="#a1a1aa"
                          />
                        </View>
                        <View style={{ flex: 1.2 }}>
                          <Text style={styles.fieldLabel}>Price / Bag (₦) *</Text>
                          <TextInput
                            style={styles.textInput}
                            keyboardType="numeric"
                            value={expPricePerUnit}
                            onChangeText={setExpPricePerUnit}
                            placeholder="e.g. 15600"
                            placeholderTextColor="#a1a1aa"
                          />
                        </View>
                      </View>

                      <View style={{ backgroundColor: '#f4f4f5', borderRadius: 8, padding: 10, marginVertical: 6 }}>
                        <Text style={{ fontSize: 10, color: '#71717a', fontWeight: '700' }}>TOTAL AMOUNT</Text>
                        <Text style={{ fontSize: 18, fontWeight: '900', color: '#09090b', marginTop: 2 }}>
                          ₦{Number((parseFloat(expQuantity) || 0) * (parseFloat(expPricePerUnit) || 0)).toLocaleString()}
                        </Text>
                      </View>
                    </>
                  ) : (
                    <>
                      <Text style={styles.fieldLabel}>Total Expense Amount (₦) *</Text>
                      <TextInput
                        style={styles.textInput}
                        keyboardType="numeric"
                        value={expAmount}
                        onChangeText={setExpAmount}
                        placeholder="e.g. 25000"
                        placeholderTextColor="#a1a1aa"
                      />
                    </>
                  )}

                  <Text style={styles.fieldLabel}>Expense Date *</Text>
                  <TextInput
                    style={styles.textInput}
                    value={expDate}
                    onChangeText={setExpDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#a1a1aa"
                  />

                  <Text style={styles.fieldLabel}>Notes / Purpose (Optional)</Text>
                  <TextInput
                    style={[styles.textInput, { height: 60, textAlignVertical: 'top' }]}
                    multiline
                    value={expNotes}
                    onChangeText={setExpNotes}
                    placeholder="e.g. Supplier, batch purpose, delivery invoice #..."
                    placeholderTextColor="#a1a1aa"
                  />

                  <View style={styles.subModalActions}>
                    <TouchableOpacity
                      onPress={() => setExpenseModalOpen(false)}
                      style={styles.cancelBtn}
                    >
                      <Text style={styles.cancelBtnText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleRecordBatchExpense}
                      disabled={savingExpense}
                      style={styles.confirmBtn}
                    >
                      {savingExpense ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <Text style={styles.confirmBtnText}>Record Expense</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                  <View style={{ height: 30 }} />
                </ScrollView>
              </View>
            </KeyboardAvoidingView>
          </Modal>
        )}

        {/* Sub-modal: Record Egg Harvest */}
        {prodRecordModal && (
          <Modal
            transparent
            visible={prodRecordModal}
            animationType="slide"
            onRequestClose={() => setProdRecordModal(false)}
          >
            <KeyboardAvoidingView style={styles.slideModalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
              <TouchableOpacity
                style={styles.slideModalBackdrop}
                activeOpacity={1}
                onPress={() => setProdRecordModal(false)}
              />
              <View style={styles.slideModalSheet}>
                <View style={styles.slideModalDragBar} />
                <View style={styles.slideModalHeader}>
                  <View>
                    <Text style={styles.subModalTitle}>Record Daily Harvest</Text>
                    <Text style={styles.subModalSubtitle}>
                      For {batch.batch_name} ({batch.current_count} birds)
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setProdRecordModal(false)}
                    style={styles.modalCloseBtn}
                  >
                    <X size={18} color="#71717a" />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 520 }}>
                  <Text style={styles.fieldLabel}>Harvest Date *</Text>
                  <TextInput
                    style={styles.textInput}
                    value={prodDate}
                    onChangeText={setProdDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#a1a1aa"
                  />

                  <View style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.fieldLabel}>Full Crates (30 pcs/crate) *</Text>
                      <TextInput
                        style={styles.textInput}
                        keyboardType="numeric"
                        placeholder="e.g. 15"
                        placeholderTextColor="#a1a1aa"
                        value={prodCrates}
                        onChangeText={setProdCrates}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.fieldLabel}>Loose Pieces (&lt; 30) *</Text>
                      <TextInput
                        style={[
                          styles.textInput,
                          parseInt(prodPieces) >= 30 && { borderColor: '#ef4444', borderWidth: 1.5 },
                        ]}
                        keyboardType="numeric"
                        placeholder="0 - 29"
                        placeholderTextColor="#a1a1aa"
                        value={prodPieces}
                        onChangeText={setProdPieces}
                      />
                    </View>
                  </View>

                  {parseInt(prodPieces) >= 30 && (
                    <View style={styles.piecesWarningBox}>
                      <AlertTriangle size={13} color="#dc2626" />
                      <Text style={styles.piecesWarningText}>
                        Loose pieces must be strictly less than 30 (30 pieces = 1 crate). Please convert {prodPieces} pieces into crate(s).
                      </Text>
                    </View>
                  )}

                  <Text style={styles.fieldLabel}>Cracked / Broken Pieces</Text>
                  <TextInput
                    style={styles.textInput}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor="#a1a1aa"
                    value={prodCracked}
                    onChangeText={setProdCracked}
                  />

                  {parseInt(prodCracked) > 0 && (
                    <View style={{ marginBottom: 12 }}>
                      <Text style={[styles.fieldLabel, { color: '#b45309' }]}>Reason for Crack *</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: 'row', gap: 6 }}>
                        {[
                          'Cage Belt / Friction',
                          'Pecking / Cannibalism',
                          'Rough Collection / Handling',
                          'Thin Shell / Calcium Deficiency',
                          'Overcrowded Nest Box',
                          'Transport / Movement',
                          'Other',
                        ].map((r) => {
                          const isSel = prodCrackReason === r;
                          return (
                            <TouchableOpacity
                              key={r}
                              onPress={() => setProdCrackReason(r)}
                              style={[
                                {
                                  paddingHorizontal: 10,
                                  paddingVertical: 6,
                                  borderRadius: 8,
                                  backgroundColor: isSel ? '#09090b' : '#f4f4f5',
                                  marginRight: 6,
                                  borderWidth: 1,
                                  borderColor: isSel ? '#09090b' : '#e4e4e7',
                                },
                              ]}
                            >
                              <Text style={{ fontSize: 11, fontWeight: '700', color: isSel ? '#ffffff' : '#3f3f46' }}>
                                {r}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                  )}

                  <Text style={styles.fieldLabel}>Notes / Observation (Optional)</Text>
                  <TextInput
                    style={[styles.textInput, { height: 60, textAlignVertical: 'top' }]}
                    multiline
                    value={prodNotes}
                    onChangeText={setProdNotes}
                    placeholder="e.g. Morning harvest, egg shell quality..."
                    placeholderTextColor="#a1a1aa"
                  />

                  {/* Live Calculation Preview Box */}
                  <View style={styles.prodPreviewBox}>
                    <Text style={styles.prodPreviewTitle}>Live Calculation Preview</Text>
                    <View style={styles.prodPreviewRow}>
                      <Text style={styles.prodPreviewLabel}>Total Collected:</Text>
                      <Text style={styles.prodPreviewVal}>
                        {harvestPreview.total} eggs ({harvestPreview.crates} crt + {harvestPreview.pieces} pcs)
                      </Text>
                    </View>
                    <View style={styles.prodPreviewRow}>
                      <Text style={styles.prodPreviewLabel}>Good Eggs:</Text>
                      <Text style={[styles.prodPreviewVal, { color: '#16a34a' }]}>
                        {harvestPreview.good} eggs ({harvestPreview.cracked} cracked)
                      </Text>
                    </View>
                    <View style={styles.prodPreviewRow}>
                      <Text style={styles.prodPreviewLabel}>Hen-Day Lay Rate:</Text>
                      <Text style={[styles.prodPreviewVal, { color: '#2563eb' }]}>
                        {harvestPreview.layRate}%
                      </Text>
                    </View>
                    {harvestPreview.cratePrice > 0 && (
                      <View style={styles.prodPreviewRow}>
                        <Text style={styles.prodPreviewLabel}>Estimated Value:</Text>
                        <Text style={styles.prodPreviewVal}>
                          ₦{Number(harvestPreview?.valuation || 0).toLocaleString()} (@ ₦{Number(harvestPreview?.cratePrice || 0).toLocaleString()}/crate)
                        </Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.subModalActions}>
                    <TouchableOpacity
                      onPress={() => setProdRecordModal(false)}
                      style={styles.cancelBtn}
                      disabled={submittingProd}
                    >
                      <Text style={styles.cancelBtnText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleSaveProduction}
                      disabled={submittingProd || parseInt(prodPieces) >= 30}
                      style={[styles.confirmBtn, (submittingProd || parseInt(prodPieces) >= 30) && { opacity: 0.6 }]}
                    >
                      {submittingProd ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <Text style={styles.confirmBtnText}>Save Harvest</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                  <View style={{ height: 30 }} />
                </ScrollView>
              </View>
            </KeyboardAvoidingView>
          </Modal>
        )}

        {/* Sub-modal: Bulk Egg Production Catch-Up */}
        {batchBulkModal && (
          <Modal
            transparent
            visible={batchBulkModal}
            animationType="slide"
            onRequestClose={() => setBatchBulkModal(false)}
          >
            <KeyboardAvoidingView style={styles.slideModalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
              <TouchableOpacity
                style={styles.slideModalBackdrop}
                activeOpacity={1}
                onPress={() => setBatchBulkModal(false)}
              />
              <View style={[styles.slideModalSheet, { maxHeight: '88%' }]}>
                <View style={styles.slideModalDragBar} />
                <View style={styles.slideModalHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: '#fef3c7', alignItems: 'center', justifyContent: 'center' }}>
                      <Zap size={16} color="#d97706" />
                    </View>
                    <View>
                      <Text style={styles.subModalTitle}>Bulk Production Catch-Up</Text>
                      <Text style={styles.subModalSubtitle}>
                        Backfill missed egg harvests for {batch.batch_name}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={() => setBatchBulkModal(false)}
                    style={styles.modalCloseBtn}
                  >
                    <X size={18} color="#71717a" />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 460 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 8, paddingHorizontal: 2 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#d97706' }}>
                      ⚡ {batchBulkEntries.length} day(s) ready
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <TouchableOpacity
                        onPress={handleCopyFirstDayBatchBulk}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e4e4e7', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 }}
                      >
                        <Copy size={11} color="#09090b" />
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#09090b' }}>Copy Day 1</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          const nextD = new Date();
                          nextD.setDate(nextD.getDate() - (batchBulkEntries.length + 1));
                          const dtStr = nextD.toISOString().split('T')[0];
                          setBatchBulkEntries(prev => [...prev, { id: `bb_${Date.now()}`, date: dtStr, crates: '', pieces: '', cracked: '', notes: '' }]);
                        }}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#ffffff', borderWidth: 1, borderColor: '#e4e4e7', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6 }}
                      >
                        <Plus size={11} color="#09090b" />
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#09090b' }}>+ Add Day</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {batchBulkEntries.map((item, idx) => {
                    const c = parseInt(item.crates) || 0;
                    const p = parseInt(item.pieces) || 0;
                    const cr = parseInt(item.cracked) || 0;
                    const dTotal = c * 30 + p;
                    const dGood = Math.max(0, dTotal - cr);

                    return (
                      <View key={item.id} style={{ backgroundColor: '#f8fafc', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 8 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Calendar size={13} color="#475569" />
                            <TextInput
                              style={{ fontSize: 12, fontWeight: '800', color: '#0f172a', padding: 0 }}
                              value={item.date}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, date: t } : e));
                              }}
                            />
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', backgroundColor: '#e2e8f0', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4 }}>
                              Day {idx + 1}
                            </Text>
                          </View>
                          {batchBulkEntries.length > 1 && (
                            <TouchableOpacity onPress={() => setBatchBulkEntries(prev => prev.filter(e => e.id !== item.id))}>
                              <Trash2 size={12} color="#ef4444" />
                            </TouchableOpacity>
                          )}
                        </View>

                        <View style={styles.row}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 2 }}>Crates (30 pcs)</Text>
                            <TextInput
                              style={styles.textInput}
                              keyboardType="numeric"
                              placeholder="e.g. 15"
                              value={item.crates}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, crates: t } : e));
                              }}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 2 }}>Loose (&lt; 30)</Text>
                            <TextInput
                              style={[styles.textInput, parseInt(item.pieces) >= 30 && { borderColor: '#ef4444', borderWidth: 1.5 }]}
                              keyboardType="numeric"
                              placeholder="0 - 29"
                              value={item.pieces}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, pieces: t } : e));
                              }}
                            />
                          </View>
                          <View style={{ flex: 0.8 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b', marginBottom: 2 }}>Cracked</Text>
                            <TextInput
                              style={styles.textInput}
                              keyboardType="numeric"
                              placeholder="0"
                              value={item.cracked}
                              onChangeText={(t) => {
                                setBatchBulkEntries(prev => prev.map(e => e.id === item.id ? { ...e, cracked: t } : e));
                              }}
                            />
                          </View>
                        </View>

                        {parseInt(item.pieces) >= 30 && (
                          <View style={styles.piecesWarningBox}>
                            <AlertTriangle size={12} color="#dc2626" />
                            <Text style={styles.piecesWarningText}>Must be &lt; 30 pcs</Text>
                          </View>
                        )}

                        <Text style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>
                          Day total: {dTotal} eggs ({dGood} good · {cr} cracked)
                        </Text>
                      </View>
                    );
                  })}
                </ScrollView>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTopWidth: 1, borderTopColor: '#e4e4e7', marginTop: 6 }}>
                  <View>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748b' }}>TOTAL BULK EGGS</Text>
                    <Text style={{ fontSize: 14, fontWeight: '900', color: '#09090b' }}>
                      {batchBulkSummary.totalEggs.toLocaleString()} eggs
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={handleSaveBatchBulkProduction}
                    disabled={submittingBatchBulk || batchBulkSummary.invalidPieces}
                    style={[styles.confirmBtn, (submittingBatchBulk || batchBulkSummary.invalidPieces) && { opacity: 0.6 }]}
                  >
                    {submittingBatchBulk ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.confirmBtnText}>Save All ({batchBulkSummary.daysCount} Days)</Text>
                    )}
                  </TouchableOpacity>
                </View>
                <View style={{ height: 20 }} />
              </View>
            </KeyboardAvoidingView>
          </Modal>
        )}

        {/* Sub-modal: Configure Crate Price */}
        {prodPriceModal && (
          <Modal
            transparent
            visible={prodPriceModal}
            animationType="fade"
            onRequestClose={() => setProdPriceModal(false)}
          >
            <View style={styles.subModalOverlay}>
              <View style={styles.subModalBox}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <Text style={styles.subModalTitle}>Configure Crate Price</Text>
                    <Text style={styles.subModalSubtitle}>
                      Standard 30-egg crate price for {batch.batch_name}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setProdPriceModal(false)}>
                    <X size={20} color="#71717a" />
                  </TouchableOpacity>
                </View>

                <Text style={styles.fieldLabel}>Price Per Crate (₦) *</Text>
                <TextInput
                  style={styles.textInput}
                  keyboardType="numeric"
                  placeholder="e.g. 4500"
                  placeholderTextColor="#a1a1aa"
                  value={prodPriceInput}
                  onChangeText={setProdPriceInput}
                />
                <Text style={{ fontSize: 10, color: '#71717a', marginTop: 4 }}>
                  Updating crate price automatically updates valuation across all recorded harvests for this batch.
                </Text>

                <View style={styles.subModalActions}>
                  <TouchableOpacity
                    onPress={() => setProdPriceModal(false)}
                    style={styles.cancelBtn}
                    disabled={savingPrice}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSaveCratePrice}
                    disabled={savingPrice}
                    style={[styles.confirmBtn, savingPrice && { opacity: 0.6 }]}
                  >
                    {savingPrice ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.confirmBtnText}>Save Price</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        )}
      </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    paddingTop: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
    gap: 10,
  },
  headerTitleWrap: {
    flex: 1,
  },
  batchTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#09090b',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  badge: {
    backgroundColor: '#f4f4f5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#3f3f46',
    textTransform: 'uppercase',
  },
  badgeActive: {
    backgroundColor: '#dcfce7',
  },
  badgeActiveText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#15803d',
    textTransform: 'uppercase',
  },
  ageText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#71717a',
  },
  closeBtn: {
    padding: 6,
  },
  kpiStrip: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
    backgroundColor: '#fafafa',
  },
  kpiCol: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRightWidth: 1,
    borderRightColor: '#f4f4f5',
  },
  kpiLabel: {
    fontSize: 10,
    color: '#71717a',
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  kpiVal: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
    marginTop: 2,
  },
  kpiSub: {
    fontSize: 10,
    fontWeight: 'normal',
    color: '#a1a1aa',
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
    maxHeight: 50,
  },
  tabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#f4f4f5',
    marginRight: 6,
    gap: 4,
  },
  tabChipActive: {
    backgroundColor: '#09090b',
  },
  tabChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#52525b',
  },
  tabChipTextActive: {
    color: '#ffffff',
  },
  tabBadge: {
    backgroundColor: '#e4e4e7',
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  tabBadgeActive: {
    backgroundColor: '#27272a',
  },
  tabBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#09090b',
  },
  tabBadgeTextActive: {
    color: '#ffffff',
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 12,
    color: '#71717a',
  },
  contentScroll: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  tabSection: {
    marginBottom: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
  },
  subSectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#3f3f46',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  actionBtnSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e4e4e7',
  },
  actionBtnSmallText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#09090b',
  },
  emptyBox: {
    padding: 16,
    backgroundColor: '#fafafa',
    borderWidth: 1,
    borderColor: '#f4f4f5',
    borderRadius: 8,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12,
    color: '#a1a1aa',
  },
  dueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    marginBottom: 8,
    gap: 10,
  },
  taskTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  taskTypeTag: {
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
    backgroundColor: '#fef3c7',
    color: '#b45309',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  customTag: {
    fontSize: 9,
    fontWeight: '700',
    backgroundColor: '#e4e4e7',
    color: '#27272a',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  taskTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#09090b',
  },
  taskDesc: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 3,
  },
  taskProduct: {
    fontSize: 11,
    color: '#52525b',
    marginTop: 2,
    fontWeight: '500',
  },
  administerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#09090b',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
  },
  administerBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  upcomingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderWidth: 1,
    borderColor: '#f4f4f5',
    borderRadius: 8,
    marginBottom: 6,
    gap: 10,
  },
  weekPill: {
    width: 32,
    alignItems: 'center',
  },
  weekPillLabel: {
    fontSize: 9,
    color: '#a1a1aa',
    textTransform: 'uppercase',
  },
  weekPillVal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
  },
  upcomingTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#09090b',
  },
  upcomingSub: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 1,
  },
  logPillBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 6,
  },
  logPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#27272a',
  },
  completedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    marginBottom: 6,
  },
  completedTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#09090b',
  },
  completedSub: {
    fontSize: 10,
    color: '#15803d',
    marginTop: 1,
  },
  logCard: {
    padding: 12,
    borderWidth: 1,
    borderColor: '#f4f4f5',
    borderRadius: 8,
    marginBottom: 8,
    backgroundColor: '#fafafa',
  },
  logTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  logTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#09090b',
  },
  logDate: {
    fontSize: 11,
    color: '#71717a',
  },
  logProduct: {
    fontSize: 11,
    color: '#52525b',
    marginTop: 2,
  },
  logNotes: {
    fontSize: 11,
    color: '#71717a',
    fontStyle: 'italic',
    marginTop: 4,
  },
  logFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#f4f4f5',
    marginTop: 6,
    paddingTop: 6,
  },
  logAuthor: {
    fontSize: 10,
    color: '#a1a1aa',
  },
  logCost: {
    fontSize: 11,
    fontWeight: '700',
    color: '#09090b',
  },
  mortCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 12,
    borderWidth: 1,
    borderColor: '#f4f4f5',
    borderRadius: 8,
    marginBottom: 8,
  },
  mortCount: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ef4444',
  },
  mortReason: {
    fontSize: 12,
    fontWeight: '600',
    color: '#09090b',
    marginTop: 2,
  },
  mortNotes: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 2,
  },
  mortDate: {
    fontSize: 11,
    color: '#71717a',
  },
  mortAuthor: {
    fontSize: 10,
    color: '#a1a1aa',
    marginTop: 2,
  },
  expenseBox: {
    padding: 14,
    borderWidth: 1,
    borderColor: '#f4f4f5',
    borderRadius: 10,
    marginBottom: 10,
    backgroundColor: '#fafafa',
  },
  expenseLabel: {
    fontSize: 11,
    color: '#71717a',
    fontWeight: '600',
  },
  expenseVal: {
    fontSize: 18,
    fontWeight: '800',
    color: '#09090b',
    marginTop: 2,
  },
  expenseSub: {
    fontSize: 11,
    color: '#a1a1aa',
    marginTop: 2,
  },
  subModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  subModalBox: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 20,
  },
  subModalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#09090b',
  },
  subModalSubtitle: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 2,
    marginBottom: 10,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#3f3f46',
    marginTop: 8,
    marginBottom: 4,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    color: '#09090b',
    backgroundColor: '#fafafa',
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  subModalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 14,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 6,
  },
  cancelBtnText: {
    fontSize: 12,
    color: '#71717a',
    fontWeight: '600',
  },
  confirmBtn: {
    backgroundColor: '#09090b',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  confirmBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  logBadgeRow: {
    flexDirection: 'row',
    gap: 6,
    marginVertical: 4,
    flexWrap: 'wrap',
  },
  careTypePill: {
    backgroundColor: '#f4f4f5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  careTypePillText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#52525b',
    textTransform: 'uppercase',
  },
  courseBadgePill: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  courseBadgePillText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  chipScroll: {
    marginVertical: 4,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#fafafa',
    marginRight: 6,
  },
  chipActive: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  chipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#3f3f46',
  },
  chipTextActive: {
    color: '#ffffff',
  },
  modeToggleRow: {
    flexDirection: 'row',
    backgroundColor: '#f4f4f5',
    borderRadius: 8,
    padding: 2,
    marginBottom: 8,
  },
  modeToggleBtn: {
    flex: 1,
    paddingVertical: 6,
    alignItems: 'center',
    borderRadius: 6,
  },
  modeToggleBtnActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 1,
    elevation: 1,
  },
  modeToggleText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#71717a',
  },
  modeToggleTextActive: {
    color: '#09090b',
    fontWeight: '700',
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginVertical: 4,
  },
  presetLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#71717a',
    textTransform: 'uppercase',
  },
  rangeInfoBox: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#dbeafe',
    borderRadius: 6,
    padding: 8,
    marginVertical: 6,
  },
  rangeInfoText: {
    fontSize: 11,
    color: '#1e40af',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingRight: 8,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#09090b',
  },
  slideModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  slideModalBackdrop: {
    flex: 1,
  },
  slideModalSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 8,
  },
  slideModalDragBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#e4e4e7',
    alignSelf: 'center',
    marginBottom: 12,
  },
  slideModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalCloseBtn: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: '#f4f4f5',
  },
  dropdownWrap: {
    marginVertical: 4,
  },
  dropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fafafa',
  },
  dropdownBtnOpen: {
    borderColor: '#09090b',
    backgroundColor: '#ffffff',
  },
  dropdownBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#09090b',
    flex: 1,
  },
  dropdownMenu: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 8,
    marginTop: 4,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 4,
  },
  dropdownOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  dropdownOptionRowSelected: {
    backgroundColor: '#f4f4f5',
  },
  dropdownOptionText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#27272a',
  },
  dropdownOptionTextSelected: {
    fontWeight: '800',
    color: '#09090b',
  },
  dropdownOptionSub: {
    fontSize: 10,
    color: '#71717a',
    marginTop: 1,
  },
  // Feed & Profit Styles
  alertCardSmall: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
  },
  alertCardCritical: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  alertCardWarning: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  alertCardTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#09090b',
  },
  alertCardSub: {
    fontSize: 10,
    color: '#52525b',
    marginTop: 1,
  },
  profitBanner: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  profitBannerHeader: {
    fontSize: 10,
    fontWeight: '700',
    color: '#71717a',
    textTransform: 'uppercase',
  },
  profitBannerMain: {
    fontSize: 26,
    fontWeight: '900',
    marginTop: 4,
    letterSpacing: -0.5,
  },
  profitPositive: {
    color: '#16a34a',
  },
  profitNegative: {
    color: '#dc2626',
  },
  profitBannerSub: {
    fontSize: 10,
    color: '#a1a1aa',
    marginTop: 2,
  },
  profitBreakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f4f4f5',
  },
  breakdownCol: {
    flex: 1,
  },
  breakdownVal: {
    fontSize: 12,
    fontWeight: '800',
    color: '#09090b',
  },
  breakdownLabel: {
    fontSize: 9,
    color: '#71717a',
    marginTop: 1,
  },
  kpi4Grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  kpi4Card: {
    width: '48.5%',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 10,
    padding: 10,
  },
  kpi4Val: {
    fontSize: 14,
    fontWeight: '900',
  },
  kpi4Label: {
    fontSize: 9,
    color: '#71717a',
    fontWeight: '700',
    marginTop: 2,
  },
  textDark: {
    color: '#09090b',
  },
  textRed: {
    color: '#dc2626',
  },
  textGreen: {
    color: '#16a34a',
  },
  rateCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  rateCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rateCardTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
  },
  ratePill: {
    backgroundColor: '#f4f4f5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  ratePillText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#52525b',
  },
  rateCurrentSub: {
    fontSize: 11,
    fontWeight: '700',
    color: '#09090b',
    marginTop: 4,
  },
  rateNote: {
    fontSize: 10,
    color: '#71717a',
    marginTop: 2,
  },
  rateForm: {
    marginTop: 10,
  },
  rateInputRow: {
    flexDirection: 'row',
    gap: 6,
  },
  inputMiniLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#52525b',
    marginBottom: 2,
  },
  miniInput: {
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 11,
    color: '#09090b',
    backgroundColor: '#fafafa',
  },
  saveRateBtn: {
    backgroundColor: '#09090b',
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  saveRateBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
  },
  intelCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  intelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
    paddingBottom: 8,
  },
  intelTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
  },
  intelStatusBadge: {
    backgroundColor: '#09090b',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  intelStatusText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#ffffff',
  },
  intelPillars: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  pillarCol: {
    flex: 1,
    alignItems: 'center',
  },
  pillarVal: {
    fontSize: 16,
    fontWeight: '900',
    color: '#09090b',
  },
  pillarLabel: {
    fontSize: 9,
    color: '#71717a',
    marginTop: 1,
  },
  intelBullets: {
    marginTop: 8,
    gap: 6,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  bulletText: {
    fontSize: 11,
    color: '#3f3f46',
    flex: 1,
    lineHeight: 15,
  },
  weeklyCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 10,
    padding: 10,
  },
  weeklyCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  weeklyDate: {
    fontSize: 11,
    fontWeight: '800',
    color: '#09090b',
  },
  weeklyNet: {
    fontSize: 12,
    fontWeight: '900',
  },
  weeklyDetailsRow: {
    marginTop: 4,
    gap: 2,
  },
  weeklyDetailText: {
    fontSize: 10,
    color: '#71717a',
  },
  stockSummaryCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  stockSummaryLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#71717a',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  stockSummaryBags: {
    fontSize: 26,
    fontWeight: '900',
    color: '#09090b',
    marginTop: 2,
    letterSpacing: -0.5,
  },
  stockSummaryKg: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 2,
  },
  stockRunoutBadge: {
    backgroundColor: '#f4f4f5',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    alignItems: 'flex-end',
  },
  stockRunoutBadgeAlert: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fca5a5',
  },
  stockRunoutText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#09090b',
  },
  stockDepletionSub: {
    fontSize: 9,
    color: '#71717a',
    marginTop: 2,
  },
  weightCard: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    padding: 10,
    marginVertical: 10,
  },
  weightLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#09090b',
  },
  weightTargetText: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
  },
  weightInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  weightInput: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 13,
    fontWeight: '700',
    color: '#09090b',
  },
  weightUnitText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  weightBtn: {
    backgroundColor: '#4f46e5',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  weightBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
  },
  expenseHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 12,
  },
  recordExpenseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#09090b',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  recordExpenseBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
  },
  batchExpenseCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  batchExpenseTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  batchExpenseCategoryPill: {
    backgroundColor: '#f4f4f5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  batchExpenseCategoryText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#3f3f46',
  },
  batchExpenseAmount: {
    fontSize: 15,
    fontWeight: '900',
    color: '#09090b',
  },
  batchExpenseDesc: {
    fontSize: 11,
    color: '#52525b',
    marginBottom: 6,
  },
  batchExpenseFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#f4f4f5',
  },
  batchExpenseDate: {
    fontSize: 10,
    color: '#71717a',
  },
  batchExpenseAuthor: {
    fontSize: 10,
    color: '#a1a1aa',
  },
  // Production Tab Styles
  prodKpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  prodKpiCard: {
    flex: 1,
    minWidth: '47%',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 10,
    padding: 12,
  },
  prodKpiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  prodKpiLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#71717a',
  },
  prodKpiValue: {
    fontSize: 17,
    fontWeight: '800',
    color: '#09090b',
    marginTop: 2,
  },
  prodKpiSub: {
    fontSize: 10,
    color: '#a1a1aa',
    marginTop: 2,
  },
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  trendUp: {
    backgroundColor: '#dcfce7',
  },
  trendDown: {
    backgroundColor: '#fee2e2',
  },
  trendText: {
    fontSize: 9,
    fontWeight: '800',
  },
  setPricePill: {
    backgroundColor: '#f4f4f5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  setPricePillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#27272a',
  },
  prodActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 12,
  },
  prodRecordBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#09090b',
    paddingVertical: 10,
    borderRadius: 8,
  },
  prodRecordBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  prodPriceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
  },
  prodBulkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#fde68a',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
  },
  prodBulkBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400e',
  },
  prodPriceBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#09090b',
  },
  prodLedgerHeader: {
    marginBottom: 8,
  },
  prodLedgerCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  prodLedgerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  eggIconWrap: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#fef3c7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  prodLedgerDate: {
    fontSize: 12,
    fontWeight: '700',
    color: '#09090b',
  },
  prodLayRatePill: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  prodLayRatePillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1d4ed8',
  },
  prodLedgerNumbers: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 4,
  },
  prodLedgerEggs: {
    fontSize: 15,
    fontWeight: '900',
    color: '#09090b',
  },
  prodLedgerBreakdown: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 1,
  },
  prodLedgerValuation: {
    fontSize: 14,
    fontWeight: '800',
    color: '#15803d',
  },
  prodLedgerCracked: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 1,
  },
  prodLedgerNotes: {
    fontSize: 11,
    color: '#71717a',
    fontStyle: 'italic',
    marginTop: 4,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#f4f4f5',
  },
  piecesWarningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    padding: 8,
    borderRadius: 6,
    marginTop: 6,
  },
  piecesWarningText: {
    flex: 1,
    fontSize: 11,
    color: '#b91c1c',
    fontWeight: '600',
  },
  prodPreviewBox: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    padding: 10,
    marginTop: 12,
    marginBottom: 4,
  },
  prodPreviewTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  prodPreviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 2,
  },
  prodPreviewLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  prodPreviewVal: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0f172a',
  },
  feedHistorySummaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    padding: 12,
    marginTop: 8,
  },
  historySummaryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  historySummaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  historySummaryLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#71717a',
    textTransform: 'uppercase',
  },
  historySummaryVal: {
    fontSize: 16,
    fontWeight: '900',
    color: '#09090b',
    marginTop: 2,
  },
  historySummarySub: {
    fontSize: 10,
    color: '#a1a1aa',
    marginTop: 2,
  },
  emptyHistoryBox: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderStyle: 'dashed',
    padding: 24,
    alignItems: 'center',
    marginTop: 10,
  },
  emptyHistoryTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
    marginTop: 8,
  },
  emptyHistorySub: {
    fontSize: 12,
    color: '#71717a',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 16,
  },
  feedHistoryItemCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    padding: 12,
  },
  feedHistoryHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  feedHistoryDate: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
  },
  feedHistorySource: {
    fontSize: 10,
    color: '#71717a',
    marginTop: 1,
  },
  feedHistoryStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  feedHistoryStatusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  feedHistoryMetricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  feedHistoryMetricLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#71717a',
    textTransform: 'uppercase',
  },
  feedHistoryMetricVal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
    marginTop: 2,
  },
  feedHistoryMetricSub: {
    fontSize: 10,
    color: '#a1a1aa',
    marginTop: 1,
  },
  feedHistoryAdviceBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    padding: 8,
    borderRadius: 8,
    marginTop: 4,
  },
  feedHistoryAdviceText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
  },
  intelSubText: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 2,
  },
  climateBanner: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
  },
  climateBannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  climateVerdictBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
    borderWidth: 1,
  },
  climateVerdictDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  climateVerdictText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  climatePeriod: {
    fontSize: 10,
    color: '#71717a',
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  climateTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#09090b',
    marginBottom: 4,
  },
  climateDesc: {
    fontSize: 11,
    color: '#52525b',
    lineHeight: 16,
    marginBottom: 12,
  },
  climateStatsGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  climateStatChip: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    padding: 8,
    alignItems: 'center',
  },
  climateStatChipLabel: {
    fontSize: 9,
    color: '#71717a',
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  climateStatChipVal: {
    fontSize: 13,
    fontWeight: '900',
    color: '#09090b',
  },
  climateSpeciesCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 12,
    marginBottom: 14,
  },
  climateSpeciesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  climateSpeciesBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0284c7',
    textTransform: 'uppercase',
  },
  climateSpeciesTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
    marginBottom: 3,
  },
  climateSpeciesImpact: {
    fontSize: 11,
    color: '#475569',
    lineHeight: 15,
    marginBottom: 8,
  },
  climateActionBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    backgroundColor: '#f0f9ff',
    padding: 8,
    borderRadius: 8,
  },
  climateActionText: {
    fontSize: 10,
    color: '#0369a1',
    fontWeight: '700',
    flex: 1,
    lineHeight: 14,
  },
  penThresholdCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f4f4f5',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  penThresholdTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#09090b',
  },
  penThresholdPills: {
    flexDirection: 'row',
    gap: 6,
  },
  penThresholdPill: {
    fontSize: 10,
    fontWeight: '700',
    color: '#52525b',
    backgroundColor: '#ffffff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e4e4e7',
  },
  climateLogRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  climateLogTemp: {
    fontSize: 15,
    fontWeight: '800',
    color: '#09090b',
  },
  climateLogHum: {
    fontSize: 11,
    color: '#71717a',
    fontWeight: '600',
  },
  climateEvalPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  climateEvalPillSafe: {
    backgroundColor: '#f0fdf4',
  },
  climateEvalPillHot: {
    backgroundColor: '#fff1f2',
  },
  climateEvalPillCold: {
    backgroundColor: '#fef3c7',
  },
  climateEvalPillText: {
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  climateEvalTextSafe: {
    color: '#15803d',
  },
  climateEvalTextHot: {
    color: '#e11d48',
  },
  climateEvalTextCold: {
    color: '#b45309',
  },
  climateLogDate: {
    fontSize: 11,
    color: '#71717a',
    fontWeight: '600',
  },
  climateLogAuthor: {
    fontSize: 10,
    color: '#a1a1aa',
  },
  ambientModalBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: '#f0f9ff',
    padding: 8,
    borderRadius: 8,
    marginBottom: 10,
  },
  ambientModalText: {
    fontSize: 11,
    color: '#0369a1',
    lineHeight: 15,
    flex: 1,
  },
});
