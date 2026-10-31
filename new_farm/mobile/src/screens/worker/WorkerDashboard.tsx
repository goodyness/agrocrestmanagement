import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Alert,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Home,
  ClipboardList,
  Layers,
  Mic,
  Settings,
  Egg,
  AlertTriangle,
  Wheat,
  CheckSquare,
  LogOut,
  Building2,
  ChevronRight,
  ArrowLeft,
  RefreshCw,
  Lock,
  User,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Sparkles,
  Eye,
  EyeOff,
  KeyRound,
  Shield,
  Repeat,
  Thermometer,
} from 'lucide-react-native';
import { Q } from '@nozbe/watermelondb';
import { SyncStatusBadge } from '../../components/SyncStatusBadge';
import { networkSyncManager } from '../../sync/networkStatus';
import { database } from '../../database';
import Flock from '../../database/models/Flock';
import DailyEggLog from '../../database/models/DailyEggLog';
import MortalityLog from '../../database/models/MortalityLog';
import DailyFeedLog from '../../database/models/DailyFeedLog';
import { EggLoggingScreen } from './EggLoggingScreen';
import { MortalityLoggingScreen } from './MortalityLoggingScreen';
import { FeedLoggingScreen } from './FeedLoggingScreen';
import { TemperatureLoggingScreen } from './TemperatureLoggingScreen';
import { BatchDetailScreen } from '../admin/BatchDetailScreen';
import { PenClimateCard } from '../../components/PenClimateCard';
import {
  BatchItem,
  AuthProfile,
  getBatches,
  changeUserPassword,
  TaskItem,
  getWorkerTasks,
  toggleWorkerTask,
} from '../../api/auth';

interface Props {
  profile?: AuthProfile | null;
  workerName: string;
  organizationId: string;
  farmId: string;
  token?: string;
  onLogout: () => void;
}

type BottomTab = 'home' | 'operations' | 'batches' | 'voice' | 'settings';
type ActiveSubScreen = 'none' | 'eggs' | 'mortality' | 'feed' | 'tasks' | 'temp';
type SettingsSubTab = 'profile' | 'security' | 'sync';

/**
 * Extracts first name based on regional convention:
 * In Nigerian naming ("Surname Firstname Othername", e.g. "Adediran Adedamola Goodness"),
 * returns "Adedamola" (the name before another space).
 */
export function getWorkerFirstName(fullName?: string): string {
  if (!fullName) return 'Worker';
  const parts = fullName.trim().split(/\s+/);
  if (parts.length >= 2) {
    return parts[1]; // name after first space and before second space
  }
  return parts[0] || 'Worker';
}

