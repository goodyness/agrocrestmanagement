import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Modal,
  RefreshControl,
  TextInput,
  Alert,
} from 'react-native';
import {
  ArrowLeft,
  Plus,
  Wheat,
  AlertTriangle,
  Clock,
  CheckCircle2,
  X,
  Building,
  ChevronDown,
  ChevronUp,
  Check,
  ClipboardList,
  Sparkles,
  TrendingDown,
  Info,
} from 'lucide-react-native';
import {
  FeedTrackingData,
  FeedingHistoryItem,
  getFeedTracking,
  recordFeedPurchase,
  recordFeedLog,
  getFarmBranches,
  FarmBranch,
  getBatches,
  BatchItem,
} from '../../api/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { database } from '../../database';
import FlockModel from '../../database/models/Flock';
import DailyFeedLog from '../../database/models/DailyFeedLog';
import Expense from '../../database/models/Expense';
import { networkSyncManager } from '../../sync/networkStatus';

interface FeedTrackingScreenProps {
  token: string;
  onClose: () => void;
  organizationId?: string;
  initialBranches?: FarmBranch[];
  initialBatches?: BatchItem[];
}

export const FeedTrackingScreen: React.FC<FeedTrackingScreenProps> = ({
  token,
  onClose,
  organizationId,
  initialBranches = [],
  initialBatches = [],
}) => {
  const [data, setData] = useState<FeedTrackingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Tabs
  const [activeTab, setActiveTab] = useState<'overview' | 'history' | 'purchases'>('overview');
  const [historyBatchFilter, setHistoryBatchFilter] = useState<string>('');

  // Dropdowns
  const [branches, setBranches] = useState<FarmBranch[]>(initialBranches);
  const [batches, setBatches] = useState<BatchItem[]>(initialBatches);
  const [selectedBranch, setSelectedBranch] = useState<string>('');

  // Slide-in modal (Purchase)
  const [modalVisible, setModalVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [branchDropdownOpen, setBranchDropdownOpen] = useState(false);
  const [batchDropdownOpen, setBatchDropdownOpen] = useState(false);

  // Slide-in modal (Daily Feed Intake Log)
  const [logModalVisible, setLogModalVisible] = useState(false);
  const [savingLog, setSavingLog] = useState(false);
  const [logFlockId, setLogFlockId] = useState('');
  const [logDate, setLogDate] = useState(new Date().toISOString().split('T')[0]);
  const [logBags, setLogBags] = useState('');
  const [logKg, setLogKg] = useState('');
  const [logFeedName, setLogFeedName] = useState('Standard Layer Mash');
  const [logNotes, setLogNotes] = useState('');
  const [logBatchDropdownOpen, setLogBatchDropdownOpen] = useState(false);

  // Form Fields
  const [formBranchId, setFormBranchId] = useState('');
  const [formFlockId, setFormFlockId] = useState('');
  const [formFeedBrand, setFormFeedBrand] = useState('TopFeed Layer Mash');
  const [formUnit, setFormUnit] = useState('bags');
  const [formUnitPrice, setFormUnitPrice] = useState('15600');
  const [formQuantity, setFormQuantity] = useState('4');
  const [formDate, setFormDate] = useState(new Date().toISOString().split('T')[0]);
  const [formNotes, setFormNotes] = useState('');

  const loadInitial = async () => {
    try {
      let branchList = initialBranches.length > 0 ? initialBranches : await getFarmBranches(token).catch(() => []);
      let batchList = initialBatches.length > 0 ? initialBatches : await getBatches(token).catch(() => []);

      // Offline fallback: check AsyncStorage
      if (branchList.length === 0) {
        try {
          const cachedB = await AsyncStorage.getItem('@cached_branches');
          if (cachedB) branchList = JSON.parse(cachedB);
        } catch {}
      }
      if (branchList.length === 0) {
        branchList = [{ id: 'main-branch', name: 'Main Farm Branch', code: 'MAIN', address: 'HQ' } as any];
      }

      if (batchList.length === 0) {
        try {
          const cachedBatches = await AsyncStorage.getItem('@cached_batches');
          if (cachedBatches) batchList = JSON.parse(cachedBatches);
        } catch {}
      }
      if (batchList.length === 0) {
        try {
          const cachedFlocks = await database.get<FlockModel>('flocks').query().fetch();
          if (cachedFlocks.length > 0) {
            batchList = cachedFlocks.map((f) => ({
              id: f.id,
              batch_name: f.batchName,
              farm_id: f.farmId || branchList[0]?.id || 'main-branch',
              species: f.flockType || 'Layers',
              current_count: f.currentCount || 0,
            } as any));
          }
        } catch {}
      }

      setBranches(branchList);
      setBatches(batchList);
      if (branchList.length > 0 && !formBranchId) {
        setFormBranchId(branchList[0].id);
      }
      if (batchList.length > 0 && !formFlockId) {
        setFormFlockId(batchList[0].id);
      }
    } catch (err) {
      console.warn('Failed to load initial branches/batches in feed tracking:', err);
    }
  };

  const loadFeedData = async () => {
    try {
      setLoading(true);
      const res = await getFeedTracking(
        { branchId: selectedBranch || undefined },
        token
      );
      setData(res);
    } catch (err: any) {
      console.warn('Failed to load feed tracking on mobile:', err);
      // Offline fallback: load from local WatermelonDB
      try {
        const [allExpenses, allFeedLogs] = await Promise.all([
          database.get<Expense>('expenses').query().fetch(),
          database.get<DailyFeedLog>('daily_feed_logs').query().fetch(),
        ]);
        const localExpenses = organizationId
          ? allExpenses.filter((e) => !e.organizationId || e.organizationId === organizationId)
          : allExpenses;
        const localFeedLogs = organizationId
          ? allFeedLogs.filter((f) => !f.organizationId || f.organizationId === organizationId)
          : allFeedLogs;
        const feedExpenses = localExpenses.filter(
          (e) => (e.category === 'Feed' || e.category === 'Feed Purchase') &&
            (!selectedBranch || e.farmId === selectedBranch)
        );
        const totalBags = feedExpenses.reduce((acc, e) => acc + (e.quantityUnits || 0), 0);
        const totalSpent = feedExpenses.reduce((acc, e) => acc + (e.amount || 0), 0);

        setData({
          total_bags_purchased: totalBags,
          total_feed_spent: totalSpent,
          active_batches_count: batches.length,
          runout_alerts: [],
          batches_status: batches.map((b) => ({
            flock_id: b.id,
            flock_name: b.batch_name,
            branch_name: branches.find((br) => br.id === b.farm_id)?.name || 'Main Branch',
            species: b.species || b.flock_type || 'Layers',
            current_birds: b.current_count || 0,
            daily_feed_kg: 25,
            price_per_bag: 15600,
            rate_effective_since: null,
            total_feed_spent: totalSpent,
            last_purchase_date: feedExpenses[0]?.expenseDate || null,
            last_purchase_bags: feedExpenses[0]?.quantityUnits || null,
            estimated_days_remaining: 30,
          })),
          recent_feed_expenses: feedExpenses.slice(0, 10).map((e) => ({
            id: e.id,
            purchase_date: e.expenseDate,
            feed_brand: e.feedBrand || 'Standard Mash',
            quantity: e.quantityUnits || 1,
            unit: e.unit || 'bags',
            unit_price: e.pricePerUnit || e.amount,
            total_cost: e.amount,
            flock_name: batches.find((b) => b.id === e.flockId)?.batch_name || 'All Batches',
            branch_name: branches.find((br) => br.id === e.farmId)?.name || 'Main Branch',
          })),
        } as any);
      } catch (localDbErr) {
        console.warn('Failed local feed query:', localDbErr);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadInitial();
  }, []);

  useEffect(() => {
    loadFeedData();
  }, [selectedBranch]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadFeedData();
  };

  const branchBatches = useMemo(() => {
    if (!formBranchId) return batches;
    return batches.filter(
      (b) => b.branch_id === formBranchId || b.farm_id === formBranchId
    );
  }, [batches, formBranchId]);

  useEffect(() => {
    if (branchBatches.length > 0) {
      if (!branchBatches.some((b) => b.id === formFlockId)) {
        setFormFlockId(branchBatches[0].id);
      }
    } else {
      setFormFlockId('');
    }
  }, [formBranchId, branchBatches]);

  const totalCost = useMemo(() => {
    const qty = parseFloat(formQuantity) || 0;
    const price = parseFloat(formUnitPrice) || 0;
    return qty * price;
  }, [formQuantity, formUnitPrice]);

  const handleRecord = async () => {
    if (!formBranchId || !formFlockId) {
      Alert.alert('Required', 'Please select a branch and an assigned batch.');
      return;
    }
    if (!formQuantity || parseFloat(formQuantity) <= 0) {
      Alert.alert('Required', 'Please enter a valid quantity.');
      return;
    }
    if (!formUnitPrice || parseFloat(formUnitPrice) <= 0) {
      Alert.alert('Required', 'Please enter a valid unit price.');
      return;
    }

    try {
      setSubmitting(true);
      await recordFeedPurchase(
        {
          branch_id: formBranchId,
          flock_id: formFlockId,
          feed_brand: formFeedBrand,
          unit_price: parseFloat(formUnitPrice),
          quantity: parseFloat(formQuantity),
          unit: formUnit,
          purchase_date: formDate,
          notes: formNotes || undefined,
        },
        token
      );
      setModalVisible(false);
      setFormNotes('');
      loadFeedData();
    } catch (err: any) {
      // Offline fallback: write directly to WatermelonDB expenses and daily_feed_logs
      try {
        const qty = parseFloat(formQuantity) || 1;
        const price = parseFloat(formUnitPrice) || 0;
        const tot = qty * price;
        const selFlock = batches.find((b) => b.id === formFlockId);
        const orgId = selFlock?.organization_id || '';
        await database.write(async () => {
          await database.get<Expense>('expenses').create((rec) => {
            rec.organizationId = orgId;
            rec.farmId = formBranchId;
            rec.flockId = formFlockId;
            rec.expenseDate = formDate;
            rec.category = 'Feed Purchase';
            rec.amount = tot;
            rec.description = formNotes || `Feed purchase: ${formFeedBrand} (${qty} ${formUnit})`;
            rec.paymentMethod = 'CASH';
            rec.pricePerUnit = price;
            rec.quantityUnits = qty;
            rec.unit = formUnit;
            rec.feedBrand = formFeedBrand;
          });
          await database.get<DailyFeedLog>('daily_feed_logs').create((rec) => {
            rec.organizationId = orgId;
            rec.farmId = formBranchId;
            rec.flockId = formFlockId;
            rec.logDate = formDate;
            rec.feedName = formFeedBrand;
            rec.bagsUsed = formUnit === 'bags' ? qty : 0;
            rec.kgUsed = formUnit === 'kg' ? qty : qty * 25;
            rec.notes = formNotes || undefined;
          });
        });
        networkSyncManager.triggerSync();
        setModalVisible(false);
        setFormNotes('');
        loadFeedData();
        Alert.alert('Saved Offline', 'Feed purchase recorded locally! It will automatically sync to cloud when connected.');
        return;
      } catch (localDbErr) {
        console.error('Failed to save feed locally:', localDbErr);
      }
      Alert.alert('Error', err.message || 'Failed to record feed purchase');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordFeedLog = async () => {
    if (!logFlockId) {
      Alert.alert('Required', 'Please select a batch.');
      return;
    }
    const bags = parseFloat(logBags) || 0;
    const kg = parseFloat(logKg) || 0;
    if (bags <= 0 && kg <= 0) {
      Alert.alert('Required', 'Please enter bags used or total kg fed.');
      return;
    }

    try {
      setSavingLog(true);
      await recordFeedLog(
        {
          flock_id: logFlockId,
          log_date: logDate,
          bags_used: bags,
          kg_used: kg > 0 ? kg : undefined,
          feed_name: logFeedName || undefined,
          notes: logNotes || undefined,
        },
        token
      );
      setLogModalVisible(false);
      setLogBags('');
      setLogKg('');
      setLogNotes('');
      loadFeedData();
      Alert.alert('Success', 'Daily feed intake logged successfully!');
    } catch (err: any) {
      try {
        const selFlock = batches.find((b) => b.id === logFlockId);
        const orgId = selFlock?.organization_id || '';
        const farmId = selFlock?.branch_id || selFlock?.farm_id || '';
        await database.write(async () => {
          await database.get<DailyFeedLog>('daily_feed_logs').create((rec) => {
            rec.organizationId = orgId;
            rec.farmId = farmId;
            rec.flockId = logFlockId;
            rec.logDate = logDate;
            rec.feedName = logFeedName || 'Standard Feed';
            rec.bagsUsed = bags;
            rec.kgUsed = kg > 0 ? kg : bags * 25;
            rec.notes = logNotes || undefined;
          });
        });
        networkSyncManager.triggerSync();
        setLogModalVisible(false);
        setLogBags('');
        setLogKg('');
        setLogNotes('');
        loadFeedData();
        Alert.alert('Saved Offline', 'Daily feed intake logged locally! Will sync when connected.');
      } catch (localDbErr) {
        console.error('Failed to log feed locally:', localDbErr);
        Alert.alert('Error', err.message || 'Failed to record feed log');
      }
    } finally {
      setSavingLog(false);
    }
  };

  const filteredHistory = useMemo(() => {
    if (!data?.feeding_history) return [];
    if (!historyBatchFilter) return data.feeding_history;
    return data.feeding_history.filter((h) => h.flock_id === historyBatchFilter);
  }, [data?.feeding_history, historyBatchFilter]);

  const displayBatches = useMemo(() => {
    if (data?.batches_status && data.batches_status.length > 0) {
      return data.batches_status;
    }
    return batches.map((b) => ({
      flock_id: b.id,
      flock_name: b.batch_name,
      branch_name:
        branches.find((br) => br.id === b.farm_id || br.id === b.branch_id)?.name || 'Main Branch',
      species: b.species || b.flock_type || 'Layers',
      current_birds: b.current_count || 0,
      daily_feed_kg: 0,
      price_per_bag: 15600,
      rate_effective_since: null,
      total_feed_spent: 0,
      last_purchase_date: null,
      last_purchase_bags: null,
      estimated_days_remaining: 999,
    }));
  }, [data?.batches_status, batches, branches]);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
          <ArrowLeft size={22} color="#09090b" />
        </TouchableOpacity>
        <View style={styles.headerTitleWrap}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Wheat size={16} color="#d97706" />
            <Text style={styles.headerTitle}>Feed Tracking</Text>
          </View>
          <Text style={styles.headerSubtitle}>
            Stock Velocity, Feeding History &amp; Purchases
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <TouchableOpacity
            onPress={() => setLogModalVisible(true)}
            style={styles.addOutlineBtn}
          >
            <ClipboardList size={14} color="#09090b" />
            <Text style={styles.addOutlineBtnText}>Log Feed</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setModalVisible(true)}
            style={styles.addBtn}
          >
            <Plus size={14} color="#ffffff" />
            <Text style={styles.addBtnText}>Purchase</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Top Tab Bar Switcher */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          onPress={() => setActiveTab('overview')}
          style={[styles.tabItem, activeTab === 'overview' && styles.tabItemActive]}
        >
          <Text style={[styles.tabText, activeTab === 'overview' && styles.tabTextActive]}>
            Overview &amp; Stock
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTab('history')}
          style={[styles.tabItem, activeTab === 'history' && styles.tabItemActive]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={[styles.tabText, activeTab === 'history' && styles.tabTextActive]}>
              Feeding History
            </Text>
            {data?.feeding_history && data.feeding_history.length > 0 && (
              <View style={styles.tabBadge}>
                <Text style={styles.tabBadgeText}>{data.feeding_history.length}</Text>
              </View>
            )}
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTab('purchases')}
          style={[styles.tabItem, activeTab === 'purchases' && styles.tabItemActive]}
        >
          <Text style={[styles.tabText, activeTab === 'purchases' && styles.tabTextActive]}>
            Purchases
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.contentWrap}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {/* ==================================================== */}
        {/* TAB 1: OVERVIEW & STOCK                              */}
        {/* ==================================================== */}
        {activeTab === 'overview' && (
          <>
            {/* Run-out Alerts */}
            {data?.runout_alerts && data.runout_alerts.length > 0 && (
              <View style={styles.alertsContainer}>
                {data.runout_alerts.map((al, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.alertCard,
                      al.status === 'critical' ? styles.alertCritical : styles.alertWarning,
                    ]}
                  >
                    <AlertTriangle
                      size={18}
                      color={al.status === 'critical' ? '#dc2626' : '#d97706'}
                      style={{ marginTop: 2 }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.alertTitle}>
                        {al.flock_name} &bull;{' '}
                        {al.status === 'critical' ? 'Feed Depletion Imminent' : 'Low Stock Warning'}
                      </Text>
                      <Text style={styles.alertMsg}>{al.message}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}

            {/* 3 Top KPIs */}
            {(() => {
              const totalBags = isNaN(Number(data?.total_bags_purchased)) ? 0 : Number(data?.total_bags_purchased || 0);
              const totalSpent = isNaN(Number(data?.total_feed_spent)) ? 0 : Number(data?.total_feed_spent || 0);
              const activeBatchesCount = isNaN(Number(data?.active_batches_count))
                ? (displayBatches.length || batches.length || 0)
                : Number(data?.active_batches_count || 0);

              return (
                <View style={styles.kpiRow}>
                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>Total Bags</Text>
                    <Text style={styles.kpiValue}>
                      {totalBags.toLocaleString()}
                    </Text>
                    <Text style={styles.kpiSub}>purchased</Text>
                  </View>

                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>Feed Cost</Text>
                    <Text style={styles.kpiValue}>
                      {(() => {
                        if (totalSpent >= 1000000) return `₦${(totalSpent / 1000000).toFixed(1)}m`;
                        if (totalSpent >= 1000) return `₦${Math.round(totalSpent / 1000)}k`;
                        return `₦${Math.round(totalSpent)}`;
                      })()}
                    </Text>
                    <Text style={styles.kpiSub}>spent</Text>
                  </View>

                  <View style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>Batches</Text>
                    <Text style={styles.kpiValue}>
                      {activeBatchesCount}
                    </Text>
                    <Text style={styles.kpiSub}>tracked</Text>
                  </View>
                </View>
              );
            })()}

            {/* Batch Feed Velocity Cards */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Batch Feed Velocity</Text>
              <Text style={styles.sectionSub}>Daily intake vs days of stock left</Text>
            </View>

            {loading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="small" color="#09090b" />
                <Text style={styles.loadingText}>Calculating feed intelligence...</Text>
              </View>
            ) : displayBatches.length === 0 ? (
              <View style={styles.centerBox}>
                <Text style={styles.emptyText}>No active batches found.</Text>
              </View>
            ) : (
              displayBatches.map((b) => {
                const days = b.estimated_days_remaining;
                const isCritical = days <= 2;
                const isWarning = days > 2 && days <= 5;

                return (
                  <View key={b.flock_id} style={styles.batchCard}>
                    <View style={styles.batchHeader}>
                      <View>
                        <Text style={styles.batchName}>{b.flock_name}</Text>
                        <Text style={styles.batchSub}>
                          {b.species} &bull; {Number(b.current_birds || 0).toLocaleString()} birds
                        </Text>
                      </View>

                      {b.daily_feed_kg <= 0 ? (
                        <View style={styles.statusBadgeGrey}>
                          <Text style={styles.statusTextGrey}>No rate set</Text>
                        </View>
                      ) : isCritical ? (
                        <View style={styles.statusBadgeRed}>
                          <AlertTriangle size={12} color="#dc2626" />
                          <Text style={styles.statusTextRed}>
                            {days <= 0 ? 'Exhausted' : `${days}d left`}
                          </Text>
                        </View>
                      ) : isWarning ? (
                        <View style={styles.statusBadgeAmber}>
                          <Clock size={12} color="#d97706" />
                          <Text style={styles.statusTextAmber}>{days}d left</Text>
                        </View>
                      ) : (
                        <View style={styles.statusBadgeGreen}>
                          <CheckCircle2 size={12} color="#16a34a" />
                          <Text style={styles.statusTextGreen}>{days}d stock</Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.batchStatsRow}>
                      <View style={styles.batchStatCol}>
                        <Text style={styles.statLabel}>Daily Intake</Text>
                        <Text style={styles.statVal}>
                          {b.daily_feed_kg > 0 ? `${b.daily_feed_kg} kg/day` : '-'}
                        </Text>
                      </View>
                      <View style={styles.batchStatCol}>
                        <Text style={styles.statLabel}>Price/Bag</Text>
                        <Text style={styles.statVal}>
                          {Number(b.price_per_bag || 0) > 0 ? `₦${Number(b.price_per_bag || 0).toLocaleString()}` : '-'}
                        </Text>
                      </View>
                      <View style={styles.batchStatCol}>
                        <Text style={styles.statLabel}>Total Spent</Text>
                        <Text style={styles.statVal}>
                          ₦{Number(b.total_feed_spent || 0).toLocaleString()}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </>
        )}

        {/* ==================================================== */}
        {/* TAB 2: INTELLIGENT FEEDING HISTORY                   */}
        {/* ==================================================== */}
        {activeTab === 'history' && (
          <View style={{ gap: 12 }}>
            {/* Feeding Summary Metric Card */}
            {data?.feeding_summary && (
              <View style={styles.historySummaryCard}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                  <Sparkles size={16} color="#4f46e5" />
                  <Text style={styles.historySummaryTitle}>30-Day Intake Intelligence</Text>
                </View>
                <View style={styles.historySummaryGrid}>
                  <View style={styles.historySummaryItem}>
                    <Text style={styles.historySummaryLabel}>Total Consumed</Text>
                    <Text style={styles.historySummaryVal}>{data.feeding_summary.total_kg_fed.toLocaleString()} kg</Text>
                    <Text style={styles.historySummarySub}>≈ {data.feeding_summary.total_bags_fed} bags</Text>
                  </View>
                  <View style={styles.historySummaryItem}>
                    <Text style={styles.historySummaryLabel}>Average Intake</Text>
                    <Text style={styles.historySummaryVal}>{data.feeding_summary.avg_g_per_bird}g</Text>
                    <Text style={styles.historySummarySub}>Target: ~{data.feeding_summary.avg_target_g}g</Text>
                  </View>
                  <View style={styles.historySummaryItem}>
                    <Text style={styles.historySummaryLabel}>Compliance</Text>
                    <Text style={[styles.historySummaryVal, { color: '#16a34a' }]}>
                      {data.feeding_summary.compliance_rate_pct}%
                    </Text>
                    <Text style={styles.historySummarySub}>{data.feeding_summary.optimal_days} optimal days</Text>
                  </View>
                </View>
              </View>
            )}

            {/* Batch Filter Chips */}
            <View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
                <TouchableOpacity
                  onPress={() => setHistoryBatchFilter('')}
                  style={[
                    styles.chip,
                    !historyBatchFilter && styles.chipActive,
                  ]}
                >
                  <Text style={[styles.chipText, !historyBatchFilter && styles.chipTextActive]}>
                    All Batches
                  </Text>
                </TouchableOpacity>
                {batches.map((b) => (
                  <TouchableOpacity
                    key={b.id}
                    onPress={() => setHistoryBatchFilter(b.id)}
                    style={[
                      styles.chip,
                      historyBatchFilter === b.id && styles.chipActive,
                    ]}
                  >
                    <Text style={[styles.chipText, historyBatchFilter === b.id && styles.chipTextActive]}>
                      {b.batch_name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Quick Action Button */}
            <TouchableOpacity
              onPress={() => setLogModalVisible(true)}
              style={styles.quickLogBanner}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ClipboardList size={18} color="#d97706" />
                <View>
                  <Text style={styles.quickLogTitle}>Log Today's Feed Intake</Text>
                  <Text style={styles.quickLogSub}>Record weighed bags or kg consumed</Text>
                </View>
              </View>
              <Text style={styles.quickLogAction}>+ Log Intake</Text>
            </TouchableOpacity>

            {/* History Cards List */}
            {filteredHistory.length === 0 ? (
              <View style={styles.centerBox}>
                <Text style={styles.emptyText}>
                  No feeding history entries recorded yet. Set daily feed rates on batch details or tap '+ Log Feed' above.
                </Text>
              </View>
            ) : (
              filteredHistory.map((h) => {
                const isOptimal = h.status === 'optimal';
                const isUnderfed = h.status === 'underfed';
                const isSevere = h.status === 'severe_underfed';

                return (
                  <View key={h.id} style={styles.historyCard}>
                    {/* Header */}
                    <View style={styles.historyCardHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.historyBatchTitle}>{h.batch_name}</Text>
                        <Text style={styles.historyMetaText}>
                          {h.display_date} &bull; {h.farm_name} &bull; {h.age_weeks}wks
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusBadge,
                          isOptimal
                            ? styles.badgeOptimal
                            : isSevere
                            ? styles.badgeSevere
                            : isUnderfed
                            ? styles.badgeUnderfed
                            : styles.badgeOverfed,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,
                            isOptimal
                              ? styles.badgeOptimalText
                              : isSevere
                              ? styles.badgeSevereText
                              : isUnderfed
                              ? styles.badgeUnderfedText
                              : styles.badgeOverfedText,
                          ]}
                        >
                          {isOptimal
                            ? `${h.variance_pct > 0 ? `+${h.variance_pct}%` : `${h.variance_pct}%`} (Optimal)`
                            : isSevere
                            ? `${h.variance_pct}% (Severe Deficit)`
                            : isUnderfed
                            ? `${h.variance_pct}% (Underfed)`
                            : `+${h.variance_pct}% (Overfed)`}
                        </Text>
                      </View>
                    </View>

                    {/* Metric Row */}
                    <View style={styles.historyMetricsRow}>
                      <View style={styles.historyMetricItem}>
                        <Text style={styles.historyMetricLabel}>Intake / Bird</Text>
                        <Text style={styles.historyMetricValue}>{h.actual_g_per_bird}g</Text>
                        <Text style={styles.historyMetricSub}>Target: {h.target_g_per_bird}g</Text>
                      </View>
                      <View style={styles.historyMetricItem}>
                        <Text style={styles.historyMetricLabel}>Total Fed</Text>
                        <Text style={styles.historyMetricValue}>{h.feed_kg} kg</Text>
                        <Text style={styles.historyMetricSub}>{h.bags_used} bag(s)</Text>
                      </View>
                      <View style={styles.historyMetricItem}>
                        <Text style={styles.historyMetricLabel}>Feed Cost</Text>
                        <Text style={styles.historyMetricValue}>₦{Math.round(h.feed_cost).toLocaleString()}</Text>
                        <Text style={styles.historyMetricSub}>
                          {h.source === 'manual_log' ? 'Manual log' : 'Scheduled'}
                        </Text>
                      </View>
                    </View>

                    {/* Clinical Advice Box */}
                    <View
                      style={[
                        styles.adviceBox,
                        isOptimal
                          ? styles.adviceOptimal
                          : isSevere
                          ? styles.adviceSevere
                          : isUnderfed
                          ? styles.adviceUnderfed
                          : styles.adviceOverfed,
                      ]}
                    >
                      <Text style={styles.adviceText}>{h.clinical_advice}</Text>
                    </View>

                    {/* Egg Correlation & FCR if logged */}
                    {h.eggs_count > 0 && (
                      <View style={styles.eggCorrelationRow}>
                        <Text style={styles.eggCorrelationText}>
                          🥚 {h.crates_count} crates ({h.lay_rate_pct}% lay rate) &bull; {h.fcr ? `FCR: ${h.fcr}` : 'Optimal conversion'}
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* ==================================================== */}
        {/* TAB 3: PURCHASES LEDGER                              */}
        {/* ==================================================== */}
        {activeTab === 'purchases' && (
          <>
            <View style={[styles.sectionHeader, { marginTop: 0 }]}>
              <Text style={styles.sectionTitle}>Feed Purchase Ledger</Text>
              <Text style={styles.sectionSub}>Canonical purchases linked to batches</Text>
            </View>

            {!data?.recent_feed_expenses || data.recent_feed_expenses.length === 0 ? (
              <View style={styles.centerBox}>
                <Text style={styles.emptyText}>No feed purchases recorded yet.</Text>
              </View>
            ) : (
              data.recent_feed_expenses.map((item) => (
                <View key={item.id} style={styles.ledgerCard}>
                  <View style={styles.ledgerTop}>
                    <View>
                      <Text style={styles.ledgerBatch}>{item.flock_name || 'General'}</Text>
                      <Text style={styles.ledgerBrand}>
                        {item.feed_brand || 'Feed'} &bull; {item.quantity_units || 0} {item.unit || 'bags'}
                      </Text>
                    </View>
                    <Text style={styles.ledgerAmount}>₦{Number(item.amount || 0).toLocaleString()}</Text>
                  </View>
                  <View style={styles.ledgerBottom}>
                    <Text style={styles.ledgerDate}>{item.expense_date}</Text>
                    <Text style={styles.ledgerPrice}>
                      @ ₦{Number(item.price_per_unit || 0).toLocaleString()}/{item.unit || 'bags'}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>

      {/* Slide-in Record Purchase Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            {/* Sheet Header */}
            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetTitle}>Record Feed Purchase</Text>
                <Text style={styles.sheetSub}>
                  Auto-logs to batch expense & stock velocity
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.sheetCloseBtn}
              >
                <X size={20} color="#09090b" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.sheetBody}
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets={true}
              contentContainerStyle={{ paddingBottom: 30 }}
            >
              {/* Branch Dropdown */}
              <View style={{ marginBottom: 14 }}>
                <Text style={styles.inputLabel}>Branch *</Text>
                <TouchableOpacity
                  style={[styles.dropdownBtn, branchDropdownOpen && styles.dropdownBtnOpen]}
                  onPress={() => {
                    setBranchDropdownOpen(!branchDropdownOpen);
                    setBatchDropdownOpen(false);
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={styles.dropdownBtnText}>
                    {branches.find((b) => b.id === formBranchId)?.name || 'Select Farm Branch'}
                  </Text>
                  {branchDropdownOpen ? (
                    <ChevronUp size={18} color="#09090b" />
                  ) : (
                    <ChevronDown size={18} color="#71717a" />
                  )}
                </TouchableOpacity>

                {branchDropdownOpen && (
                  <View style={styles.dropdownMenu}>
                    {branches.map((b) => {
                      const isSel = formBranchId === b.id;
                      return (
                        <TouchableOpacity
                          key={b.id}
                          style={[styles.dropdownOption, isSel && styles.dropdownOptionActive]}
                          onPress={() => {
                            setFormBranchId(b.id);
                            setBranchDropdownOpen(false);
                          }}
                        >
                          <Text
                            style={[
                              styles.dropdownOptionText,
                              isSel && styles.dropdownOptionTextActive,
                            ]}
                          >
                            {b.name}
                          </Text>
                          {isSel && <Check size={16} color="#09090b" />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>

              {/* Batch Assignment Dropdown */}
              <View style={{ marginBottom: 14 }}>
                <Text style={styles.inputLabel}>Assign to Batch *</Text>
                <TouchableOpacity
                  style={[styles.dropdownBtn, batchDropdownOpen && styles.dropdownBtnOpen]}
                  onPress={() => {
                    setBatchDropdownOpen(!batchDropdownOpen);
                    setBranchDropdownOpen(false);
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={styles.dropdownBtnText}>
                    {(() => {
                      const sel = branchBatches.find((b) => b.id === formFlockId);
                      return sel
                        ? `${sel.batch_name || (sel as any).name} (${sel.species})`
                        : 'Select Assigned Batch';
                    })()}
                  </Text>
                  {batchDropdownOpen ? (
                    <ChevronUp size={18} color="#09090b" />
                  ) : (
                    <ChevronDown size={18} color="#71717a" />
                  )}
                </TouchableOpacity>

                {batchDropdownOpen && (
                  <View style={styles.dropdownMenu}>
                    {branchBatches.length === 0 ? (
                      <View style={{ padding: 12 }}>
                        <Text style={{ fontSize: 12, color: '#a1a1aa' }}>
                          No batches found for this branch.
                        </Text>
                      </View>
                    ) : (
                      branchBatches.map((b) => {
                        const isSel = formFlockId === b.id;
                        return (
                          <TouchableOpacity
                            key={b.id}
                            style={[styles.dropdownOption, isSel && styles.dropdownOptionActive]}
                            onPress={() => {
                              setFormFlockId(b.id);
                              setBatchDropdownOpen(false);
                            }}
                          >
                            <View>
                              <Text
                                style={[
                                  styles.dropdownOptionText,
                                  isSel && styles.dropdownOptionTextActive,
                                ]}
                              >
                                {b.batch_name || (b as any).name}
                              </Text>
                              <Text style={styles.dropdownOptionSub}>
                                {b.species} &bull; {b.current_birds ?? b.current_count ?? b.initial_count} birds
                              </Text>
                            </View>
                            {isSel && <Check size={16} color="#09090b" />}
                          </TouchableOpacity>
                        );
                      })
                    )}
                  </View>
                )}
              </View>

              {/* Feed Brand */}
              <View style={{ marginBottom: 12 }}>
                <Text style={styles.inputLabel}>Feed Brand / Name *</Text>
                <TextInput
                  style={styles.textInput}
                  value={formFeedBrand}
                  onChangeText={setFormFeedBrand}
                  placeholder="e.g. TopFeed Layer Mash 25kg"
                />
              </View>

              {/* Unit, Qty, Unit Price */}
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Unit</Text>
                  <View style={{ flexDirection: 'row', gap: 4 }}>
                    {['bags', 'kg'].map((u) => (
                      <TouchableOpacity
                        key={u}
                        onPress={() => setFormUnit(u)}
                        style={[
                          styles.unitBtn,
                          formUnit === u && styles.unitBtnActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.unitBtnText,
                            formUnit === u && styles.unitBtnTextActive,
                          ]}
                        >
                          {u}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Quantity *</Text>
                  <TextInput
                    style={styles.textInput}
                    keyboardType="numeric"
                    value={formQuantity}
                    onChangeText={setFormQuantity}
                    placeholder="4"
                  />
                </View>

                <View style={{ flex: 1.2 }}>
                  <Text style={styles.inputLabel}>Price/{formUnit} (₦) *</Text>
                  <TextInput
                    style={styles.textInput}
                    keyboardType="numeric"
                    value={formUnitPrice}
                    onChangeText={setFormUnitPrice}
                    placeholder="15600"
                  />
                </View>
              </View>

              {/* Total preview */}
              <View style={styles.totalBox}>
                <Text style={styles.totalBoxLabel}>Total Feed Cost:</Text>
                <Text style={styles.totalBoxVal}>₦{totalCost.toLocaleString()}</Text>
              </View>

              {/* Date */}
              <View style={{ marginBottom: 12 }}>
                <Text style={styles.inputLabel}>Purchase Date *</Text>
                <TextInput
                  style={styles.textInput}
                  value={formDate}
                  onChangeText={setFormDate}
                  placeholder="YYYY-MM-DD"
                />
              </View>

              {/* Notes */}
              <View style={{ marginBottom: 16 }}>
                <Text style={styles.inputLabel}>Notes</Text>
                <TextInput
                  style={styles.textInput}
                  value={formNotes}
                  onChangeText={setFormNotes}
                  placeholder="Optional delivery details or supplier name"
                />
              </View>
            </ScrollView>

            {/* Sheet Footer */}
            <View style={styles.sheetFooter}>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleRecord}
                disabled={submitting}
                style={styles.submitBtn}
              >
                <Text style={styles.submitBtnText}>
                  {submitting ? 'Recording...' : 'Record Purchase'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Slide-in Log Daily Intake Modal */}
      <Modal
        visible={logModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setLogModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetTitle}>Log Daily Feed Intake</Text>
                <Text style={styles.sheetSub}>Record weighed consumption per batch</Text>
              </View>
              <TouchableOpacity
                onPress={() => setLogModalVisible(false)}
                style={styles.sheetCloseBtn}
              >
                <X size={18} color="#71717a" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.sheetBody} contentContainerStyle={{ paddingBottom: 20 }}>
              {/* Batch selection */}
              <View style={{ marginBottom: 12 }}>
                <Text style={styles.inputLabel}>Select Batch *</Text>
                <TouchableOpacity
                  onPress={() => setLogBatchDropdownOpen(!logBatchDropdownOpen)}
                  style={styles.dropdownBtn}
                >
                  <Text style={styles.dropdownBtnText}>
                    {batches.find((b) => b.id === logFlockId)?.batch_name || 'Select Batch...'}
                  </Text>
                  {logBatchDropdownOpen ? (
                    <ChevronUp size={16} color="#71717a" />
                  ) : (
                    <ChevronDown size={16} color="#71717a" />
                  )}
                </TouchableOpacity>

                {logBatchDropdownOpen && (
                  <View style={styles.dropdownList}>
                    {batches.map((b) => (
                      <TouchableOpacity
                        key={b.id}
                        onPress={() => {
                          setLogFlockId(b.id);
                          setLogBatchDropdownOpen(false);
                        }}
                        style={[
                          styles.dropdownItem,
                          logFlockId === b.id && styles.dropdownItemActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.dropdownItemText,
                            logFlockId === b.id && styles.dropdownItemTextActive,
                          ]}
                        >
                          {b.batch_name} ({b.current_count?.toLocaleString()} birds)
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              {/* Date */}
              <View style={{ marginBottom: 12 }}>
                <Text style={styles.inputLabel}>Date *</Text>
                <TextInput
                  style={styles.textInput}
                  value={logDate}
                  onChangeText={setLogDate}
                  placeholder="YYYY-MM-DD"
                />
              </View>

              {/* Bags and Kg */}
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Bags Fed</Text>
                  <TextInput
                    style={styles.textInput}
                    keyboardType="numeric"
                    value={logBags}
                    onChangeText={(v) => {
                      setLogBags(v);
                      if (v) setLogKg((parseFloat(v) * 25).toString());
                    }}
                    placeholder="e.g. 2.4"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Or Total Kg Fed</Text>
                  <TextInput
                    style={styles.textInput}
                    keyboardType="numeric"
                    value={logKg}
                    onChangeText={(v) => {
                      setLogKg(v);
                      if (v) setLogBags((parseFloat(v) / 25).toFixed(2));
                    }}
                    placeholder="e.g. 60"
                  />
                </View>
              </View>

              {/* Feed Name */}
              <View style={{ marginBottom: 12 }}>
                <Text style={styles.inputLabel}>Feed Brand / Formula</Text>
                <TextInput
                  style={styles.textInput}
                  value={logFeedName}
                  onChangeText={setLogFeedName}
                  placeholder="e.g. Layer Mash Phase 1"
                />
              </View>

              {/* Notes */}
              <View style={{ marginBottom: 12 }}>
                <Text style={styles.inputLabel}>Notes</Text>
                <TextInput
                  style={styles.textInput}
                  value={logNotes}
                  onChangeText={setLogNotes}
                  placeholder="Intake observation, appetite, spillage..."
                />
              </View>
            </ScrollView>

            <View style={styles.sheetFooter}>
              <TouchableOpacity
                onPress={() => setLogModalVisible(false)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleRecordFeedLog}
                disabled={savingLog}
                style={[styles.submitBtn, { backgroundColor: '#d97706' }]}
              >
                <Text style={styles.submitBtnText}>
                  {savingLog ? 'Saving Log...' : 'Record Intake'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  iconBtn: {
    padding: 6,
  },
  headerTitleWrap: {
    flex: 1,
    marginLeft: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#09090b',
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 1,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#09090b',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  addBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  contentWrap: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 12,
  },
  alertsContainer: {
    gap: 8,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  alertCritical: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  alertWarning: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  alertTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#09090b',
  },
  alertMsg: {
    fontSize: 11,
    color: '#52525b',
    marginTop: 2,
    lineHeight: 15,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#fafafa',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e4e4e7',
  },
  kpiLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#71717a',
    textTransform: 'uppercase',
  },
  kpiValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#09090b',
    marginTop: 2,
  },
  kpiSub: {
    fontSize: 9,
    color: '#a1a1aa',
    marginTop: 1,
  },
  sectionHeader: {
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#09090b',
  },
  sectionSub: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 1,
  },
  centerBox: {
    paddingVertical: 30,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 12,
    color: '#71717a',
    marginTop: 6,
  },
  emptyText: {
    fontSize: 12,
    color: '#a1a1aa',
  },
  batchCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    padding: 14,
  },
  batchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  batchName: {
    fontSize: 14,
    fontWeight: '900',
    color: '#09090b',
  },
  batchSub: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 1,
  },
  statusBadgeRed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fee2e2',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusTextRed: {
    fontSize: 10,
    fontWeight: '800',
    color: '#dc2626',
  },
  statusBadgeAmber: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusTextAmber: {
    fontSize: 10,
    fontWeight: '800',
    color: '#d97706',
  },
  statusBadgeGreen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusTextGreen: {
    fontSize: 10,
    fontWeight: '800',
    color: '#16a34a',
  },
  statusBadgeGrey: {
    backgroundColor: '#f4f4f5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusTextGrey: {
    fontSize: 10,
    color: '#71717a',
  },
  batchStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f4f4f5',
  },
  batchStatCol: {
    flex: 1,
  },
  statLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#71717a',
    textTransform: 'uppercase',
  },
  statVal: {
    fontSize: 12,
    fontWeight: '800',
    color: '#09090b',
    marginTop: 2,
  },
  ledgerCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 10,
    padding: 12,
  },
  ledgerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ledgerBatch: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
  },
  ledgerBrand: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 1,
  },
  ledgerAmount: {
    fontSize: 14,
    fontWeight: '900',
    color: '#09090b',
  },
  ledgerBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#f4f4f5',
  },
  ledgerDate: {
    fontSize: 10,
    color: '#a1a1aa',
  },
  ledgerPrice: {
    fontSize: 10,
    color: '#71717a',
  },
  // Modal Sheet
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
    paddingBottom: 20,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#09090b',
  },
  sheetSub: {
    fontSize: 11,
    color: '#71717a',
  },
  sheetCloseBtn: {
    padding: 4,
  },
  sheetBody: {
    padding: 16,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#3f3f46',
    marginBottom: 4,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: '#09090b',
    backgroundColor: '#ffffff',
  },
  modalCatChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#f4f4f5',
    borderWidth: 1,
    borderColor: '#e4e4e7',
  },
  modalCatChipActive: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  modalCatChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#3f3f46',
  },
  modalCatChipTextActive: {
    color: '#ffffff',
  },
  unitBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: '#ffffff',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e4e4e7',
  },
  unitBtnActive: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  unitBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#3f3f46',
    textTransform: 'uppercase',
  },
  unitBtnTextActive: {
    color: '#ffffff',
  },
  totalBox: {
    backgroundColor: '#fefce8',
    borderColor: '#fef08a',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  totalBoxLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400e',
  },
  totalBoxVal: {
    fontSize: 15,
    fontWeight: '900',
    color: '#92400e',
  },
  sheetFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f4f4f5',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: '#f4f4f5',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#52525b',
  },
  submitBtn: {
    flex: 2,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: '#09090b',
  },
  submitBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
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
    fontSize: 13,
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
    elevation: 3,
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  dropdownOptionActive: {
    backgroundColor: '#f4f4f5',
  },
  dropdownOptionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#27272a',
  },
  dropdownOptionTextActive: {
    fontWeight: '800',
    color: '#09090b',
  },
  dropdownOptionSub: {
    fontSize: 10,
    color: '#71717a',
    marginTop: 2,
  },
  // Tab bar styles
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
  },
  tabItem: {
    paddingVertical: 12,
    marginRight: 20,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tabItemActive: {
    borderBottomColor: '#09090b',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#71717a',
  },
  tabTextActive: {
    color: '#09090b',
    fontWeight: '800',
  },
  tabBadge: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  tabBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#92400e',
  },
  addOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addOutlineBtnText: {
    color: '#09090b',
    fontSize: 11,
    fontWeight: '700',
  },
  // History tab styles
  historySummaryCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  historySummaryTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1e293b',
  },
  historySummaryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  historySummaryItem: {
    flex: 1,
  },
  historySummaryLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
  },
  historySummaryVal: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0f172a',
    marginTop: 2,
  },
  historySummarySub: {
    fontSize: 9,
    color: '#94a3b8',
    marginTop: 1,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#f4f4f5',
    borderWidth: 1,
    borderColor: '#e4e4e7',
  },
  chipActive: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  chipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#52525b',
  },
  chipTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  quickLogBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: '#fffbeb',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  quickLogTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400e',
  },
  quickLogSub: {
    fontSize: 10,
    color: '#b45309',
  },
  quickLogAction: {
    fontSize: 11,
    fontWeight: '800',
    color: '#d97706',
  },
  historyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    padding: 14,
    gap: 10,
  },
  historyCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  historyBatchTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#09090b',
  },
  historyMetaText: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  badgeOptimal: {
    backgroundColor: '#dcfce7',
  },
  badgeOptimalText: {
    color: '#166534',
  },
  badgeSevere: {
    backgroundColor: '#fee2e2',
  },
  badgeSevereText: {
    color: '#991b1b',
  },
  badgeUnderfed: {
    backgroundColor: '#fef3c7',
  },
  badgeUnderfedText: {
    color: '#92400e',
  },
  badgeOverfed: {
    backgroundColor: '#dbeafe',
  },
  badgeOverfedText: {
    color: '#1e40af',
  },
  historyMetricsRow: {
    flexDirection: 'row',
    backgroundColor: '#fafafa',
    borderRadius: 10,
    padding: 10,
    justifyContent: 'space-between',
  },
  historyMetricItem: {
    flex: 1,
  },
  historyMetricLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#71717a',
    textTransform: 'uppercase',
  },
  historyMetricValue: {
    fontSize: 14,
    fontWeight: '900',
    color: '#09090b',
    marginTop: 2,
  },
  historyMetricSub: {
    fontSize: 9,
    color: '#a1a1aa',
    marginTop: 1,
  },
  adviceBox: {
    padding: 10,
    borderRadius: 8,
    borderLeftWidth: 3,
  },
  adviceOptimal: {
    backgroundColor: '#f0fdf4',
    borderLeftColor: '#22c55e',
  },
  adviceSevere: {
    backgroundColor: '#fef2f2',
    borderLeftColor: '#ef4444',
  },
  adviceUnderfed: {
    backgroundColor: '#fffbeb',
    borderLeftColor: '#f59e0b',
  },
  adviceOverfed: {
    backgroundColor: '#eff6ff',
    borderLeftColor: '#3b82f6',
  },
  adviceText: {
    fontSize: 11,
    color: '#3f3f46',
    lineHeight: 15,
  },
  eggCorrelationRow: {
    backgroundColor: '#f4f4f5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  eggCorrelationText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#27272a',
  },
  dropdownList: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 8,
    marginTop: 4,
    maxHeight: 180,
  },
  dropdownItem: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  dropdownItemActive: {
    backgroundColor: '#f4f4f5',
  },
  dropdownItemText: {
    fontSize: 12,
    color: '#27272a',
  },
  dropdownItemTextActive: {
    fontWeight: '700',
    color: '#09090b',
  },
});

export default FeedTrackingScreen;
