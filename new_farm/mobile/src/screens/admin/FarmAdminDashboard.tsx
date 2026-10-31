import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Modal,
  TextInput,
  FlatList,
  Alert,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  Image,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Building2,
  Users,
  Home,
  Layers,
  Settings as SettingsIcon,
  Plus,
  Egg,
  Wheat,
  AlertTriangle,
  MapPin,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  LogOut,
  X,
  ChevronRight,
  ShieldAlert,
  CheckCircle2,
  Skull,
  Camera,
  CheckSquare,
} from 'lucide-react-native';
import {
  NIGERIAN_STATES,
  getFarmSetupStatus,
  getFarmBranches,
  createFarmBranch,
  getEnrolledWorkers,
  enrollWorker,
  suspendWorker,
  unsuspendWorker,
  updateUserProfile,
  changeUserPassword,
  getApiBaseUrl,
  fetchWithTimeout,
  FarmBranch,
  EnrolledWorker,
  FarmSetupStatus,
  AuthProfile,
  BatchItem,
  getBatches,
  getMortalityAnalytics,
  getMortalityRecords,
  MortalityAnalyticsData,
  MortalityItem,
  getMortalityUploadSetting,
  updateMortalityUploadSetting,
  getMortalitySettings,
  updateMortalitySettings,
  testMortalityAlert,
} from '../../api/auth';
import NetInfo from '@react-native-community/netinfo';
import { database } from '../../database';
import FlockModel from '../../database/models/Flock';
import FarmModel from '../../database/models/Farm';
import { SyncStatusBadge } from '../../components/SyncStatusBadge';
import { networkSyncManager } from '../../sync/networkStatus';
import { CreateBatchModal } from './CreateBatchModal';
import { BatchDetailScreen } from './BatchDetailScreen';
import { MortalityScreen } from './MortalityScreen';
import { PeopleScreen } from './PeopleScreen';
import { ExpensesScreen } from './ExpensesScreen';
import { FeedTrackingScreen } from './FeedTrackingScreen';
import { EggProductionScreen } from './EggProductionScreen';
import { TasksScreen } from './TasksScreen';
import { WeatherWidget } from '../../components/WeatherWidget';
import { PenClimateCard } from '../../components/PenClimateCard';

interface FarmAdminDashboardProps {
  profile: AuthProfile;
  onLogout: () => void;
}