export const WorkerDashboard: React.FC<Props> = ({
  profile,
  workerName,
  organizationId,
  farmId,
  token,
  onLogout,
}) => {
  // Navigation States
  const [activeTab, setActiveTab] = useState<BottomTab>('home');
  const [activeSubScreen, setActiveSubScreen] = useState<ActiveSubScreen>('none');
  const [selectedBatchDetail, setSelectedBatchDetail] = useState<BatchItem | null>(null);

  // Settings Sub-tab State
  const [settingsSubTab, setSettingsSubTab] = useState<SettingsSubTab>('profile');

  // Change Password Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [submittingPass, setSubmittingPass] = useState(false);

  // Data States
  const [activeFlocks, setActiveFlocks] = useState<Flock[]>([]);
  const [selectedFlock, setSelectedFlock] = useState<Flock | null>(null);
  const [todayEggs, setTodayEggs] = useState<number>(0);
  const [todayMortality, setTodayMortality] = useState<number>(0);
  const [todayBags, setTodayBags] = useState<number>(0);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [apiBatches, setApiBatches] = useState<BatchItem[]>([]);

  // Tasks Engine live state
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [tasksLoading, setTasksLoading] = useState<boolean>(false);
  const [taskFilter, setTaskFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [togglingTaskId, setTogglingTaskId] = useState<string | null>(null);

  const loadTasks = async () => {
    if (!token) return;
    try {
      setTasksLoading(true);
      const data = await getWorkerTasks(token);
      setTasks(data);
    } catch {
      // Safe offline fallback cached in getWorkerTasks
    } finally {
      setTasksLoading(false);
    }
  };

  const handleToggleTask = async (task: TaskItem) => {
    if (!token) return;
    if (task.status === 'completed') {
      Alert.alert('Task Completed', 'This task has already been completed and cannot be unmarked.');
      return;
    }
    try {
      setTogglingTaskId(task.id);
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id
            ? { ...t, status: 'completed' }
            : t
        )
      );

      const updated = await toggleWorkerTask(task.id, token);
      if (task.is_recurring) {
        // Recurring task cycle advances due date and stays pending for next chore
        await loadTasks();
      } else {
        setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
      }
    } catch (err: any) {
      Alert.alert('Task Error', err?.message || 'Could not update task');
      await loadTasks();
    } finally {
      setTogglingTaskId(null);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await networkSyncManager.triggerSync();
    if (token && farmId) {
      try {
        const fetched = await getBatches(token, { farm_id: farmId });
        setApiBatches(fetched);
      } catch {
        // Safe offline fallback
      }
    }
    await loadTasks();
    setRefreshing(false);
  };

  useEffect(() => {
    networkSyncManager.triggerSync();
    loadTasks();

    if (token && farmId) {
      getBatches(token, { farm_id: farmId })
        .then((batches) => setApiBatches(batches))
        .catch(() => {});
    }

    // STRICT BRANCH ISOLATION:
    // Only query batches that belong to worker's assigned farm_id
    const flockCollection = database.get<Flock>('flocks');
    const query = farmId
      ? flockCollection.query(Q.where('farm_id', farmId))
      : flockCollection.query();

    const subFlocks = query.observe().subscribe((flocks) => {
      setActiveFlocks(flocks);
      if (flocks.length > 0 && !selectedFlock) {
        setSelectedFlock(flocks[0]);
      }
      if (flocks.length === 0) {
        setSelectedFlock(null);
      }
    });

    const todayStr = new Date().toISOString().slice(0, 10);

    const eggSub = database
      .get<DailyEggLog>('daily_egg_logs')
      .query(Q.where('log_date', todayStr))
      .observe()
      .subscribe((logs) => {
        const total = logs.reduce((sum, l) => sum + (l.totalEggs || 0), 0);
        setTodayEggs(total);
      });

    const mortSub = database
      .get<MortalityLog>('mortality_logs')
      .query(Q.where('log_date', todayStr))
      .observe()
      .subscribe((logs) => {
        const total = logs.reduce((sum, l) => sum + (l.count || 0), 0);
        setTodayMortality(total);
      });

    const feedSub = database
      .get<DailyFeedLog>('daily_feed_logs')
      .query(Q.where('log_date', todayStr))
      .observe()
      .subscribe((logs) => {
        const total = logs.reduce((sum, l) => sum + (l.bagsUsed || 0), 0);
        setTodayBags(total);
      });

    return () => {
      subFlocks.unsubscribe();
      eggSub.unsubscribe();
      mortSub.unsubscribe();
      feedSub.unsubscribe();
    };
  }, [farmId, token]);

  const noFlocks = activeFlocks.length === 0 && apiBatches.length === 0;
  const totalBirdsInAssignedBatches = activeFlocks.reduce(
    (sum, f) => sum + (f.currentCount || 0),
    0
  );

  const openBatchDetails = (flock: Flock) => {
    const apiMatch = apiBatches.find((b) => b.id === flock.id);
    if (apiMatch) {
      setSelectedBatchDetail(apiMatch);
      return;
    }

    const fallbackBatch: BatchItem = {
      id: flock.id,
      organization_id: flock.organizationId || organizationId,
      farm_id: flock.farmId || farmId,
      batch_name: flock.batchName,
      species: 'Chicken',
      species_type: flock.flockType || 'layer',
      flock_type: flock.flockType || 'layer',
      breed: flock.breed || 'Commercial Layer',
      initial_age_weeks: 0,
      initial_age_days: 0,
      current_age_weeks: 0,
      current_age_days: 0,
      start_date: flock.startDate || new Date().toISOString().slice(0, 10),
      initial_count: flock.initialCount,
      current_count: flock.currentCount,
      status: flock.status || 'active',
      created_at: (flock as any).createdAt ? new Date((flock as any).createdAt).toISOString() : new Date().toISOString(),
    };
    setSelectedBatchDetail(fallbackBatch);
  };

  // Handle Password Change in Settings
  const handleChangePassword = async () => {
    if (!currentPassword.trim()) {
      Alert.alert('Required', 'Please enter your current password.');
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      Alert.alert('Validation Error', 'New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Validation Error', 'New password and confirmation do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      Alert.alert('Validation Error', 'New password cannot be the same as your current password.');
      return;
    }

    setSubmittingPass(true);
    try {
      const userToken = token || profile?.access_token || '';
      if (!userToken) {
        throw new Error('Authentication session missing. Please log in again.');
      }
      await changeUserPassword(
        {
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        },
        userToken
      );
      Alert.alert('Success', 'Your password has been changed successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSettingsSubTab('profile');
    } catch (err: any) {
      Alert.alert('Change Password Failed', err.message || 'Failed to change password');
    } finally {
      setSubmittingPass(false);
    }
  };

  // =========================================================================
  // FULL PAGE VIEW: BATCH DETAIL (NOT A MODAL / SLIDE IN)
  // =========================================================================
  if (selectedBatchDetail) {
    return (
      <SafeAreaView style={styles.container}>
        <BatchDetailScreen
          batch={selectedBatchDetail}
          token={token || profile?.access_token || ''}
          onClose={() => setSelectedBatchDetail(null)}
          isWorker={true}
        />
      </SafeAreaView>
    );
  }

  // SUB-SCREENS: Eggs, Mortality, Feed
  if (activeSubScreen === 'eggs' && selectedFlock) {
    return (
      <SafeAreaView style={styles.container}>
        <EggLoggingScreen
          flockId={selectedFlock.id}
          flockName={selectedFlock.batchName}
          farmId={farmId}
          farmName={profile?.farm_name}
          organizationId={organizationId}
          authorId={profile?.user_id}
          authorName={workerName}
          availableFlocks={activeFlocks}
          token={token || profile?.access_token}
          onSuccess={() => setActiveSubScreen('none')}
          onBack={() => setActiveSubScreen('none')}
        />
      </SafeAreaView>
    );
  }

  if (activeSubScreen === 'mortality' && selectedFlock) {
    return (
      <SafeAreaView style={styles.container}>
        <MortalityLoggingScreen
          flockId={selectedFlock.id}
          flockName={selectedFlock.batchName}
          farmId={farmId}
          farmName={profile?.farm_name}
          organizationId={organizationId}
          authorId={profile?.user_id}
          authorName={workerName}
          availableFlocks={activeFlocks}
          token={token || profile?.access_token}
          onSuccess={() => setActiveSubScreen('none')}
          onBack={() => setActiveSubScreen('none')}
        />
      </SafeAreaView>
    );
  }

  if (activeSubScreen === 'feed' && selectedFlock) {
    return (
      <SafeAreaView style={styles.container}>
        <FeedLoggingScreen
          flockId={selectedFlock.id}
          flockName={selectedFlock.batchName}
          farmId={farmId}
          farmName={profile?.farm_name}
          organizationId={organizationId}
          authorId={profile?.user_id}
          authorName={workerName}
          availableFlocks={activeFlocks}
          token={token || profile?.access_token}
          onSuccess={() => setActiveSubScreen('none')}
          onBack={() => setActiveSubScreen('none')}
        />
      </SafeAreaView>
    );
  }

  if (activeSubScreen === 'temp') {
    return (
      <SafeAreaView style={styles.container}>
        <TemperatureLoggingScreen
          farmId={farmId || profile?.farm_id || ''}
          farmName={profile?.farm_name}
          organizationId={organizationId}
          authorId={profile?.user_id}
          authorName={workerName}
          token={token || profile?.access_token}
          onSuccess={() => setActiveSubScreen('none')}
          onBack={() => setActiveSubScreen('none')}
        />
      </SafeAreaView>
    );
  }

  // TAB 1: HOME
  const renderHomeTab = () => (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
    >
      {/* Top Header Card */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.appBadge}>
            <Building2 size={16} color="#ffffff" />
          </View>
          <View>
            <Text style={styles.headerSub}>Field Operations</Text>
            {/* Show First Name (e.g. 'Adedamola' from 'Adediran Adedamola Goodness') */}
            <Text style={styles.workerName}>{getWorkerFirstName(workerName)}</Text>
          </View>
        </View>

        {/* Assigned Branch Shield */}
        <View style={styles.branchPill}>
          <Building2 size={12} color="#15803d" />
          <Text style={styles.branchPillText} numberOfLines={1}>
            {profile?.farm_name || 'Assigned Branch'}
          </Text>
          <Lock size={11} color="#16a34a" />
        </View>
      </View>

      <SyncStatusBadge />

      {/* Overview Stat Cards */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Active Birds</Text>
          <Text style={styles.statValue}>
            {totalBirdsInAssignedBatches > 0
              ? totalBirdsInAssignedBatches.toLocaleString()
              : selectedFlock?.currentCount.toLocaleString() || '0'}
          </Text>
          <Text style={styles.statSub}>{activeFlocks.length} Assigned Batch(es)</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Today's Eggs</Text>
          <Text style={[styles.statValue, { color: '#16a34a' }]}>
            {todayEggs.toLocaleString()}
          </Text>
          <Text style={styles.statSub}>
            {Math.floor(todayEggs / 30)} crt · {todayEggs % 30} pcs
          </Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Today's Loss</Text>
          <Text style={[styles.statValue, { color: todayMortality > 0 ? '#dc2626' : '#71717a' }]}>
            {todayMortality}
          </Text>
          <Text style={styles.statSub}>Casualties</Text>
        </View>
      </View>

      {/* No Flocks Warning */}
      {noFlocks ? (
        <View style={styles.emptyFlockCard}>
          <Layers size={28} color="#a1a1aa" />
          <Text style={styles.emptyFlockTitle}>No Batches Available Offline</Text>
          <Text style={styles.emptyFlockSub}>
            Your assigned farm batches have not synced to this device yet.{'\n'}
            Connect to internet and pull down to sync.
          </Text>
        </View>
      ) : (
        /* Selected Batch Preview */
        <TouchableOpacity
          style={styles.flockCard}
          onPress={() => selectedFlock && openBatchDetails(selectedFlock)}
          activeOpacity={0.8}
        >
          <View style={styles.flockCardHeader}>
            <View style={styles.flockIconBox}>
              <Layers size={18} color="#09090b" />
            </View>
            <View style={styles.flockInfo}>
              <Text style={styles.flockSubtitle}>Selected Batch • Tap for Page View</Text>
              <Text style={styles.flockTitle}>{selectedFlock?.batchName ?? '—'}</Text>
            </View>
            <ChevronRight size={18} color="#71717a" />
          </View>
          <View style={styles.flockDivider} />
          <View style={styles.flockFooter}>
            <Text style={styles.flockCountText}>
              <Text style={styles.flockCountNumber}>
                {(selectedFlock?.currentCount ?? 0).toLocaleString()}
              </Text>{' '}
              birds on pen
            </Text>
            {activeFlocks.length > 1 && (
              <Text style={styles.flockSwitchHint}>{activeFlocks.length} batches available</Text>
            )}
          </View>
        </TouchableOpacity>
      )}

      {/* Daily Field Records Action Cards */}
      <Text style={styles.sectionTitle}>Daily Field Records</Text>

      {/* 1. Record Egg Collection */}
      <TouchableOpacity
        style={[styles.actionCard, noFlocks && styles.actionCardDisabled]}
        onPress={() => !noFlocks && setActiveSubScreen('eggs')}
        activeOpacity={noFlocks ? 1 : 0.8}
        disabled={noFlocks}
      >
        <View style={styles.actionLeft}>
          <View style={[styles.iconBox, { backgroundColor: '#15803d' }]}>
            <Egg size={22} color="#ffffff" />
          </View>
          <View style={styles.actionTextContainer}>
            <Text style={[styles.actionTitle, noFlocks && styles.actionTitleDisabled]}>
              Record Egg Collection
            </Text>
            <Text style={styles.actionSubtitle}>
              Crates, singles & reason for crack selection
            </Text>
          </View>
        </View>
        <ChevronRight size={18} color={noFlocks ? '#d4d4d8' : '#71717a'} />
      </TouchableOpacity>

      {/* 2. Record Mortality (Matches Admin Design) */}
      <TouchableOpacity
        style={[styles.actionCard, noFlocks && styles.actionCardDisabled]}
        onPress={() => !noFlocks && setActiveSubScreen('mortality')}
        activeOpacity={noFlocks ? 1 : 0.8}
        disabled={noFlocks}
      >
        <View style={styles.actionLeft}>
          <View style={[styles.iconBox, { backgroundColor: '#dc2626' }]}>
            <AlertTriangle size={22} color="#ffffff" />
          </View>
          <View style={styles.actionTextContainer}>
            <Text style={[styles.actionTitle, noFlocks && styles.actionTitleDisabled]}>
              Record Mortality
            </Text>
            <Text style={styles.actionSubtitle}>
              Admin diagnostic, post-mortem & camera/gallery check
            </Text>
          </View>
        </View>
        <ChevronRight size={18} color={noFlocks ? '#d4d4d8' : '#71717a'} />
      </TouchableOpacity>

      {/* 3. Record Feed Intake */}
      <TouchableOpacity
        style={[styles.actionCard, noFlocks && styles.actionCardDisabled]}
        onPress={() => !noFlocks && setActiveSubScreen('feed')}
        activeOpacity={noFlocks ? 1 : 0.8}
        disabled={noFlocks}
      >
        <View style={styles.actionLeft}>
          <View style={[styles.iconBox, { backgroundColor: '#b45309' }]}>
            <Wheat size={22} color="#ffffff" />
          </View>
          <View style={styles.actionTextContainer}>
            <Text style={[styles.actionTitle, noFlocks && styles.actionTitleDisabled]}>
              Record Feed Intake
            </Text>
            <Text style={styles.actionSubtitle}>
              25kg/50kg bags dispensed and mash formulation
            </Text>
          </View>
        </View>
        <ChevronRight size={18} color={noFlocks ? '#d4d4d8' : '#71717a'} />
      </TouchableOpacity>

      {/* 4. My Assigned Tasks */}
      <TouchableOpacity
        style={styles.actionCard}
        onPress={() => setActiveTab('operations')}
        activeOpacity={0.8}
      >
        <View style={styles.actionLeft}>
          <View style={[styles.iconBox, { backgroundColor: '#09090b' }]}>
            <CheckSquare size={22} color="#ffffff" />
          </View>
          <View style={styles.actionTextContainer}>
            <Text style={styles.actionTitle}>My Assigned Tasks</Text>
            <Text style={styles.actionSubtitle}>
              {tasks.filter((t) => t.status === 'completed').length} of {tasks.length} tasks completed
            </Text>
          </View>
        </View>
        <ChevronRight size={18} color="#71717a" />
      </TouchableOpacity>

      {/* Housing Units & Pen Temperatures */}
      <PenClimateCard
        branchId={farmId || profile?.farm_id}
        branchName={profile?.farm_name || 'My Assigned Branch'}
        userToken={token || profile?.access_token || ''}
        canManageThresholds={false}
      />
    </ScrollView>
  );

  // TAB 2: OPERATIONS
  const renderOperationsTab = () => (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.tabTitle}>Operations Center</Text>
      <Text style={styles.tabSubtitle}>Daily routines, tasks & immediate data logging</Text>

      {/* Quick Launch Buttons */}
      <View style={styles.opQuickRow}>
        <TouchableOpacity
          style={[styles.opQuickBtn, { backgroundColor: '#15803d' }]}
          onPress={() => !noFlocks && setActiveSubScreen('eggs')}
          disabled={noFlocks}
        >
          <Egg size={20} color="#ffffff" />
          <Text style={styles.opQuickText}>Log Eggs</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.opQuickBtn, { backgroundColor: '#dc2626' }]}
          onPress={() => !noFlocks && setActiveSubScreen('mortality')}
          disabled={noFlocks}
        >
          <AlertTriangle size={20} color="#ffffff" />
          <Text style={styles.opQuickText}>Log Mortality</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.opQuickBtn, { backgroundColor: '#b45309' }]}
          onPress={() => !noFlocks && setActiveSubScreen('feed')}
          disabled={noFlocks}
        >
          <Wheat size={20} color="#ffffff" />
          <Text style={styles.opQuickText}>Log Feed</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.opQuickBtn, { backgroundColor: '#0284c7' }]}
          onPress={() => setActiveSubScreen('temp')}
        >
          <Thermometer size={20} color="#ffffff" />
          <Text style={styles.opQuickText}>Log Temp</Text>
        </TouchableOpacity>
      </View>

      {/* Task Checklist Section */}
      <View style={styles.taskSectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>Field Task Checklist</Text>
          <Text style={styles.taskSubHeader}>Assigned duties &amp; routines</Text>
        </View>
        <Text style={styles.taskProgressText}>
          {tasks.filter((t) => t.status === 'completed').length}/{tasks.length} Done
        </Text>
      </View>

      {/* Task Filter Pills */}
      <View style={styles.taskFilterRow}>
        <TouchableOpacity
          style={[styles.taskFilterBtn, taskFilter === 'all' && styles.taskFilterBtnActive]}
          onPress={() => setTaskFilter('all')}
        >
          <Text
            style={[
              styles.taskFilterBtnText,
              taskFilter === 'all' && styles.taskFilterBtnTextActive,
            ]}
          >
            All ({tasks.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.taskFilterBtn, taskFilter === 'pending' && styles.taskFilterBtnActive]}
          onPress={() => setTaskFilter('pending')}
        >
          <Text
            style={[
              styles.taskFilterBtnText,
              taskFilter === 'pending' && styles.taskFilterBtnTextActive,
            ]}
          >
            Pending ({tasks.filter((t) => t.status !== 'completed').length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.taskFilterBtn, taskFilter === 'completed' && styles.taskFilterBtnActive]}
          onPress={() => setTaskFilter('completed')}
        >
          <Text
            style={[
              styles.taskFilterBtnText,
              taskFilter === 'completed' && styles.taskFilterBtnTextActive,
            ]}
          >
            Done ({tasks.filter((t) => t.status === 'completed').length})
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.taskListCard}>
        {tasksLoading ? (
          <View style={{ paddingVertical: 24, alignItems: 'center' }}>
            <ActivityIndicator size="small" color="#15803d" />
            <Text style={{ fontSize: 12, color: '#71717a', marginTop: 8 }}>
              Syncing assigned tasks...
            </Text>
          </View>
        ) : tasks.filter((t) => {
            if (taskFilter === 'pending') return t.status !== 'completed';
            if (taskFilter === 'completed') return t.status === 'completed';
            return true;
          }).length === 0 ? (
          <View style={styles.emptyTasksBox}>
            <CheckCircle2 size={24} color="#15803d" />
            <Text style={styles.emptyTasksText}>
              {tasks.length === 0
                ? "No tasks assigned by farm administrator. You're all caught up!"
                : 'No tasks under this filter.'}
            </Text>
          </View>
        ) : (
          tasks
            .filter((t) => {
              if (taskFilter === 'pending') return t.status !== 'completed';
              if (taskFilter === 'completed') return t.status === 'completed';
              return true;
            })
            .map((task) => {
              const isDone = task.status === 'completed';
              const isToggling = togglingTaskId === task.id;

              let pBg = '#f4f4f5';
              let pColor = '#52525b';
              if (task.priority === 'urgent') {
                pBg = '#fee2e2';
                pColor = '#dc2626';
              } else if (task.priority === 'high') {
                pBg = '#fef3c7';
                pColor = '#b45309';
              } else if (task.priority === 'normal') {
                pBg = '#e0f2fe';
                pColor = '#0369a1';
              }

              return (
                <TouchableOpacity
                  key={task.id}
                  style={[styles.taskRow, isDone && { opacity: 0.85 }]}
                  onPress={() => !isToggling && !isDone && handleToggleTask(task)}
                  activeOpacity={isDone ? 1 : 0.7}
                  disabled={isToggling || isDone}
                >
                  <View style={[styles.taskCheckbox, isDone && styles.taskCheckboxActive]}>
                    {isToggling ? (
                      <ActivityIndicator size={12} color={isDone ? '#ffffff' : '#15803d'} />
                    ) : (
                      isDone && <CheckCircle2 size={16} color="#ffffff" />
                    )}
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={[styles.taskTitle, isDone && styles.taskTitleCompleted]}>
                      {task.title}
                    </Text>

                    {task.instructions ? (
                      <Text style={styles.taskInstructionsText} numberOfLines={2}>
                        {task.instructions}
                      </Text>
                    ) : null}

                    {/* Metadata & Badges */}
                    <View style={styles.taskBadgesRow}>
                      <View style={[styles.taskBadge, { backgroundColor: pBg }]}>
                        <Text style={[styles.taskBadgeText, { color: pColor }]}>
                          {task.priority.toUpperCase()}
                        </Text>
                      </View>

                      {task.is_recurring && (
                        <View style={[styles.taskBadge, { backgroundColor: '#dbeafe' }]}>
                          <Repeat size={10} color="#1d4ed8" style={{ marginRight: 3 }} />
                          <Text style={[styles.taskBadgeText, { color: '#1d4ed8' }]}>
                            Every {task.recurrence_interval_days}d Routine
                          </Text>
                        </View>
                      )}

                      <View style={styles.taskBadge}>
                        <Text style={styles.taskBadgeText}>
                          {task.target_type === 'all_branches'
                            ? 'All Branches'
                            : task.target_type === 'branch'
                            ? 'Branch Task'
                            : 'Personal'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.taskMetaRow}>
                      <Clock size={11} color="#a1a1aa" />
                      <Text style={styles.taskMetaTime}>
                        {task.due_date ? `Due ${task.due_date.slice(0, 10)}` : 'Routine'}
                      </Text>
                      {isDone && task.completed_by_name && (
                        <Text style={[styles.taskMetaTime, { color: '#15803d', marginLeft: 8 }]}>
                          Done by {task.completed_by_name}
                        </Text>
                      )}
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
        )}
      </View>

      {/* Today's Activity Summary Box */}
      <Text style={[styles.sectionTitle, { marginTop: 24 }]}>Today's Logged Summary</Text>
      <View style={styles.summaryBox}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryItemLabel}>Harvest</Text>
          <Text style={styles.summaryItemVal}>{todayEggs} eggs</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryItemLabel}>Feed</Text>
          <Text style={styles.summaryItemVal}>{todayBags} bags</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryItemLabel}>Deaths</Text>
          <Text style={styles.summaryItemVal}>{todayMortality} birds</Text>
        </View>
      </View>
    </ScrollView>
  );

  // TAB 3: BATCHES
  const renderBatchesTab = () => (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.tabTitle}>Farm Batches</Text>
      <Text style={styles.tabSubtitle}>
        Flocks assigned to {profile?.farm_name || 'your farm branch'}
      </Text>

      {/* Branch Guard Banner */}
      <View style={styles.branchGuardBanner}>
        <ShieldCheck size={16} color="#15803d" />
        <Text style={styles.branchGuardText}>
          Strictly limited to batches under your assigned branch.
        </Text>
      </View>

      {noFlocks ? (
        <View style={styles.emptyFlockCard}>
          <Layers size={32} color="#a1a1aa" />
          <Text style={styles.emptyFlockTitle}>No Assigned Batches</Text>
          <Text style={styles.emptyFlockSub}>
            No flocks are currently assigned to branch #{farmId}. Contact farm supervisor.
          </Text>
        </View>
      ) : (
        activeFlocks.map((flock) => (
          <TouchableOpacity
            key={flock.id}
            style={styles.batchCard}
            onPress={() => openBatchDetails(flock)}
            activeOpacity={0.8}
          >
            <View style={styles.batchCardTop}>
              <View style={styles.batchTitleWrap}>
                <Text style={styles.batchCardName}>{flock.batchName}</Text>
                <View style={styles.batchStatusPill}>
                  <Text style={styles.batchStatusPillText}>{flock.status || 'Active'}</Text>
                </View>
              </View>
              <ChevronRight size={18} color="#71717a" />
            </View>

            <View style={styles.batchMetricsRow}>
              <View style={styles.batchMetric}>
                <Text style={styles.batchMetricLabel}>Current Birds</Text>
                <Text style={styles.batchMetricVal}>{flock.currentCount.toLocaleString()}</Text>
              </View>
              <View style={styles.batchMetric}>
                <Text style={styles.batchMetricLabel}>Initial Count</Text>
                <Text style={styles.batchMetricVal}>{flock.initialCount.toLocaleString()}</Text>
              </View>
              <View style={styles.batchMetric}>
                <Text style={styles.batchMetricLabel}>Breed / Type</Text>
                <Text style={styles.batchMetricVal}>{flock.flockType || 'Layer'}</Text>
              </View>
            </View>

            <View style={styles.batchCardActionHint}>
              <Text style={styles.batchActionHintText}>
                Tap to open Batch Page (Schedule, Care, Mortality, Eggs)
              </Text>
            </View>
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );

  // TAB 4: VOICE LOG
  const renderVoiceLogTab = () => (
    <ScrollView contentContainerStyle={[styles.content, { alignItems: 'center' }]}>
      <Text style={styles.tabTitle}>Voice & Natural Language</Text>
      <Text style={[styles.tabSubtitle, { textAlign: 'center' }]}>
        Hands-free farm observations, notes & harvest logging
      </Text>

      <View style={styles.micContainer}>
        <View style={styles.micPulseRing}>
          <TouchableOpacity
            style={styles.micButton}
            onPress={() =>
              Alert.alert(
                'Natural Language Engine',
                'The voice logging engine is coming soon! You will be able to record observations hands-free.'
              )
            }
            activeOpacity={0.85}
          >
            <Mic size={42} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.voiceBadge}>
        <Sparkles size={14} color="#d97706" />
        <Text style={styles.voiceBadgeText}>AI Intelligence In Development</Text>
      </View>

      <View style={styles.voiceInfoBox}>
        <Text style={styles.voiceInfoTitle}>Natural Language Farm Assistant</Text>
        <Text style={styles.voiceInfoBody}>
          Soon you will be able to speak your daily farm logs in plain language:
        </Text>
        <View style={styles.sampleQuoteBox}>
          <Text style={styles.sampleQuoteText}>
            “Collected 15 crates and 8 singles from Batch 2 this morning. 3 eggs were cracked
            because of cage belt friction.”
          </Text>
        </View>
        <Text style={styles.voiceInfoBody}>
          The engine will parse dates, crate counts, singles, and crack reasons automatically into
          your farm ledger.
        </Text>
      </View>
    </ScrollView>
  );

  // TAB 5: SETTINGS (WITH SECURITY / PASSWORD CHANGE SUB-TAB)
  const renderSettingsTab = () => (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.tabTitle}>Worker Settings</Text>
      <Text style={styles.tabSubtitle}>Profile, branch security & credentials</Text>

      {/* Settings Sub-Tab Navigation Bar */}
      <View style={styles.subTabBar}>
        <TouchableOpacity
          style={[styles.subTabItem, settingsSubTab === 'profile' && styles.subTabItemActive]}
          onPress={() => setSettingsSubTab('profile')}
        >
          <User size={14} color={settingsSubTab === 'profile' ? '#ffffff' : '#71717a'} />
          <Text style={[styles.subTabText, settingsSubTab === 'profile' && styles.subTabTextActive]}>
            Profile
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.subTabItem, settingsSubTab === 'security' && styles.subTabItemActive]}
          onPress={() => setSettingsSubTab('security')}
        >
          <KeyRound size={14} color={settingsSubTab === 'security' ? '#ffffff' : '#71717a'} />
          <Text style={[styles.subTabText, settingsSubTab === 'security' && styles.subTabTextActive]}>
            Security
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.subTabItem, settingsSubTab === 'sync' && styles.subTabItemActive]}
          onPress={() => setSettingsSubTab('sync')}
        >
          <RefreshCw size={14} color={settingsSubTab === 'sync' ? '#ffffff' : '#71717a'} />
          <Text style={[styles.subTabText, settingsSubTab === 'sync' && styles.subTabTextActive]}>
            Sync & Storage
          </Text>
        </TouchableOpacity>
      </View>

      {/* SUB-VIEW A: PROFILE & FARM ASSIGNMENT */}
      {settingsSubTab === 'profile' && (
        <>
          <View style={styles.settingsCard}>
            <View style={styles.settingsProfileRow}>
              <View style={styles.settingsAvatar}>
                <User size={24} color="#ffffff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingsWorkerName}>{workerName || 'Farm Worker'}</Text>
                <Text style={styles.settingsWorkerRole}>Field Hand / Operations Staff</Text>
                <Text style={styles.settingsWorkerEmail}>{profile?.email || 'worker@farm.local'}</Text>
              </View>
            </View>
          </View>

          <View style={styles.settingsCard}>
            <Text style={styles.settingsCardTitle}>Branch Assignment</Text>
            <View style={styles.assignedBranchRow}>
              <Building2 size={18} color="#15803d" />
              <View style={{ flex: 1 }}>
                <Text style={styles.assignedBranchName}>
                  {profile?.farm_name || 'Assigned Farm Branch'}
                </Text>
                <Text style={styles.assignedBranchId}>Branch ID: {farmId}</Text>
              </View>
              <View style={styles.lockedBadge}>
                <Lock size={12} color="#16a34a" />
                <Text style={styles.lockedBadgeText}>Enforced</Text>
              </View>
            </View>
            <Text style={styles.assignedBranchNote}>
              Per farm security policy, workers can only be assigned to a single branch at a time.
              Cross-branch operations are restricted.
            </Text>
          </View>
        </>
      )}

      {/* SUB-VIEW B: SECURITY & PASSWORD CHANGE (MUST INPUT CURRENT PASSWORD FIRST) */}
      {settingsSubTab === 'security' && (
        <View style={styles.settingsCard}>
          <View style={styles.securityHeaderRow}>
            <View style={styles.securityIconBox}>
              <Shield size={20} color="#09090b" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingsCardTitle}>Security Credentials</Text>
              <Text style={styles.securitySub}>
                Change your account password. You must enter your current password to verify your identity.
              </Text>
            </View>
          </View>

          {/* 1. Current Password (Strictly required first) */}
          <Text style={styles.fieldLabel}>Current Password *</Text>
          <View style={styles.passwordInputWrap}>
            <TextInput
              style={styles.passwordInput}
              secureTextEntry={!showCurrentPass}
              placeholder="Enter your current password"
              placeholderTextColor="#a1a1aa"
              value={currentPassword}
              onChangeText={setCurrentPassword}
            />
            <TouchableOpacity
              onPress={() => setShowCurrentPass(!showCurrentPass)}
              style={styles.eyeBtn}
            >
              {showCurrentPass ? <EyeOff size={18} color="#71717a" /> : <Eye size={18} color="#71717a" />}
            </TouchableOpacity>
          </View>

          {/* 2. New Password */}
          <Text style={styles.fieldLabel}>New Password * (Min 8 characters)</Text>
          <View style={styles.passwordInputWrap}>
            <TextInput
              style={styles.passwordInput}
              secureTextEntry={!showNewPass}
              placeholder="Enter new password"
              placeholderTextColor="#a1a1aa"
              value={newPassword}
              onChangeText={setNewPassword}
            />
            <TouchableOpacity
              onPress={() => setShowNewPass(!showNewPass)}
              style={styles.eyeBtn}
            >
              {showNewPass ? <EyeOff size={18} color="#71717a" /> : <Eye size={18} color="#71717a" />}
            </TouchableOpacity>
          </View>

          {/* 3. Confirm New Password */}
          <Text style={styles.fieldLabel}>Confirm New Password *</Text>
          <View style={styles.passwordInputWrap}>
            <TextInput
              style={styles.passwordInput}
              secureTextEntry={!showConfirmPass}
              placeholder="Repeat new password"
              placeholderTextColor="#a1a1aa"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />
            <TouchableOpacity
              onPress={() => setShowConfirmPass(!showConfirmPass)}
              style={styles.eyeBtn}
            >
              {showConfirmPass ? <EyeOff size={18} color="#71717a" /> : <Eye size={18} color="#71717a" />}
            </TouchableOpacity>
          </View>

          {/* Submit Change Password Button */}
          <TouchableOpacity
            style={[styles.changePasswordBtn, submittingPass && styles.btnDisabled]}
            onPress={handleChangePassword}
            disabled={submittingPass}
            activeOpacity={0.8}
          >
            {submittingPass ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Text style={styles.changePasswordBtnText}>Update Password</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* SUB-VIEW C: SYNC & STORAGE */}
      {settingsSubTab === 'sync' && (
        <View style={styles.settingsCard}>
          <Text style={styles.settingsCardTitle}>Offline Database Sync</Text>
          <SyncStatusBadge />
          <TouchableOpacity
            style={styles.syncNowBtn}
            onPress={async () => {
              await networkSyncManager.triggerSync();
              Alert.alert('Sync Triggered', 'WatermelonDB sync protocol executed.');
            }}
            activeOpacity={0.8}
          >
            <RefreshCw size={16} color="#09090b" />
            <Text style={styles.syncNowBtnText}>Sync Offline Records Now</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Sign Out Button */}
      <TouchableOpacity style={styles.signOutBtn} onPress={onLogout} activeOpacity={0.8}>
        <LogOut size={16} color="#dc2626" />
        <Text style={styles.signOutBtnText}>Sign Out of Mobile App</Text>
      </TouchableOpacity>
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.body}>
        {activeTab === 'home' && renderHomeTab()}
        {activeTab === 'operations' && renderOperationsTab()}
        {activeTab === 'batches' && renderBatchesTab()}
        {activeTab === 'voice' && renderVoiceLogTab()}
        {activeTab === 'settings' && renderSettingsTab()}
      </View>

      {/* 5-Item Bottom Navigation Bar */}
      <View style={styles.bottomNav}>
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('home')}
          activeOpacity={0.7}
        >
          <Home size={22} color={activeTab === 'home' ? '#09090b' : '#a1a1aa'} />
          <Text style={[styles.navLabel, activeTab === 'home' && styles.navLabelActive]}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('operations')}
          activeOpacity={0.7}
        >
          <ClipboardList size={22} color={activeTab === 'operations' ? '#09090b' : '#a1a1aa'} />
          <Text style={[styles.navLabel, activeTab === 'operations' && styles.navLabelActive]}>
            Operations
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('batches')}
          activeOpacity={0.7}
        >
          <Layers size={22} color={activeTab === 'batches' ? '#09090b' : '#a1a1aa'} />
          <Text style={[styles.navLabel, activeTab === 'batches' && styles.navLabelActive]}>
            Batches
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('voice')}
          activeOpacity={0.7}
        >
          <Mic size={22} color={activeTab === 'voice' ? '#09090b' : '#a1a1aa'} />
          <Text style={[styles.navLabel, activeTab === 'voice' && styles.navLabelActive]}>
            Voice Log
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('settings')}
          activeOpacity={0.7}
        >
          <Settings size={22} color={activeTab === 'settings' ? '#09090b' : '#a1a1aa'} />
          <Text style={[styles.navLabel, activeTab === 'settings' && styles.navLabelActive]}>
            Settings
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fafafa',
  },
  body: {
    flex: 1,
  },
  content: {
    padding: 18,
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  appBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#09090b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerSub: {
    fontSize: 11,
    fontWeight: '800',
    color: '#71717a',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  workerName: {
    fontSize: 20,
    fontWeight: '900',
    color: '#09090b',
  },
  branchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#dcfce7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    maxWidth: 160,
  },
  branchPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803d',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginVertical: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#71717a',
    textTransform: 'uppercase',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#09090b',
    marginVertical: 2,
  },
  statSub: {
    fontSize: 10,
    fontWeight: '600',
    color: '#a1a1aa',
  },
  emptyFlockCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    padding: 24,
    marginVertical: 12,
    alignItems: 'center',
    gap: 8,
  },
  emptyFlockTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#09090b',
    textAlign: 'center',
    marginTop: 8,
  },
  emptyFlockSub: {
    fontSize: 13,
    color: '#71717a',
    textAlign: 'center',
    lineHeight: 20,
  },
  flockCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    padding: 16,
    marginVertical: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  flockCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  flockIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#f4f4f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  flockInfo: {
    flex: 1,
  },
  flockSubtitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#71717a',
  },
  flockTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#09090b',
  },
  flockDivider: {
    height: 1,
    backgroundColor: '#f4f4f5',
    marginVertical: 10,
  },
  flockFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  flockCountText: {
    fontSize: 13,
    color: '#52525b',
  },
  flockCountNumber: {
    fontWeight: '800',
    color: '#09090b',
  },
  flockSwitchHint: {
    fontSize: 11,
    color: '#71717a',
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#3f3f46',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 14,
    marginBottom: 8,
  },
  actionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
  },
  actionCardDisabled: {
    opacity: 0.5,
  },
  actionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionTextContainer: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#09090b',
  },
  actionTitleDisabled: {
    color: '#a1a1aa',
  },
  actionSubtitle: {
    fontSize: 12,
    color: '#71717a',
    marginTop: 2,
  },
  tabTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#09090b',
  },
  tabSubtitle: {
    fontSize: 13,
    color: '#71717a',
    marginTop: 2,
    marginBottom: 16,
  },
  opQuickRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  opQuickBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    gap: 6,
  },
  opQuickText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  taskSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  taskProgressText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803d',
  },
  taskSubHeader: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 1,
  },
  taskFilterRow: {
    flexDirection: 'row',
    gap: 6,
    marginVertical: 8,
  },
  taskFilterBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#f4f4f5',
  },
  taskFilterBtnActive: {
    backgroundColor: '#09090b',
  },
  taskFilterBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#71717a',
  },
  taskFilterBtnTextActive: {
    color: '#ffffff',
  },
  emptyTasksBox: {
    paddingVertical: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyTasksText: {
    fontSize: 12,
    color: '#71717a',
    textAlign: 'center',
    paddingHorizontal: 16,
    lineHeight: 18,
  },
  taskInstructionsText: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 3,
    lineHeight: 16,
  },
  taskBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  taskBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: '#f4f4f5',
  },
  taskBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#52525b',
  },
  taskListCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    padding: 12,
    marginTop: 6,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  taskCheckbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#d4d4d8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  taskCheckboxActive: {
    backgroundColor: '#15803d',
    borderColor: '#15803d',
  },
  taskTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#09090b',
  },
  taskTitleCompleted: {
    textDecorationLine: 'line-through',
    color: '#a1a1aa',
  },
  taskMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  taskMetaTime: {
    fontSize: 11,
    color: '#a1a1aa',
    fontWeight: '500',
  },
  summaryBox: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginTop: 8,
  },
  summaryItem: {
    alignItems: 'center',
  },
  summaryItemLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#71717a',
    textTransform: 'uppercase',
  },
  summaryItemVal: {
    fontSize: 16,
    fontWeight: '900',
    color: '#09090b',
    marginTop: 2,
  },
  summaryDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#e4e4e7',
  },
  branchGuardBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#dcfce7',
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
  },
  branchGuardText: {
    fontSize: 12,
    color: '#15803d',
    fontWeight: '700',
    flex: 1,
  },
  batchCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    padding: 16,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
  batchCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  batchTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  batchCardName: {
    fontSize: 17,
    fontWeight: '900',
    color: '#09090b',
  },
  batchStatusPill: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  batchStatusPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803d',
    textTransform: 'uppercase',
  },
  batchMetricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#f4f4f5',
  },
  batchMetric: {
    alignItems: 'center',
  },
  batchMetricLabel: {
    fontSize: 11,
    color: '#71717a',
    fontWeight: '600',
  },
  batchMetricVal: {
    fontSize: 15,
    fontWeight: '800',
    color: '#09090b',
    marginTop: 2,
  },
  batchCardActionHint: {
    marginTop: 10,
  },
  batchActionHintText: {
    fontSize: 11,
    color: '#2563eb',
    fontWeight: '700',
    textAlign: 'center',
  },
  micContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 30,
  },
  micPulseRing: {
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: '#fee2e2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  micButton: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#dc2626',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#dc2626',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  voiceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fef3c7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 20,
  },
  voiceBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#b45309',
  },
  voiceInfoBox: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    padding: 18,
    width: '100%',
  },
  voiceInfoTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#09090b',
    marginBottom: 6,
  },
  voiceInfoBody: {
    fontSize: 13,
    color: '#52525b',
    lineHeight: 20,
  },
  sampleQuoteBox: {
    backgroundColor: '#f4f4f5',
    padding: 12,
    borderRadius: 10,
    marginVertical: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#09090b',
  },
  sampleQuoteText: {
    fontSize: 13,
    fontStyle: 'italic',
    color: '#18181b',
    lineHeight: 19,
  },
  subTabBar: {
    flexDirection: 'row',
    backgroundColor: '#f4f4f5',
    padding: 4,
    borderRadius: 12,
    marginBottom: 16,
  },
  subTabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  subTabItemActive: {
    backgroundColor: '#09090b',
  },
  subTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#71717a',
  },
  subTabTextActive: {
    color: '#ffffff',
  },
  settingsCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    padding: 16,
    marginBottom: 14,
  },
  settingsProfileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  settingsAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#09090b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingsWorkerName: {
    fontSize: 18,
    fontWeight: '900',
    color: '#09090b',
  },
  settingsWorkerRole: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803d',
    marginTop: 1,
  },
  settingsWorkerEmail: {
    fontSize: 12,
    color: '#71717a',
    marginTop: 2,
  },
  settingsCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
    marginBottom: 4,
  },
  assignedBranchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#f4f4f5',
    padding: 12,
    borderRadius: 10,
    marginTop: 8,
    marginBottom: 8,
  },
  assignedBranchName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
  },
  assignedBranchId: {
    fontSize: 11,
    color: '#71717a',
  },
  lockedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  lockedBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803d',
  },
  assignedBranchNote: {
    fontSize: 11,
    color: '#71717a',
    lineHeight: 16,
  },
  securityHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 16,
  },
  securityIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#f4f4f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  securitySub: {
    fontSize: 12,
    color: '#71717a',
    lineHeight: 17,
    marginTop: 2,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#3f3f46',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
    marginTop: 10,
  },
  passwordInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 6,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 14,
    color: '#09090b',
  },
  eyeBtn: {
    padding: 6,
  },
  changePasswordBtn: {
    backgroundColor: '#09090b',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  changePasswordBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  btnDisabled: {
    backgroundColor: '#a1a1aa',
  },
  syncNowBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f4f4f5',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 12,
  },
  syncNowBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#09090b',
  },
  signOutBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#fecaca',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 10,
    marginBottom: 20,
  },
  signOutBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#dc2626',
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e4e4e7',
    paddingVertical: 10,
    paddingBottom: Platform.OS === 'ios' ? 24 : 10,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  navLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#a1a1aa',
  },
  navLabelActive: {
    color: '#09090b',
    fontWeight: '800',
  },
});