export const FarmAdminDashboard: React.FC<FarmAdminDashboardProps> = ({
  profile,
  onLogout,
}) => {
  const contextInsets = React.useContext(SafeAreaInsetsContext);
  const insets = contextInsets || {
    top: Platform.OS === 'android' ? 24 : 44,
    bottom: Platform.OS === 'android' ? 18 : 34,
    left: 0,
    right: 0,
  };
  const safeTopPadding = Platform.OS === 'android' ? Math.max(6, (insets.top || 24) - 10) : insets.top;
  const bottomNavPadding = Math.max(insets.bottom, Platform.OS === 'android' ? 18 : 8);
  const bottomNavHeight = 58 + bottomNavPadding;

  const [activeTab, setActiveTab] = useState<'home' | 'batches' | 'workers' | 'people' | 'settings'>('home');
  const [loading, setLoading] = useState(true);

  const [summary, setSummary] = useState<any>(null);
  const [setupStatus, setSetupStatus] = useState<FarmSetupStatus | null>(null);
  const [branches, setBranches] = useState<FarmBranch[]>([]);
  const [workers, setWorkers] = useState<EnrolledWorker[]>([]);
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [isOffline, setIsOffline] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  // Modals & Bottom Sheets
  const [operationsSheetVisible, setOperationsSheetVisible] = useState(false);
  const [createBranchModalVisible, setCreateBranchModalVisible] = useState(false);
  const [enrollWorkerModalVisible, setEnrollWorkerModalVisible] = useState(false);
  const [createBatchModalOpen, setCreateBatchModalOpen] = useState(false);
  const [selectedBatchForDetail, setSelectedBatchForDetail] = useState<BatchItem | null>(null);
  const [isMortalityScreenOpen, setIsMortalityScreenOpen] = useState(false);
  const [isExpensesScreenOpen, setIsExpensesScreenOpen] = useState(false);
  const [isFeedTrackingScreenOpen, setIsFeedTrackingScreenOpen] = useState(false);
  const [isProductionScreenOpen, setIsProductionScreenOpen] = useState(false);
  const [isTasksScreenOpen, setIsTasksScreenOpen] = useState(false);
  const [statePickerVisible, setStatePickerVisible] = useState(false);
  const [branchPickerVisible, setBranchPickerVisible] = useState(false);

  // Settings Sub-Tabs & Evidence Policy
  const [settingsTab, setSettingsTab] = useState<'config' | 'profile' | 'security'>('config');
  const [allowMortalityUpload, setAllowMortalityUpload] = useState(false);
  const [togglingUploadSetting, setTogglingUploadSetting] = useState(false);
  const [uploadSettingFeedback, setUploadSettingFeedback] = useState<string | null>(null);

  const [mortalityAlertEnabled, setMortalityAlertEnabled] = useState(true);
  const [mortalityThresholdCount, setMortalityThresholdCount] = useState('5');
  const [mortalityThresholdPct, setMortalityThresholdPct] = useState('0.5');
  const [mortalityAlertEmail, setMortalityAlertEmail] = useState('');
  const [effectiveAlertEmail, setEffectiveAlertEmail] = useState('');
  const [savingMortalityRules, setSavingMortalityRules] = useState(false);
  const [sendingTestAlert, setSendingTestAlert] = useState(false);

  const handleToggleMortalityUpload = async () => {
    try {
      setTogglingUploadSetting(true);
      setUploadSettingFeedback(null);
      const nextVal = !allowMortalityUpload;
      const res = await updateMortalityUploadSetting(nextVal, profile.access_token);
      setAllowMortalityUpload(res.allow_mortality_file_upload);
      setUploadSettingFeedback(
        res.allow_mortality_file_upload
          ? 'Gallery upload enabled: Image selection allowed.'
          : 'Forced camera snap enforced farm-wide.'
      );
    } catch (err: any) {
      Alert.alert('Setting Error', err.message || 'Failed to update policy');
    } finally {
      setTogglingUploadSetting(false);
    }
  };

  const handleSaveMortalityRules = async () => {
    try {
      setSavingMortalityRules(true);
      const countVal = parseInt(mortalityThresholdCount, 10);
      const pctVal = parseFloat(mortalityThresholdPct);
      if (isNaN(countVal) || countVal < 1) {
        Alert.alert('Validation Error', 'Threshold count must be at least 1 bird.');
        return;
      }
      if (isNaN(pctVal) || pctVal <= 0 || pctVal > 100) {
        Alert.alert('Validation Error', 'Threshold percentage must be between 0.01% and 100%.');
        return;
      }

      const res = await updateMortalitySettings(
        {
          mortality_alert_enabled: mortalityAlertEnabled,
          mortality_threshold_count: countVal,
          mortality_threshold_pct: pctVal,
          mortality_alert_email: mortalityAlertEmail.trim() || null,
        },
        profile.access_token
      );
      Alert.alert('Saved', res.message || 'Mortality alert rules updated successfully.');
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to update alert rules');
    } finally {
      setSavingMortalityRules(false);
    }
  };

  const handleSendTestAlert = async () => {
    try {
      setSendingTestAlert(true);
      const res = await testMortalityAlert(mortalityAlertEmail.trim() || undefined, profile.access_token);
      Alert.alert('Test Dispatched', res.message || 'Test alert email sent successfully.');
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to send test alert');
    } finally {
      setSendingTestAlert(false);
    }
  };

  // Form states: Create Branch
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchState, setNewBranchState] = useState(NIGERIAN_STATES[0]);
  const [newBranchLocation, setNewBranchLocation] = useState('');
  const [newBranchAddress, setNewBranchAddress] = useState('');
  const [creatingBranch, setCreatingBranch] = useState(false);
  const [branchError, setBranchError] = useState<string | null>(null);

  // Form states: Enroll Worker
  const [workerName, setWorkerName] = useState('');
  const [workerEmail, setWorkerEmail] = useState('');
  const [workerPhone, setWorkerPhone] = useState('');
  const [selectedBranch, setSelectedBranch] = useState<FarmBranch | null>(null);
  const [workerPassword, setWorkerPassword] = useState('');
  const [showWorkerPassword, setShowWorkerPassword] = useState(false);
  const [enrollingWorker, setEnrollingWorker] = useState(false);
  const [workerError, setWorkerError] = useState<string | null>(null);

  // Suspension Modal State
  const [suspendModalVisible, setSuspendModalVisible] = useState(false);
  const [selectedWorkerForSuspend, setSelectedWorkerForSuspend] = useState<EnrolledWorker | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [suspendDurationType, setSuspendDurationType] = useState<'days' | 'weeks' | 'months' | 'indefinite'>('days');
  const [suspendDurationValue, setSuspendDurationValue] = useState<number>(3);
  const [suspending, setSuspending] = useState(false);
  const [suspendError, setSuspendError] = useState<string | null>(null);

  // Settings: Profile Edit State
  const [profileFullName, setProfileFullName] = useState(profile.full_name || '');
  const [profilePhone, setProfilePhone] = useState(profile.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);

  // Settings: Change Password State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<string | null>(null);

  useEffect(() => {
    loadData();

    // Auto-detect network reconnection
    const unsubscribe = NetInfo.addEventListener((state) => {
      const isOnline = Boolean(state.isConnected && (state.isInternetReachable ?? true));
      if (isOnline) {
        setIsOffline(false);
        loadData();
      } else {
        setIsOffline(true);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const loadData = async () => {
    setLoading(true);

    // Step 0: Instant Cache Pre-Hydration (0ms UI render, prevents missing dropdowns)
    try {
      const [cachedB, cachedBatches, cachedSum, cachedStatus, cachedWorkers] = await Promise.all([
        AsyncStorage.getItem('@cached_branches'),
        AsyncStorage.getItem('@cached_batches'),
        AsyncStorage.getItem('@cached_operations_summary'),
        AsyncStorage.getItem('@cached_farm_setup_status'),
        AsyncStorage.getItem('@cached_workers'),
      ]);

      if (cachedB) {
        try {
          const parsedB = JSON.parse(cachedB);
          if (Array.isArray(parsedB) && parsedB.length > 0) {
            setBranches(parsedB);
            if (!selectedBranch) setSelectedBranch(parsedB[0]);
          }
        } catch {}
      }

      if (cachedBatches) {
        try {
          const parsedBatches = JSON.parse(cachedBatches);
          if (Array.isArray(parsedBatches) && parsedBatches.length > 0) {
            setBatches(parsedBatches);
          }
        } catch {}
      }

      if (cachedSum) {
        try { setSummary(JSON.parse(cachedSum)); } catch {}
      }
      if (cachedStatus) {
        try { setSetupStatus(JSON.parse(cachedStatus)); } catch {}
      }
      if (cachedWorkers) {
        try { setWorkers(JSON.parse(cachedWorkers)); } catch {}
      }
    } catch (e) {
      console.log('[FarmAdmin] Cache pre-hydration note:', e);
    }

    // Step 1: Resilient server sync (each call handled independently)
    let anySuccess = false;

    // Branches
    try {
      const branchesRes = await getFarmBranches(profile.access_token);
      if (Array.isArray(branchesRes) && branchesRes.length > 0) {
        setBranches(branchesRes);
        if (!selectedBranch) setSelectedBranch(branchesRes[0]);
        await AsyncStorage.setItem('@cached_branches', JSON.stringify(branchesRes));
        anySuccess = true;
      }
    } catch (be) {
      console.log('[FarmAdmin] Offline branches sync:', be);
      try {
        const cachedFarms = await database.get<FarmModel>('farms').query().fetch();
        if (cachedFarms.length > 0) {
          const mappedBranches: FarmBranch[] = cachedFarms.map((fm) => ({
            id: fm.id,
            organization_id: fm.organizationId || profile.organization_id || '',
            name: fm.name,
            location: fm.location || '',
            address: fm.location || '',
            is_active: fm.isActive ?? true,
            active_flocks_count: 0,
            workers_count: 0,
            created_at: fm.createdAt ? fm.createdAt.toISOString() : new Date().toISOString(),
          }));
          setBranches(mappedBranches);
          if (!selectedBranch) setSelectedBranch(mappedBranches[0]);
        }
      } catch (fErr) {
        console.log('[FarmAdmin] WatermelonDB farms fallback note:', fErr);
      }
    }

    // Batches
    try {
      const batchesRes = await getBatches(profile.access_token);
      if (Array.isArray(batchesRes) && batchesRes.length > 0) {
        setBatches(batchesRes);
        anySuccess = true;
      }
    } catch (be) {
      console.log('[FarmAdmin] Offline batches sync:', be);
      // Fallback to WatermelonDB if offline
      try {
        const cachedFlocks = await database.get<FlockModel>('flocks').query().fetch();
        if (cachedFlocks.length > 0) {
          setBatches(
            cachedFlocks.map((f) => ({
              id: f.id,
              batch_name: f.batchName,
              flock_type: f.flockType,
              breed: f.breed,
              start_date: f.startDate,
              initial_count: f.initialCount,
              current_count: f.currentCount,
              status: f.status,
              organization_id: f.organizationId,
              farm_id: f.farmId,
              species: f.flockType,
              species_type: '',
              current_age_weeks: 0,
              current_age_days: 0,
            } as BatchItem))
          );
        }
      } catch (wErr) {
        console.log('[FarmAdmin] WatermelonDB local fallback note:', wErr);
      }
    }

    // Summary
    try {
      const sumRes = await fetchWithTimeout(`${getApiBaseUrl()}/api/v1/operations/summary/today`, {
        headers: { Authorization: `Bearer ${profile.access_token}` },
      });
      if (sumRes.ok) {
        const sumData = await sumRes.json();
        setSummary(sumData);
        await AsyncStorage.setItem('@cached_operations_summary', JSON.stringify(sumData));
        anySuccess = true;
      }
    } catch (se) {
      console.log('[FarmAdmin] Summary fetch offline:', se);
    }

    // Workers
    try {
      const workersRes = await getEnrolledWorkers(profile.access_token);
      if (Array.isArray(workersRes)) {
        setWorkers(workersRes);
        anySuccess = true;
      }
    } catch (we) {
      console.log('[FarmAdmin] Workers fetch offline:', we);
    }

    // Setup Status
    try {
      const statusRes = await getFarmSetupStatus(profile.access_token);
      setSetupStatus(statusRes);
      anySuccess = true;
    } catch (ste) {
      console.log('[FarmAdmin] Setup status offline:', ste);
    }

    // Mortality Setting
    try {
      const mSettings = await getMortalitySettings(profile.access_token);
      setAllowMortalityUpload(mSettings.allow_mortality_file_upload);
      setMortalityAlertEnabled(mSettings.mortality_alert_enabled);
      setMortalityThresholdCount(String(mSettings.mortality_threshold_count ?? 5));
      setMortalityThresholdPct(String(mSettings.mortality_threshold_pct ?? 0.5));
      setMortalityAlertEmail(mSettings.mortality_alert_email || '');
      setEffectiveAlertEmail(mSettings.effective_alert_email || '');
      anySuccess = true;
    } catch (me) {
      console.log('[FarmAdmin] Mortality setting offline:', me);
    }

    // Check online status based on result
    if (anySuccess) {
      setIsOffline(false);
    } else {
      setIsOffline(true);
    }

    // Ensure fallback branch if completely empty
    setBranches((prev) => {
      if (prev.length === 0) {
        return [{ id: 'main-branch', name: 'Main Farm Branch', code: 'MAIN', address: 'HQ' } as any];
      }
      return prev;
    });

    setLoading(false);
  };

  const handleCreateBranch = async () => {
    if (!newBranchName.trim()) {
      setBranchError('Please provide a branch name.');
      return;
    }
    setBranchError(null);
    setCreatingBranch(true);

    try {
      const created = await createFarmBranch(
        {
          name: newBranchName.trim(),
          state: newBranchState,
          location: newBranchLocation.trim() || undefined,
          address: newBranchAddress.trim() || undefined,
        },
        profile.access_token
      );
      setBranches((prev) => [...prev, created]);
      if (setupStatus) {
        setSetupStatus({
          ...setupStatus,
          current_branches_count: setupStatus.current_branches_count + 1,
          pending_branches_count: Math.max(0, setupStatus.pending_branches_count - 1),
          is_setup_complete: setupStatus.current_branches_count + 1 >= setupStatus.expected_branches,
        });
      }
      setNewBranchName('');
      setNewBranchLocation('');
      setNewBranchAddress('');
      setCreateBranchModalVisible(false);
      Alert.alert('Success', `Branch "${created.name}" created successfully.`);
    } catch (err: any) {
      // Offline fallback: write to WatermelonDB farms table
      try {
        let localFarm: FarmModel | null = null;
        await database.write(async () => {
          localFarm = await database.get<FarmModel>('farms').create((rec) => {
            rec.organizationId = profile.organization_id || '';
            rec.name = newBranchName.trim();
            rec.location = (newBranchAddress.trim() || newBranchLocation.trim()) || undefined;
            rec.timezone = 'Africa/Lagos';
            rec.isActive = true;
          });
        });
        if (localFarm) {
          const offlineBranch: FarmBranch = {
            id: (localFarm as any).id,
            organization_id: profile.organization_id || '',
            name: (localFarm as any).name,
            location: newBranchLocation.trim(),
            address: newBranchAddress.trim(),
            is_active: true,
            active_flocks_count: 0,
            workers_count: 0,
            created_at: new Date().toISOString(),
          };
          setBranches((prev) => [...prev, offlineBranch]);
          setSelectedBranch(offlineBranch);
          networkSyncManager.triggerSync();
          setCreateBranchModalVisible(false);
          setNewBranchName('');
          setNewBranchLocation('');
          setNewBranchAddress('');
          Alert.alert('Saved Offline', 'Branch created locally. It will sync to cloud when connected.');
          return;
        }
      } catch (localErr) {
        console.error('Local branch creation failed:', localErr);
      }
      setBranchError(err.message || 'Failed to create branch');
    } finally {
      setCreatingBranch(false);
    }
  };

  const handleEnrollWorker = async () => {
    if (!workerName.trim() || !workerEmail.trim() || !workerPassword.trim() || !selectedBranch) {
      setWorkerError('Please complete all required fields.');
      return;
    }

    if (workerPassword.length < 6) {
      setWorkerError('Password must be at least 6 characters.');
      return;
    }

    setWorkerError(null);
    setEnrollingWorker(true);

    try {
      const createdWorker = await enrollWorker(
        {
          full_name: workerName.trim(),
          email: workerEmail.trim().toLowerCase(),
          phone: workerPhone.trim() || undefined,
          branch_id: selectedBranch.id,
          password: workerPassword,
        },
        profile.access_token
      );
      setWorkers((prev) => [createdWorker, ...prev]);
      setWorkerName('');
      setWorkerEmail('');
      setWorkerPhone('');
      setWorkerPassword('');
      setEnrollWorkerModalVisible(false);
      Alert.alert(
        'Worker Enrolled',
        `A welcome email with login credentials has been sent to ${workerEmail}.`
      );
    } catch (err: any) {
      setWorkerError(err.message || 'Failed to enroll worker');
    } finally {
      setEnrollingWorker(false);
    }
  };

  const handleOpenSuspendModal = (worker: EnrolledWorker) => {
    setSelectedWorkerForSuspend(worker);
    setSuspendReason('');
    setSuspendDurationType('days');
    setSuspendDurationValue(3);
    setSuspendError(null);
    setSuspendModalVisible(true);
  };

  const handleConfirmSuspend = async () => {
    if (!selectedWorkerForSuspend) return;
    if (!suspendReason.trim()) {
      setSuspendError('Please provide a reason or note explaining the suspension.');
      return;
    }

    setSuspending(true);
    setSuspendError(null);

    try {
      const updated = await suspendWorker(
        selectedWorkerForSuspend.id,
        {
          reason: suspendReason.trim(),
          duration_type: suspendDurationType,
          duration_value: suspendDurationType === 'indefinite' ? undefined : Number(suspendDurationValue),
        },
        profile.access_token
      );
      setWorkers((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
      setSuspendModalVisible(false);
      setSelectedWorkerForSuspend(null);
      Alert.alert(
        'Worker Suspended',
        `A suspension notice email has been dispatched to ${updated.email}.`
      );
    } catch (err: any) {
      setSuspendError(err.message || 'Failed to suspend worker');
    } finally {
      setSuspending(false);
    }
  };

  const handleUnsuspend = async (worker: EnrolledWorker) => {
    Alert.alert(
      'Lift Suspension',
      `Are you sure you want to lift the suspension for ${worker.full_name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Lift Suspension',
          style: 'default',
          onPress: async () => {
            try {
              const updated = await unsuspendWorker(worker.id, profile.access_token);
              setWorkers((prev) => prev.map((w) => (w.id === updated.id ? updated : w)));
              Alert.alert('Suspension Lifted', `${worker.full_name}'s account is active again.`);
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to lift suspension');
            }
          },
        },
      ]
    );
  };

  const handleSaveProfile = async () => {
    if (!profileFullName.trim()) {
      Alert.alert('Validation Error', 'Administrator name cannot be empty.');
      return;
    }
    setSavingProfile(true);
    setProfileFeedback(null);
    try {
      await updateUserProfile(
        {
          full_name: profileFullName.trim(),
          phone: profilePhone.trim() || undefined,
        },
        profile.access_token
      );
      setProfileFeedback('Profile details saved successfully.');
      setTimeout(() => setProfileFeedback(null), 3000);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert('Validation Error', 'Please complete all password fields.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Validation Error', 'New password and confirmation do not match.');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Validation Error', 'New password must be at least 6 characters.');
      return;
    }

    setChangingPassword(true);
    setPasswordFeedback(null);
    try {
      await changeUserPassword(
        {
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        },
        profile.access_token
      );
      setPasswordFeedback('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordFeedback(null), 3000);
    } catch (err: any) {
      Alert.alert('Password Error', err.message || 'Failed to change password');
    } finally {
      setChangingPassword(false);
    }
  }

  if (isMortalityScreenOpen) {
    return (
      <View style={[styles.container, { paddingTop: safeTopPadding }]}>
        <MortalityScreen
          token={profile.access_token}
          organizationId={profile.organization_id}
          onClose={() => {
            setIsMortalityScreenOpen(false);
            loadData();
          }}
        />
      </View>
    );
  }

  if (isProductionScreenOpen) {
    return (
      <View style={[styles.container, { paddingTop: safeTopPadding }]}>
        <EggProductionScreen
          token={profile.access_token}
          organizationId={profile.organization_id}
          onClose={() => {
            setIsProductionScreenOpen(false);
            loadData();
          }}
        />
      </View>
    );
  }

  if (isFeedTrackingScreenOpen) {
    return (
      <View style={[styles.container, { paddingTop: safeTopPadding }]}>
        <FeedTrackingScreen
          token={profile.access_token}
          organizationId={profile.organization_id}
          onClose={() => {
            setIsFeedTrackingScreenOpen(false);
            loadData();
          }}
        />
      </View>
    );
  }

  if (isTasksScreenOpen) {
    return (
      <View style={[styles.container, { paddingTop: safeTopPadding }]}>
        <TasksScreen
          token={profile.access_token}
          branches={branches}
          workers={workers}
          onClose={() => {
            setIsTasksScreenOpen(false);
            loadData();
          }}
        />
      </View>
    );
  }

  if (isExpensesScreenOpen) {
    return (
      <View style={[styles.container, { paddingTop: safeTopPadding }]}>
        <ExpensesScreen
          token={profile.access_token}
          organizationId={profile.organization_id}
          onClose={() => {
            setIsExpensesScreenOpen(false);
            loadData();
          }}
        />
      </View>
    );
  }

  if (selectedBatchForDetail) {
    return (
      <View style={[styles.container, { paddingTop: safeTopPadding }]}>
        <BatchDetailScreen
          onClose={() => {
            setSelectedBatchForDetail(null);
            loadData();
          }}
          batch={selectedBatchForDetail}
          token={profile.access_token}
          onBatchUpdated={loadData}
        />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: safeTopPadding }]}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.iconBox}>
            <Building2 size={20} color="#ffffff" />
          </View>
          <View>
            <Text style={styles.headerSub}>Farm Admin</Text>
            <Text style={styles.headerTitle}>{profile.full_name || 'Owner Portal'}</Text>
          </View>
        </View>
        <TouchableOpacity onPress={onLogout} style={styles.logoutBtn} activeOpacity={0.7}>
          <LogOut size={14} color="#09090b" />
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>

      {/* Sync Status Badge */}
      <View style={{ paddingHorizontal: 16, paddingTop: 4 }}>
        <SyncStatusBadge />
      </View>

      {/* Main Content Area */}
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomNavHeight + 24 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      >
        {/* Offline Mode Banner (Bug 1.3 fix) */}
        {isOffline && (
          <View style={styles.offlineBanner}>
            <AlertTriangle size={14} color="#92400e" />
            <Text style={styles.offlineBannerText}>
              Offline — showing last synced data. Pull to refresh when connected.
            </Text>
          </View>
        )}

        {/* Multi-Branch Setup Banner */}
        {setupStatus && !setupStatus.is_setup_complete && (
          <View style={styles.setupBanner}>
            <View style={styles.setupBannerHeader}>
              <ShieldAlert size={20} color="#ffffff" />
              <Text style={styles.setupBannerTitle}>
                Branch Setup ({setupStatus.current_branches_count}/{setupStatus.expected_branches})
              </Text>
            </View>
            <Text style={styles.setupBannerText}>
              You planned for {setupStatus.expected_branches} branches. Please add your remaining{' '}
              {setupStatus.pending_branches_count} branch(es) to assign frontline staff.
            </Text>
            <TouchableOpacity
              style={styles.setupBannerBtn}
              onPress={() => setCreateBranchModalVisible(true)}
              activeOpacity={0.8}
            >
              <Plus size={16} color="#09090b" />
              <Text style={styles.setupBannerBtnText}>Create Next Branch</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* TAB 1: HOME OVERVIEW */}
        {activeTab === 'home' && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>Today's Operational Metrics</Text>

            {/* KPI Grid */}
            <View style={styles.kpiGrid}>
              <View style={styles.kpiCard}>
                <View style={styles.kpiCardHeader}>
                  <Text style={styles.kpiLabel}>Active Birds</Text>
                  <Users size={16} color="#71717a" />
                </View>
                <Text style={styles.kpiValue}>
                  {summary ? summary.total_active_birds?.toLocaleString() : '---'}
                </Text>
                <Text style={styles.kpiSub}>Laying layers</Text>
              </View>

              <View style={styles.kpiCard}>
                <View style={styles.kpiCardHeader}>
                  <Text style={styles.kpiLabel}>Egg Collection</Text>
                  <Egg size={16} color="#71717a" />
                </View>
                <Text style={styles.kpiValue}>
                  {summary ? summary.total_crates_today : '---'}{' '}
                  <Text style={styles.kpiUnit}>crates</Text>
                </Text>
                <Text style={styles.kpiSub}>Today's yield</Text>
              </View>

              <TouchableOpacity
                style={styles.kpiCard}
                onPress={() => setIsFeedTrackingScreenOpen(true)}
                activeOpacity={0.7}
              >
                <View style={styles.kpiCardHeader}>
                  <Text style={styles.kpiLabel}>Feed Dispensed</Text>
                  <Wheat size={16} color="#d97706" />
                </View>
                <Text style={styles.kpiValue}>
                  {summary ? summary.total_feed_bags_today : '---'}{' '}
                  <Text style={styles.kpiUnit}>bags</Text>
                </Text>
                <Text style={styles.kpiSub}>Tap for feed tracking →</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.kpiCard}
                onPress={() => setIsMortalityScreenOpen(true)}
                activeOpacity={0.7}
              >
                <View style={styles.kpiCardHeader}>
                  <Text style={styles.kpiLabel}>Mortality</Text>
                  <AlertTriangle size={16} color="#ef4444" />
                </View>
                <Text style={[styles.kpiValue, { color: '#dc2626' }]}>
                  {summary ? summary.total_mortality_today : '---'}
                </Text>
                <Text style={styles.kpiSub}>Tap for mortality telemetry →</Text>
              </TouchableOpacity>
            </View>

            {/* Tasks & Routines Engine Banner */}
            <TouchableOpacity
              style={styles.taskBannerCard}
              onPress={() => setIsTasksScreenOpen(true)}
              activeOpacity={0.8}
            >
              <View style={styles.taskBannerLeft}>
                <View style={styles.taskBannerIconBox}>
                  <CheckSquare size={20} color="#ffffff" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.taskBannerTitle}>Field Tasks &amp; Routines Engine</Text>
                  <Text style={styles.taskBannerSub}>
                    Assign tasks, pen flushing, biosecurity &amp; recurring routines
                  </Text>
                </View>
              </View>
              <ChevronRight size={18} color="#71717a" />
            </TouchableOpacity>

            {/* Weather & Environmental Housing Microclimate */}
            <WeatherWidget
              branchLocation={selectedBranch?.location || branches[0]?.location || branches[0]?.state}
              branchName={selectedBranch?.name || branches[0]?.name}
            />
            <PenClimateCard
              branchId={selectedBranch?.id || branches[0]?.id}
              branchName={selectedBranch?.name || branches[0]?.name}
              userToken={profile.access_token}
              canManageThresholds={true}
            />

            {/* Branches Card */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Farm Branches ({branches.length})</Text>
              <TouchableOpacity onPress={() => setCreateBranchModalVisible(true)}>
                <Text style={styles.sectionActionText}>+ Add Branch</Text>
              </TouchableOpacity>
            </View>

            {branches.map((b, idx) => (
              <View key={b.id} style={styles.branchCard}>
                <View style={styles.branchCardTop}>
                  <View style={styles.branchIdxBox}>
                    <Text style={styles.branchIdxText}>{idx + 1}</Text>
                  </View>
                  <View style={styles.branchMainInfo}>
                    <Text style={styles.branchTitle}>{b.name}</Text>
                    <Text style={styles.branchSubtitle}>
                      {b.location ? `${b.location}, ` : ''}{b.state} State
                    </Text>
                  </View>
                  <View style={styles.activePill}>
                    <Text style={styles.activePillText}>{b.is_active ? 'Active' : 'Inactive'}</Text>
                  </View>
                </View>
                <View style={styles.branchDivider} />
                <View style={styles.branchStatsRow}>
                  <Text style={styles.branchStatItem}>
                    <Text style={styles.boldText}>{b.workers_count}</Text> Workers Assigned
                  </Text>
                  <Text style={styles.branchStatItem}>
                    <Text style={styles.boldText}>{b.active_flocks_count}</Text> Active Flocks
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* TAB: BATCHES & FLOCK CARE */}
        {activeTab === 'batches' && (
          <View style={styles.tabContent}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Batches &amp; Flocks ({batches.length})</Text>
              <TouchableOpacity onPress={() => setCreateBatchModalOpen(true)}>
                <Text style={styles.sectionActionText}>+ New Batch</Text>
              </TouchableOpacity>
            </View>

            {batches.length === 0 ? (
              <View style={styles.emptyCard}>
                <Layers size={32} color="#a1a1aa" />
                <Text style={styles.emptyTitle}>No Batches Created</Text>
                <Text style={styles.emptySub}>
                  Create your first poultry flock or livestock batch. Automatic care schedules and vaccination timetables will be linked immediately.
                </Text>
                <TouchableOpacity
                  style={styles.emptyBtn}
                  onPress={() => setCreateBatchModalOpen(true)}
                >
                  <Text style={styles.emptyBtnText}>Create First Batch</Text>
                </TouchableOpacity>
              </View>
            ) : (
              batches.map((b) => (
                <TouchableOpacity
                  key={b.id}
                  style={styles.batchCard}
                  onPress={() => setSelectedBatchForDetail(b)}
                  activeOpacity={0.7}
                >
                  <View style={styles.batchCardHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.batchCardTitle}>{b.batch_name}</Text>
                      <Text style={styles.batchCardSub}>{b.farm_name || 'Main Branch'} â€¢ Placed {b.start_date}</Text>
                    </View>
                    <View style={styles.activePill}>
                      <Text style={styles.activePillText}>{b.status}</Text>
                    </View>
                  </View>

                  <View style={styles.batchTagsRow}>
                    <View style={styles.batchTag}>
                      <Text style={styles.batchTagText}>{b.species} â€¢ {b.species_type}</Text>
                    </View>
                    {b.breed ? (
                      <View style={styles.batchTag}>
                        <Text style={styles.batchTagText}>{b.breed}</Text>
                      </View>
                    ) : null}
                    <View style={[styles.batchTag, { backgroundColor: '#09090b' }]}>
                      <Text style={[styles.batchTagText, { color: '#ffffff' }]}>
                        Age: Wk {b.current_age_weeks} ({b.current_age_days}d)
                      </Text>
                    </View>
                  </View>

                  <View style={styles.batchDivider} />
                  <View style={styles.batchStatsRow}>
                    <View>
                      <Text style={styles.batchStatLabel}>Live Count</Text>
                      <Text style={styles.batchStatVal}>
                        {b.current_count} <Text style={{ fontSize: 11, fontWeight: 'normal', color: '#a1a1aa' }}>/ {b.initial_count}</Text>
                      </Text>
                    </View>
                    <View>
                      <Text style={styles.batchStatLabel}>Hatchery Source</Text>
                      <Text style={styles.batchStatVal}>{b.source || 'Hatchery'}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', justifyContent: 'center' }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#09090b' }}>View Schedule â€º</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>
        )}

        {/* TAB 2: PEOPLE & DIRECTORY */}
        {(activeTab === 'people' || activeTab === 'workers') && (
          <PeopleScreen
            token={profile.access_token}
            onWorkerSuspend={handleOpenSuspendModal}
            onWorkerUnsuspend={handleUnsuspend}
          />
        )}

        {/* TAB 3: SETTINGS */}
        {activeTab === 'settings' && (
          <View style={styles.tabContent}>
            <View style={styles.settingsHeader}>
              <Text style={styles.sectionTitle}>Farm Settings & Organization</Text>
              <Text style={styles.sectionSubtitle}>
                Manage your evidence verification policies, profile data, and security credentials.
              </Text>
            </View>

            {/* Horizontal Segmented Tabs: Policy & Config, Profile, Security */}
            <View style={styles.settingsTabBar}>
              <TouchableOpacity
                style={[styles.settingsTabItem, settingsTab === 'config' && styles.settingsTabItemActive]}
                onPress={() => setSettingsTab('config')}
                activeOpacity={0.7}
              >
                <Text style={[styles.settingsTabText, settingsTab === 'config' && styles.settingsTabTextActive]}>
                  Policy & Config
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.settingsTabItem, settingsTab === 'profile' && styles.settingsTabItemActive]}
                onPress={() => setSettingsTab('profile')}
                activeOpacity={0.7}
              >
                <Text style={[styles.settingsTabText, settingsTab === 'profile' && styles.settingsTabTextActive]}>
                  Profile
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.settingsTabItem, settingsTab === 'security' && styles.settingsTabItemActive]}
                onPress={() => setSettingsTab('security')}
                activeOpacity={0.7}
              >
                <Text style={[styles.settingsTabText, settingsTab === 'security' && styles.settingsTabTextActive]}>
                  Security
                </Text>
              </TouchableOpacity>
            </View>

            {/* TAB CONTENT 1: POLICY & CONFIG */}
            {settingsTab === 'config' && (
              <View style={styles.settingsTabBody}>
                {/* Mortality Evidence Policy Card */}
                <Text style={styles.sectionTitleSub}>Mortality Evidence & Audit Policy</Text>
                <View style={styles.settingsCard}>
                  <View style={styles.evidencePolicyHeader}>
                    <View style={styles.evidencePolicyIconBox}>
                      <Camera size={20} color="#09090b" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.evidencePolicyTitle}>Mortality Photo Evidence</Text>
                      <Text style={styles.evidencePolicySub}>
                        Tamper-prevention policy for reported animal deaths
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.policyBadge,
                        allowMortalityUpload ? styles.policyBadgeAmber : styles.policyBadgeGreen,
                      ]}
                    >
                      <Text
                        style={[
                          styles.policyBadgeText,
                          allowMortalityUpload ? styles.policyBadgeTextAmber : styles.policyBadgeTextGreen,
                        ]}
                      >
                        {allowMortalityUpload ? 'Gallery Allowed' : 'Forced Live Camera'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.settingDivider} />

                  <View style={styles.toggleRow}>
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={styles.toggleTitle}>Allow Direct Gallery / File Upload</Text>
                      <Text style={styles.toggleDesc}>
                        {allowMortalityUpload
                          ? 'Workers can upload photos from device gallery or snap live photos.'
                          : 'Strict anti-tampering mode: Frontline workers MUST snap live photos directly with camera. Device gallery upload is prohibited.'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.toggleSwitch,
                        allowMortalityUpload ? styles.toggleSwitchActive : styles.toggleSwitchInactive,
                      ]}
                      onPress={handleToggleMortalityUpload}
                      disabled={togglingUploadSetting}
                      activeOpacity={0.8}
                    >
                      {togglingUploadSetting ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <View
                          style={[
                            styles.toggleThumb,
                            allowMortalityUpload ? styles.toggleThumbActive : styles.toggleThumbInactive,
                          ]}
                        />
                      )}
                    </TouchableOpacity>
                  </View>

                  {uploadSettingFeedback && (
                    <View style={styles.feedbackBanner}>
                      <CheckCircle2 size={15} color="#09090b" />
                      <Text style={styles.feedbackText}>{uploadSettingFeedback}</Text>
                    </View>
                  )}

                  <View style={styles.evidenceNoticeBox}>
                    <ShieldAlert size={16} color="#71717a" style={{ marginTop: 2 }} />
                    <Text style={styles.evidenceNoticeText}>
                      <Text style={{ fontWeight: '800', color: '#09090b' }}>SHA-256 Anti-Fraud Protection: </Text>
                      Re-uploading the same dead animal photo across multiple mortality logs is permanently rejected farm-wide.
                    </Text>
                  </View>
                </View>

                {/* Automated Mortality Spike Alert Engine Card */}
                <Text style={styles.sectionTitleSub}>Mortality Alert Engine</Text>
                <View style={styles.settingsCard}>
                  <View style={styles.toggleRow}>
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={styles.toggleTitle}>Automated Spike Alerts</Text>
                      <Text style={styles.toggleDesc}>
                        Sends immediate HTML email alerts when logged casualties cross configured limits.
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.toggleSwitch,
                        mortalityAlertEnabled ? styles.toggleSwitchActive : styles.toggleSwitchInactive,
                      ]}
                      onPress={() => setMortalityAlertEnabled(!mortalityAlertEnabled)}
                      activeOpacity={0.8}
                    >
                      <View
                        style={[
                          styles.toggleThumb,
                          mortalityAlertEnabled ? styles.toggleThumbActive : styles.toggleThumbInactive,
                        ]}
                      />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.settingDivider} />

                  <View style={{ marginTop: 8 }}>
                    <Text style={styles.inputFieldLabel}>Daily Loss Count Limit (Birds)</Text>
                    <TextInput
                      value={mortalityThresholdCount}
                      onChangeText={setMortalityThresholdCount}
                      keyboardType="numeric"
                      placeholder="e.g. 5"
                      style={styles.settingTextInput}
                    />
                    <Text style={styles.inputFieldHelp}>Alert if casualty count &ge; this limit in a single batch.</Text>
                  </View>

                  <View style={{ marginTop: 12 }}>
                    <Text style={styles.inputFieldLabel}>Flock Loss Limit (% of Batch)</Text>
                    <TextInput
                      value={mortalityThresholdPct}
                      onChangeText={setMortalityThresholdPct}
                      keyboardType="numeric"
                      placeholder="e.g. 0.5"
                      style={styles.settingTextInput}
                    />
                    <Text style={styles.inputFieldHelp}>Alert if daily casualties &ge; this percentage of live flock.</Text>
                  </View>

                  <View style={{ marginTop: 12 }}>
                    <Text style={styles.inputFieldLabel}>Alert Recipient Email (Optional)</Text>
                    <TextInput
                      value={mortalityAlertEmail}
                      onChangeText={setMortalityAlertEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      placeholder="Leave blank to use farm account email"
                      style={styles.settingTextInput}
                    />
                    <Text style={styles.inputFieldHelp}>
                      Active recipient: {mortalityAlertEmail.trim() || effectiveAlertEmail || profile.email}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                    <TouchableOpacity
                      onPress={handleSendTestAlert}
                      disabled={sendingTestAlert}
                      style={styles.testAlertBtn}
                    >
                      {sendingTestAlert ? (
                        <ActivityIndicator size="small" color="#09090b" />
                      ) : (
                        <>
                          <Mail size={14} color="#09090b" />
                          <Text style={styles.testAlertBtnText}>Test Alert</Text>
                        </>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={handleSaveMortalityRules}
                      disabled={savingMortalityRules}
                      style={styles.saveRulesBtn}
                    >
                      {savingMortalityRules ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <Text style={styles.saveRulesBtnText}>Save Rules</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Organization Overview (Read-Only) */}
                <Text style={styles.sectionTitleSub}>Organization Overview</Text>
                <View style={styles.settingsCard}>
                  <View style={styles.settingRow}>
                    <Text style={styles.settingLabel}>Farm Name</Text>
                    <View style={styles.fixedFieldBadge}>
                      <Text style={styles.settingValue}>{profile.farm_name || 'Balogun Farms'}</Text>
                      <Lock size={12} color="#71717a" />
                    </View>
                  </View>
                  <View style={styles.settingDivider} />
                  <View style={styles.settingRow}>
                    <Text style={styles.settingLabel}>Login Email</Text>
                    <View style={styles.fixedFieldBadge}>
                      <Text style={styles.settingValue}>{profile.email}</Text>
                      <Lock size={12} color="#71717a" />
                    </View>
                  </View>
                  <View style={styles.settingDivider} />
                  <View style={styles.settingRow}>
                    <Text style={styles.settingLabel}>Branches Capacity</Text>
                    <Text style={styles.settingValue}>
                      {setupStatus?.expected_branches || 1} Planned ({branches.length} Active)
                    </Text>
                  </View>
                </View>
              </View>
            )}

            {/* TAB CONTENT 2: PROFILE */}
            {settingsTab === 'profile' && (
              <View style={styles.settingsTabBody}>
                <Text style={styles.sectionTitleSub}>Admin Profile Details</Text>
                <View style={styles.settingsCard}>
                  {profileFeedback && (
                    <View style={styles.feedbackBanner}>
                      <CheckCircle2 size={15} color="#09090b" />
                      <Text style={styles.feedbackText}>{profileFeedback}</Text>
                    </View>
                  )}
                  <Text style={styles.inputLabel}>Administrator Name</Text>
                  <TextInput
                    style={styles.input}
                    value={profileFullName}
                    onChangeText={setProfileFullName}
                    placeholder="Full Name"
                    placeholderTextColor="#a1a1aa"
                  />

                  <Text style={styles.inputLabel}>Contact Phone</Text>
                  <TextInput
                    style={styles.input}
                    value={profilePhone}
                    onChangeText={setProfilePhone}
                    placeholder="08012345678"
                    placeholderTextColor="#a1a1aa"
                    keyboardType="phone-pad"
                  />

                  <TouchableOpacity
                    style={[styles.primaryBtn, savingProfile && styles.primaryBtnDisabled]}
                    onPress={handleSaveProfile}
                    disabled={savingProfile}
                  >
                    {savingProfile ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.primaryBtnText}>Save Profile Changes</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* TAB CONTENT 3: SECURITY */}
            {settingsTab === 'security' && (
              <View style={styles.settingsTabBody}>
                <Text style={styles.sectionTitleSub}>Account Security</Text>
                <View style={styles.settingsCard}>
                  {passwordFeedback && (
                    <View style={styles.feedbackBanner}>
                      <CheckCircle2 size={15} color="#09090b" />
                      <Text style={styles.feedbackText}>{passwordFeedback}</Text>
                    </View>
                  )}

                  <Text style={styles.inputLabel}>Current Password</Text>
                  <View style={styles.passwordRow}>
                    <TextInput
                      style={[styles.input, { flex: 1, marginBottom: 0 }]}
                      secureTextEntry={!showCurrentPassword}
                      value={currentPassword}
                      onChangeText={setCurrentPassword}
                      placeholder="Current Password"
                      placeholderTextColor="#a1a1aa"
                    />
                    <TouchableOpacity
                      style={styles.eyeBtn}
                      onPress={() => setShowCurrentPassword(!showCurrentPassword)}
                    >
                      {showCurrentPassword ? <EyeOff size={18} color="#71717a" /> : <Eye size={18} color="#71717a" />}
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.inputLabel}>New Password</Text>
                  <View style={styles.passwordRow}>
                    <TextInput
                      style={[styles.input, { flex: 1, marginBottom: 0 }]}
                      secureTextEntry={!showNewPassword}
                      value={newPassword}
                      onChangeText={setNewPassword}
                      placeholder="At least 6 characters"
                      placeholderTextColor="#a1a1aa"
                    />
                    <TouchableOpacity
                      style={styles.eyeBtn}
                      onPress={() => setShowNewPassword(!showNewPassword)}
                    >
                      {showNewPassword ? <EyeOff size={18} color="#71717a" /> : <Eye size={18} color="#71717a" />}
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.inputLabel}>Confirm New Password</Text>
                  <View style={styles.passwordRow}>
                    <TextInput
                      style={[styles.input, { flex: 1, marginBottom: 0 }]}
                      secureTextEntry={!showConfirmPassword}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      placeholder="Re-type new password"
                      placeholderTextColor="#a1a1aa"
                    />
                    <TouchableOpacity
                      style={styles.eyeBtn}
                      onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                    >
                      {showConfirmPassword ? <EyeOff size={18} color="#71717a" /> : <Eye size={18} color="#71717a" />}
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    style={[styles.primaryBtn, changingPassword && styles.primaryBtnDisabled]}
                    onPress={handleChangePassword}
                    disabled={changingPassword}
                  >
                    {changingPassword ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Text style={styles.primaryBtnText}>Update Password</Text>
                    )}
                  </TouchableOpacity>
                </View>

                <TouchableOpacity style={styles.signOutFullBtn} onPress={onLogout}>
                  <LogOut size={16} color="#ffffff" />
                  <Text style={styles.signOutFullText}>Sign Out of Farm Admin</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* 4. Bottom Navigation Bar */}
      <View style={[styles.bottomNav, { height: bottomNavHeight, paddingBottom: bottomNavPadding }]}>
        {/* Tab 1: Home */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('home')}
          activeOpacity={0.7}
        >
          <Home size={20} color={activeTab === 'home' ? '#09090b' : '#a1a1aa'} />
          <Text style={[styles.navText, activeTab === 'home' && styles.navTextActive]}>Home</Text>
        </TouchableOpacity>

        {/* Tab 2: Batches */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('batches')}
          activeOpacity={0.7}
        >
          <Layers size={20} color={activeTab === 'batches' ? '#09090b' : '#a1a1aa'} />
          <Text style={[styles.navText, activeTab === 'batches' && styles.navTextActive]}>Batches</Text>
        </TouchableOpacity>

        {/* Tab 2: Operations (Slides up action sheet) */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setOperationsSheetVisible(true)}
          activeOpacity={0.7}
        >
          <View style={styles.operationsIconBadge}>
            <Layers size={18} color="#ffffff" />
          </View>
          <Text style={styles.navText}>Operations</Text>
        </TouchableOpacity>

        {/* Tab 3: People */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('people')}
          activeOpacity={0.7}
        >
          <Users size={20} color={activeTab === 'people' || activeTab === 'workers' ? '#09090b' : '#a1a1aa'} />
          <Text style={[styles.navText, (activeTab === 'people' || activeTab === 'workers') && styles.navTextActive]}>
            People
          </Text>
        </TouchableOpacity>

        {/* Tab 4: Settings */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('settings')}
          activeOpacity={0.7}
        >
          <SettingsIcon size={20} color={activeTab === 'settings' ? '#09090b' : '#a1a1aa'} />
          <Text style={[styles.navText, activeTab === 'settings' && styles.navTextActive]}>
            Settings
          </Text>
        </TouchableOpacity>
      </View>

      {/* 5. Slide-Up Operations Bottom Sheet */}
      <Modal
        visible={operationsSheetVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setOperationsSheetVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setOperationsSheetVisible(false)}
          />
          <View style={[styles.bottomSheet, { maxHeight: '72%', paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.sheetDragBar} />
            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderLeft}>
                <Layers size={20} color="#09090b" />
                <Text style={styles.sheetTitle}>Operations Menu</Text>
              </View>
              <TouchableOpacity onPress={() => setOperationsSheetVisible(false)}>
                <X size={20} color="#09090b" />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingVertical: 8, gap: 10 }}
            >
              <TouchableOpacity
                style={styles.sheetOption}
                onPress={() => {
                  setOperationsSheetVisible(false);
                  setCreateBatchModalOpen(true);
                }}
              >
                <View style={styles.sheetOptionIconBox}>
                  <Layers size={22} color="#ffffff" />
                </View>
                <View style={styles.sheetOptionTextContainer}>
                  <Text style={styles.sheetOptionTitle}>Create Livestock Batch</Text>
                  <Text style={styles.sheetOptionSubtitle}>Add birds, goats, or rabbits with care plan</Text>
                </View>
                <ChevronRight size={18} color="#71717a" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sheetOption}
                onPress={() => {
                  setOperationsSheetVisible(false);
                  setCreateBranchModalVisible(true);
                }}
              >
                <View style={styles.sheetOptionIconBox}>
                  <Building2 size={22} color="#ffffff" />
                </View>
                <View style={styles.sheetOptionTextContainer}>
                  <Text style={styles.sheetOptionTitle}>Create New Branch</Text>
                  <Text style={styles.sheetOptionSubtitle}>Add a new site, location, or pen</Text>
                </View>
                <ChevronRight size={18} color="#71717a" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sheetOption}
                onPress={() => {
                  setOperationsSheetVisible(false);
                  setEnrollWorkerModalVisible(true);
                }}
              >
                <View style={styles.sheetOptionIconBox}>
                  <Users size={22} color="#ffffff" />
                </View>
                <View style={styles.sheetOptionTextContainer}>
                  <Text style={styles.sheetOptionTitle}>Enroll Frontline Worker</Text>
                  <Text style={styles.sheetOptionSubtitle}>Assign staff to branch with password</Text>
                </View>
                <ChevronRight size={18} color="#71717a" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sheetOption}
                onPress={() => {
                  setOperationsSheetVisible(false);
                  setIsMortalityScreenOpen(true);
                }}
              >
                <View style={[styles.sheetOptionIconBox, { backgroundColor: '#dc2626' }]}>
                  <Skull size={22} color="#ffffff" />
                </View>
                <View style={styles.sheetOptionTextContainer}>
                  <Text style={styles.sheetOptionTitle}>Mortality &amp; Disease Monitor</Text>
                  <Text style={styles.sheetOptionSubtitle}>Flock casualties, outbreak detection &amp; proof</Text>
                </View>
                <ChevronRight size={18} color="#71717a" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sheetOption}
                onPress={() => {
                  setOperationsSheetVisible(false);
                  setIsProductionScreenOpen(true);
                }}
              >
                <View style={[styles.sheetOptionIconBox, { backgroundColor: '#f59e0b' }]}>
                  <Egg size={22} color="#ffffff" />
                </View>
                <View style={styles.sheetOptionTextContainer}>
                  <Text style={styles.sheetOptionTitle}>Egg Production</Text>
                  <Text style={styles.sheetOptionSubtitle}>Log daily harvest, crates, singles &amp; lay rates</Text>
                </View>
                <ChevronRight size={18} color="#71717a" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sheetOption}
                onPress={() => {
                  setOperationsSheetVisible(false);
                  setIsFeedTrackingScreenOpen(true);
                }}
              >
                <View style={[styles.sheetOptionIconBox, { backgroundColor: '#d97706' }]}>
                  <Wheat size={22} color="#ffffff" />
                </View>
                <View style={styles.sheetOptionTextContainer}>
                  <Text style={styles.sheetOptionTitle}>Feed Tracking</Text>
                  <Text style={styles.sheetOptionSubtitle}>Purchases, consumption rate &amp; stock velocity</Text>
                </View>
                <ChevronRight size={18} color="#71717a" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sheetOption}
                onPress={() => {
                  setOperationsSheetVisible(false);
                  setIsExpensesScreenOpen(true);
                }}
              >
                <View style={[styles.sheetOptionIconBox, { backgroundColor: '#059669' }]}>
                  <Layers size={22} color="#ffffff" />
                </View>
                <View style={styles.sheetOptionTextContainer}>
                  <Text style={styles.sheetOptionTitle}>Expenses Management</Text>
                  <Text style={styles.sheetOptionSubtitle}>Farm &amp; batch expense records, receipts &amp; audit</Text>
                </View>
                <ChevronRight size={18} color="#71717a" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sheetOption}
                onPress={() => {
                  setOperationsSheetVisible(false);
                  setIsTasksScreenOpen(true);
                }}
              >
                <View style={[styles.sheetOptionIconBox, { backgroundColor: '#15803d' }]}>
                  <CheckSquare size={22} color="#ffffff" />
                </View>
                <View style={styles.sheetOptionTextContainer}>
                  <Text style={styles.sheetOptionTitle}>Tasks &amp; Routines Engine</Text>
                  <Text style={styles.sheetOptionSubtitle}>Assign farm tasks, recurring cycles &amp; worker duties</Text>
                </View>
                <ChevronRight size={18} color="#71717a" />
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* 6. Modal: Create Branch */}
      <Modal
        visible={createBranchModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setCreateBranchModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.formModalContent}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Create New Branch</Text>
              <TouchableOpacity onPress={() => setCreateBranchModalVisible(false)}>
                <X size={20} color="#09090b" />
              </TouchableOpacity>
            </View>

            {branchError && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{branchError}</Text>
              </View>
            )}

            <ScrollView style={styles.formScroll}>
              <Text style={styles.inputLabel}>Branch Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Sango Broiler Site or Pen 2"
                placeholderTextColor="#a1a1aa"
                value={newBranchName}
                onChangeText={setNewBranchName}
              />

              <Text style={styles.inputLabel}>State (Nigeria)</Text>
              <TouchableOpacity
                style={styles.pickerButton}
                onPress={() => setStatePickerVisible(true)}
              >
                <Text style={styles.pickerButtonText}>{newBranchState}</Text>
                <ChevronRight size={16} color="#71717a" />
              </TouchableOpacity>

              <Text style={styles.inputLabel}>Town / Area (Location)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Moniya or Sagamu"
                placeholderTextColor="#a1a1aa"
                value={newBranchLocation}
                onChangeText={setNewBranchLocation}
              />

              <Text style={styles.inputLabel}>Site Address</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Kilometer 8, Old Expressway"
                placeholderTextColor="#a1a1aa"
                value={newBranchAddress}
                onChangeText={setNewBranchAddress}
              />

              <TouchableOpacity
                style={[styles.primaryBtn, creatingBranch && styles.primaryBtnDisabled]}
                onPress={handleCreateBranch}
                disabled={creatingBranch}
              >
                {creatingBranch ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <Text style={styles.primaryBtnText}>Save Branch</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* 7. Modal: Enroll Worker */}
      <Modal
        visible={enrollWorkerModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setEnrollWorkerModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.formModalContent}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Enroll Farm Worker</Text>
              <TouchableOpacity onPress={() => setEnrollWorkerModalVisible(false)}>
                <X size={20} color="#09090b" />
              </TouchableOpacity>
            </View>

            {workerError && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{workerError}</Text>
              </View>
            )}

            <ScrollView style={styles.formScroll}>
              <Text style={styles.inputLabel}>Full Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Rasheed Lawal"
                placeholderTextColor="#a1a1aa"
                value={workerName}
                onChangeText={setWorkerName}
              />

              <Text style={styles.inputLabel}>Active Email (For Login)</Text>
              <TextInput
                style={styles.input}
                placeholder="worker@farm.ng"
                placeholderTextColor="#a1a1aa"
                keyboardType="email-address"
                autoCapitalize="none"
                value={workerEmail}
                onChangeText={setWorkerEmail}
              />

              <Text style={styles.inputLabel}>Phone (Optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="08012345678"
                placeholderTextColor="#a1a1aa"
                keyboardType="phone-pad"
                value={workerPhone}
                onChangeText={setWorkerPhone}
              />

              <Text style={styles.inputLabel}>Assign to Branch</Text>
              <TouchableOpacity
                style={styles.pickerButton}
                onPress={() => setBranchPickerVisible(true)}
              >
                <Text style={styles.pickerButtonText}>
                  {selectedBranch ? `${selectedBranch.name} (${selectedBranch.state})` : 'Select Branch'}
                </Text>
                <ChevronRight size={16} color="#71717a" />
              </TouchableOpacity>

              <Text style={styles.inputLabel}>Set Password (Typed by Admin)</Text>
              <View style={styles.passwordRow}>
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 0 }]}
                  placeholder="Enter easy-to-remember password"
                  placeholderTextColor="#a1a1aa"
                  secureTextEntry={!showWorkerPassword}
                  value={workerPassword}
                  onChangeText={setWorkerPassword}
                />
                <TouchableOpacity
                  style={styles.eyeBtn}
                  onPress={() => setShowWorkerPassword(!showWorkerPassword)}
                >
                  {showWorkerPassword ? (
                    <EyeOff size={18} color="#71717a" />
                  ) : (
                    <Eye size={18} color="#71717a" />
                  )}
                </TouchableOpacity>
              </View>
              <Text style={styles.helperText}>
                Worker will receive this password in an email with instructions to change it on first login.
              </Text>

              <TouchableOpacity
                style={[styles.primaryBtn, enrollingWorker && styles.primaryBtnDisabled]}
                onPress={handleEnrollWorker}
                disabled={enrollingWorker}
              >
                {enrollingWorker ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <Text style={styles.primaryBtnText}>Enroll Worker</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* State Picker Modal */}
      <Modal
        visible={statePickerVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setStatePickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.pickerListContent}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Select State</Text>
              <TouchableOpacity onPress={() => setStatePickerVisible(false)}>
                <X size={20} color="#09090b" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={NIGERIAN_STATES}
              keyExtractor={(i) => i}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.pickerItem}
                  onPress={() => {
                    setNewBranchState(item);
                    setStatePickerVisible(false);
                  }}
                >
                  <Text
                    style={[
                      styles.pickerItemText,
                      newBranchState === item && styles.pickerItemTextActive,
                    ]}
                  >
                    {item}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Branch Picker Modal */}
      <Modal
        visible={branchPickerVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setBranchPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.pickerListContent}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Assign to Branch</Text>
              <TouchableOpacity onPress={() => setBranchPickerVisible(false)}>
                <X size={20} color="#09090b" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={branches}
              keyExtractor={(b) => b.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.pickerItem}
                  onPress={() => {
                    setSelectedBranch(item);
                    setBranchPickerVisible(false);
                  }}
                >
                  <Text
                    style={[
                      styles.pickerItemText,
                      selectedBranch?.id === item.id && styles.pickerItemTextActive,
                    ]}
                  >
                    {item.name} ({item.state})
                  </Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

            {/* Suspend Worker Modal */}
      <Modal
        visible={suspendModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setSuspendModalVisible(false);
          setSelectedWorkerForSuspend(null);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.formModalContent}>
            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetTitle}>Suspend Worker</Text>
                <Text style={{ fontSize: 12, color: '#71717a', marginTop: 2 }}>
                  {selectedWorkerForSuspend?.full_name} ({selectedWorkerForSuspend?.email})
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setSuspendModalVisible(false);
                  setSelectedWorkerForSuspend(null);
                }}
              >
                <X size={20} color="#09090b" />
              </TouchableOpacity>
            </View>

            {suspendError && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{suspendError}</Text>
              </View>
            )}

            <Text style={styles.inputLabel}>Reason for Suspension *</Text>
            <TextInput
              style={[styles.input, { height: 75, textAlignVertical: 'top', paddingTop: 8 }]}
              multiline
              numberOfLines={3}
              placeholder="Explain the reason for suspension..."
              placeholderTextColor="#a1a1aa"
              value={suspendReason}
              onChangeText={setSuspendReason}
            />

            <Text style={styles.inputLabel}>Suspension Duration</Text>
            <View style={styles.durationTabsRow}>
              {(['days', 'weeks', 'months', 'indefinite'] as const).map((type) => (
                <TouchableOpacity
                  key={type}
                  style={[
                    styles.durationTabBtn,
                    suspendDurationType === type && styles.durationTabBtnActive,
                  ]}
                  onPress={() => setSuspendDurationType(type)}
                >
                  <Text
                    style={[
                      styles.durationTabBtnText,
                      suspendDurationType === type && styles.durationTabBtnTextActive,
                    ]}
                  >
                    {type}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {suspendDurationType !== 'indefinite' ? (
              <View style={{ marginBottom: 12 }}>
                <Text style={styles.subFieldLabel}>Number of {suspendDurationType}:</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="number-pad"
                  value={String(suspendDurationValue)}
                  onChangeText={(val) => setSuspendDurationValue(Math.max(1, parseInt(val) || 1))}
                />
              </View>
            ) : (
              <View style={styles.indefiniteNoticeBox}>
                <Text style={styles.indefiniteNoticeText}>
                  Worker will remain suspended until you explicitly tap "Lift Suspension".
                </Text>
              </View>
            )}

            <TouchableOpacity
              style={[styles.primaryBtn, suspending && styles.primaryBtnDisabled]}
              onPress={handleConfirmSuspend}
              disabled={suspending}
            >
              {suspending ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.primaryBtnText}>Confirm Suspension</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Create Batch Modal */}
      <CreateBatchModal
        visible={createBatchModalOpen}
        onClose={() => setCreateBatchModalOpen(false)}
        branches={branches}
        token={profile.access_token}
        onSuccess={() => {
          loadData();
          setCreateBatchModalOpen(false);
        }}
      />

      </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fafafa',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e4e4e7',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#09090b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerSub: {
    fontSize: 10,
    fontWeight: '800',
    color: '#71717a',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#09090b',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#ffffff',
  },
  logoutText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#09090b',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 90,
  },
  setupBanner: {
    backgroundColor: '#09090b',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  setupBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  setupBannerTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#ffffff',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  setupBannerText: {
    fontSize: 12,
    color: '#a1a1aa',
    lineHeight: 16,
    marginBottom: 12,
  },
  setupBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#fcd34d',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  offlineBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#92400e',
    flex: 1,
  },
  setupBannerBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#09090b',
    textTransform: 'uppercase',
  },
  tabContent: {
    gap: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#71717a',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  sectionActionText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#09090b',
    textDecorationLine: 'underline',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  taskBannerCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
  },
  taskBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  taskBannerIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#15803d',
    justifyContent: 'center',
    alignItems: 'center',
  },
  taskBannerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
  },
  taskBannerSub: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 2,
  },
  kpiCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 14,
    padding: 14,
  },
  kpiCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#71717a',
    textTransform: 'uppercase',
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#09090b',
    marginTop: 6,
  },
  kpiUnit: {
    fontSize: 12,
    fontWeight: '600',
    color: '#71717a',
  },
  kpiSub: {
    fontSize: 11,
    color: '#a1a1aa',
    marginTop: 2,
  },
  branchCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 14,
    padding: 14,
  },
  branchCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  branchIdxBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#f4f4f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  branchIdxText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
  },
  branchMainInfo: {
    flex: 1,
  },
  branchTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
  },
  branchSubtitle: {
    fontSize: 12,
    color: '#71717a',
    marginTop: 1,
  },
  activePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#f4f4f5',
    borderWidth: 1,
    borderColor: '#e4e4e7',
  },
  activePillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#09090b',
  },
  branchDivider: {
    height: 1,
    backgroundColor: '#f4f4f5',
    marginVertical: 10,
  },
  branchStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  branchStatItem: {
    fontSize: 12,
    color: '#71717a',
  },
  boldText: {
    fontWeight: '800',
    color: '#09090b',
  },
  workerCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 14,
    padding: 14,
  },
  workerCardTop: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  workerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#09090b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
  },
  workerInfo: {
    flex: 1,
  },
  workerName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
  },
  workerEmail: {
    fontSize: 12,
    color: '#71717a',
    fontFamily: 'monospace',
    marginTop: 1,
  },
  workerBranchChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  workerBranchText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#09090b',
  },
  workerDivider: {
    height: 1,
    backgroundColor: '#f4f4f5',
    marginVertical: 10,
  },
  workerActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  workerPhoneText: {
    fontSize: 11,
    color: '#a1a1aa',
  },
  workerStatusBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBtnActive: {
    backgroundColor: '#09090b',
  },
  statusBtnInactive: {
    backgroundColor: '#e4e4e7',
  },
  workerStatusText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  statusTextActive: {
    color: '#ffffff',
  },
  statusTextInactive: {
    color: '#71717a',
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    padding: 30,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#09090b',
  },
  emptySub: {
    fontSize: 12,
    color: '#71717a',
    textAlign: 'center',
    lineHeight: 16,
  },
  emptyBtn: {
    backgroundColor: '#09090b',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 6,
  },
  emptyBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  settingsCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 14,
    padding: 16,
  },
  settingRow: {
    paddingVertical: 4,
  },
  settingLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#71717a',
    textTransform: 'uppercase',
  },
  settingValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
    marginTop: 2,
  },
  settingDivider: {
    height: 1,
    backgroundColor: '#f4f4f5',
    marginVertical: 10,
  },
  signOutFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#09090b',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 10,
  },
  signOutFullText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  settingsHeader: {
    marginBottom: 12,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#71717a',
    marginTop: 2,
    lineHeight: 16,
  },
  settingsTabBar: {
    flexDirection: 'row',
    backgroundColor: '#f4f4f5',
    borderRadius: 12,
    padding: 3,
    marginBottom: 16,
  },
  settingsTabItem: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
  },
  settingsTabItemActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  settingsTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#71717a',
  },
  settingsTabTextActive: {
    color: '#09090b',
    fontWeight: '900',
  },
  settingsTabBody: {
    gap: 12,
  },
  evidencePolicyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  evidencePolicyIconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#f4f4f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  evidencePolicyTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
  },
  evidencePolicySub: {
    fontSize: 11,
    color: '#71717a',
  },
  policyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
  },
  policyBadgeGreen: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  policyBadgeAmber: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  policyBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  policyBadgeTextGreen: {
    color: '#065f46',
  },
  policyBadgeTextAmber: {
    color: '#92400e',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  toggleTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#09090b',
  },
  toggleDesc: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 2,
    lineHeight: 15,
  },
  toggleSwitch: {
    width: 48,
    height: 28,
    borderRadius: 14,
    padding: 3,
    justifyContent: 'center',
  },
  toggleSwitchActive: {
    backgroundColor: '#09090b',
  },
  toggleSwitchInactive: {
    backgroundColor: '#e4e4e7',
  },
  toggleThumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#ffffff',
  },
  toggleThumbActive: {
    alignSelf: 'flex-end',
  },
  toggleThumbInactive: {
    alignSelf: 'flex-start',
  },
  evidenceNoticeBox: {
    flexDirection: 'row',
    backgroundColor: '#f4f4f5',
    borderRadius: 10,
    padding: 10,
    gap: 8,
    marginTop: 8,
  },
  evidenceNoticeText: {
    flex: 1,
    fontSize: 11,
    color: '#52525b',
    lineHeight: 16,
  },
  bottomNav: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 64,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e4e4e7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingBottom: 4,
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    gap: 2,
  },
  operationsIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#09090b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  navText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#71717a',
  },
  navTextActive: {
    color: '#09090b',
    fontWeight: '900',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  sheetDragBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#e4e4e7',
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  sheetHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#09090b',
    textTransform: 'uppercase',
  },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#ffffff',
    gap: 12,
  },
  sheetOptionIconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#09090b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetOptionTextContainer: {
    flex: 1,
  },
  sheetOptionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
  },
  sheetOptionSubtitle: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 2,
  },
  formModalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '85%',
  },
  formScroll: {
    marginTop: 10,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#3f3f46',
    textTransform: 'uppercase',
    marginTop: 10,
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#d4d4d8',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 13,
    color: '#09090b',
    backgroundColor: '#ffffff',
    marginBottom: 6,
  },
  pickerButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#d4d4d8',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    backgroundColor: '#ffffff',
    marginBottom: 6,
  },
  pickerButtonText: {
    fontSize: 13,
    color: '#09090b',
    fontWeight: '600',
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  eyeBtn: {
    padding: 8,
  },
  helperText: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 4,
    marginBottom: 10,
    lineHeight: 15,
  },
  primaryBtn: {
    backgroundColor: '#09090b',
    height: 46,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 20,
  },
  primaryBtnDisabled: {
    backgroundColor: '#a1a1aa',
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  errorBox: {
    backgroundColor: '#f4f4f5',
    borderWidth: 1,
    borderColor: '#d4d4d8',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
  },
  errorText: {
    color: '#09090b',
    fontSize: 12,
    fontWeight: '600',
  },
  pickerListContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '60%',
  },
  pickerItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  pickerItemText: {
    fontSize: 14,
    color: '#3f3f46',
  },
  pickerItemTextActive: {
    fontWeight: '800',
    color: '#09090b',
  },
  workerPhoneCol: {
    flex: 1,
  },
  workerSuspendedNotice: {
    fontSize: 10,
    fontWeight: '800',
    color: '#09090b',
    marginTop: 2,
    textTransform: 'uppercase',
  },
  statusBtnSuspended: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  statusTextSuspended: {
    color: '#ffffff',
  },
  fixedFieldBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitleSub: {
    fontSize: 14,
    fontWeight: '900',
    color: '#09090b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 20,
    marginBottom: 8,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f4f4f5',
    borderWidth: 1,
    borderColor: '#d4d4d8',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  feedbackText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#09090b',
  },
  inputFieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#52525b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  subFieldLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#71717a',
    marginBottom: 4,
  },
  saveActionBtn: {
    backgroundColor: '#09090b',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  saveActionBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  durationTabsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  durationTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d4d4d8',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationTabBtnActive: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  durationTabBtnText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#52525b',
    textTransform: 'uppercase',
  },
  durationTabBtnTextActive: {
    color: '#ffffff',
  },
  indefiniteNoticeBox: {
    backgroundColor: '#f4f4f5',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  indefiniteNoticeText: {
    fontSize: 11,
    color: '#52525b',
    lineHeight: 16,
  },
  batchCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    marginBottom: 12,
  },
  batchCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  batchCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#09090b',
  },
  batchCardSub: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 2,
  },
  batchTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  batchTag: {
    backgroundColor: '#f4f4f5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  batchTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#52525b',
  },
  batchDivider: {
    height: 1,
    backgroundColor: '#f4f4f5',
    marginVertical: 10,
  },
  batchStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  batchStatLabel: {
    fontSize: 10,
    color: '#71717a',
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  batchStatVal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
  },
  inputFieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#374151',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  settingTextInput: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#09090b',
    backgroundColor: '#f9fafb',
  },
  inputFieldHelp: {
    fontSize: 10,
    color: '#71717a',
    marginTop: 3,
  },
  testAlertBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#ffffff',
  },
  testAlertBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#09090b',
  },
  saveRulesBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#09090b',
  },
  saveRulesBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
});

