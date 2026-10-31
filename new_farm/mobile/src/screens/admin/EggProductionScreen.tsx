import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Modal,
  RefreshControl,
  Alert,
} from 'react-native';
import {
  ArrowLeft,
  Plus,
  Egg,
  Search,
  X,
  Building,
  Layers,
  ChevronDown,
  ChevronUp,
  Check,
  Calendar,
  AlertTriangle,
  Zap,
  Trash2,
  Copy,
} from 'lucide-react-native';
import {
  GlobalProductionData,
  EggProductionItem,
  getGlobalProduction,
  recordEggProduction,
  recordBulkEggProduction,
  getMissingEggProductionDates,
  FarmBranch,
  getFarmBranches,
  BatchItem,
  getBatches,
  loadAuthSession,
} from '../../api/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { database } from '../../database';
import FlockModel from '../../database/models/Flock';
import DailyEggLog from '../../database/models/DailyEggLog';
import { networkSyncManager } from '../../sync/networkStatus';

interface EggProductionScreenProps {
  token: string;
  onClose: () => void;
  organizationId?: string;
  initialBranches?: FarmBranch[];
  initialBatches?: BatchItem[];
}

export const EggProductionScreen: React.FC<EggProductionScreenProps> = ({
  token,
  onClose,
  organizationId: propOrgId,
  initialBranches = [],
  initialBatches = [],
}) => {
  const [data, setData] = useState<GlobalProductionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentOrgId, setCurrentOrgId] = useState<string>(propOrgId || '');

  // Dropdowns
  const [branches, setBranches] = useState<FarmBranch[]>([]);
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<string>('');

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [branchDropdownOpen, setBranchDropdownOpen] = useState(false);
  const [batchDropdownOpen, setBatchDropdownOpen] = useState(false);

  // Form Fields
  const [formBranchId, setFormBranchId] = useState('');
  const [formFlockId, setFormFlockId] = useState('');
  const [formDate, setFormDate] = useState(new Date().toISOString().split('T')[0]);
  const [formCrates, setFormCrates] = useState('');
  const [formPieces, setFormPieces] = useState('');
  const [formCracked, setFormCracked] = useState('');
  const [formCrackReason, setFormCrackReason] = useState('Cage Belt / Friction');
  const [formNotes, setFormNotes] = useState('');

  // Bulk Production Modal State
  const [bulkModalVisible, setBulkModalVisible] = useState(false);
  const [bulkBranchId, setBulkBranchId] = useState('');
  const [bulkFlockId, setBulkFlockId] = useState('');
  const [bulkEntries, setBulkEntries] = useState<
    Array<{
      id: string;
      date: string;
      crates: string;
      pieces: string;
      cracked: string;
      notes: string;
    }>
  >([]);
  const [loadingMissing, setLoadingMissing] = useState(false);
  const [submittingBulk, setSubmittingBulk] = useState(false);
  const [bulkBranchDropdownOpen, setBulkBranchDropdownOpen] = useState(false);
  const [bulkBatchDropdownOpen, setBulkBatchDropdownOpen] = useState(false);

  const loadInitial = async () => {
    try {
      if (!currentOrgId) {
        const sess = await loadAuthSession();
        if (sess?.organization_id) setCurrentOrgId(sess.organization_id);
      }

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
              organization_id: f.organizationId,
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
      console.warn('Failed to load initial branches/batches in egg production:', err);
    }
  };

  const loadProductionFromLocal = async () => {
    try {
      const allLogs = await database.get<DailyEggLog>('daily_egg_logs').query().fetch();
      // Scoped tenant isolation
      const orgLogs = currentOrgId
        ? allLogs.filter((l) => !l.organizationId || l.organizationId === currentOrgId)
        : allLogs;
      const filtered = selectedBranch
        ? orgLogs.filter((l) => l.farmId === selectedBranch)
        : orgLogs;

      // Sort newest first
      filtered.sort((a, b) => {
        if (b.logDate !== a.logDate) return b.logDate.localeCompare(a.logDate);
        const bTime = b.createdAt ? b.createdAt.getTime() : 0;
        const aTime = a.createdAt ? a.createdAt.getTime() : 0;
        return bTime - aTime;
      });

      const todayStr = new Date().toISOString().slice(0, 10);
      const mappedLogs: EggProductionItem[] = filtered.map((l) => ({
        id: l.id,
        farm_id: l.farmId,
        farm_name: branches.find((br) => br.id === l.farmId)?.name || 'Main Branch',
        flock_id: l.flockId,
        flock_name: batches.find((b) => b.id === l.flockId)?.batch_name || 'Assigned Batch',
        log_date: l.logDate,
        crates_count: l.cratesCount,
        single_eggs_count: l.singleEggsCount,
        cracked_eggs: l.crackedEggs,
        good_eggs: l.goodEggs,
        total_eggs: l.totalEggs,
        notes: l.notes || null,
        created_at: l.createdAt ? l.createdAt.toISOString() : new Date().toISOString(),
        is_offline: (l as any)._raw?._status !== 'synced',
      }));

      const todayLogs = filtered.filter((l) => l.logDate === todayStr);
      const todayCrates = todayLogs.reduce((acc, l) => acc + l.cratesCount, 0);
      const todayPieces = todayLogs.reduce((acc, l) => acc + l.singleEggsCount, 0);
      const todayCracked = todayLogs.reduce((acc, l) => acc + l.crackedEggs, 0);
      const todayEggs = todayLogs.reduce((acc, l) => acc + l.totalEggs, 0);
      const totalEggsAll = filtered.reduce((acc, l) => acc + l.totalEggs, 0);
      const totalCratesAll = filtered.reduce((acc, l) => acc + l.cratesCount, 0);
      const totalCrackedAll = filtered.reduce((acc, l) => acc + l.crackedEggs, 0);
      const activeBirds = batches.reduce((acc, b) => acc + (b.current_count || 0), 0);
      const overallLayRate = activeBirds > 0 ? (todayEggs / activeBirds) * 100 : 0;

      setData({
        summary: {
          total_crates_today: todayCrates,
          total_pieces_today: todayPieces,
          total_cracked_today: todayCracked,
          total_eggs_today: todayEggs,
          total_eggs_collected: totalEggsAll,
          total_crates_collected: totalCratesAll,
          total_cracked_collected: totalCrackedAll,
          total_valuation: totalCratesAll * 3800,
          overall_lay_rate_pct: Math.min(100, Math.round(overallLayRate * 10) / 10),
          active_layers_count: activeBirds,
          total_records_count: filtered.length,
        },
        records: mappedLogs,
      });
    } catch (dbErr) {
      console.warn('Failed to load local egg logs from WatermelonDB:', dbErr);
    }
  };

  const loadProduction = async () => {
    try {
      setLoading(true);
      const res = await getGlobalProduction(
        { branch_id: selectedBranch || undefined },
        token
      );
      // Online succeeded: check if there are pending offline records in WatermelonDB to merge
      try {
        const localLogs = await database.get<DailyEggLog>('daily_egg_logs').query().fetch();
        const pendingLocal = localLogs.filter(
          (l) => (l as any)._raw?._status !== 'synced' && (!currentOrgId || !l.organizationId || l.organizationId === currentOrgId)
        );
        if (pendingLocal.length > 0) {
          const pendingMapped: EggProductionItem[] = pendingLocal.map((l) => ({
            id: l.id,
            farm_id: l.farmId,
            farm_name: branches.find((br) => br.id === l.farmId)?.name || 'Main Branch',
            flock_id: l.flockId,
            flock_name: batches.find((b) => b.id === l.flockId)?.batch_name || 'Assigned Batch',
            log_date: l.logDate,
            crates_count: l.cratesCount,
            single_eggs_count: l.singleEggsCount,
            cracked_eggs: l.crackedEggs,
            good_eggs: l.goodEggs,
            total_eggs: l.totalEggs,
            notes: l.notes || null,
            created_at: l.createdAt ? l.createdAt.toISOString() : new Date().toISOString(),
            is_offline: true,
          }));
          const existingIds = new Set((res.records || []).map((r) => r.id));
          const uniquePending = pendingMapped.filter((p) => !existingIds.has(p.id));
          res.records = [...uniquePending, ...(res.records || [])];
        }
      } catch {}

      setData(res);
    } catch (err: any) {
      console.warn('Loading egg production offline from local WatermelonDB:', err?.message || err);
      await loadProductionFromLocal();
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadInitial();
  }, []);

  useEffect(() => {
    loadProduction();
  }, [selectedBranch]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadProduction();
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

  const preview = useMemo(() => {
    const c = parseInt(formCrates) || 0;
    const p = parseInt(formPieces) || 0;
    const cr = parseInt(formCracked) || 0;
    const total = c * 30 + p;
    const good = Math.max(0, total - cr);
    return { crates: c, pieces: p, total, good, cracked: cr };
  }, [formCrates, formPieces, formCracked]);

  const handleRecord = async () => {
    if (!formBranchId || !formFlockId) {
      Alert.alert('Required', 'Please select both a branch and an assigned layer batch.');
      return;
    }
    const piecesNum = parseInt(formPieces) || 0;
    if (piecesNum >= 30) {
      Alert.alert(
        'Validation Error',
        'Pieces cannot be 30 or greater (30 pieces = 1 crate). Please increment crates instead.'
      );
      return;
    }
    const cratesNum = parseInt(formCrates) || 0;
    const crackedNum = parseInt(formCracked) || 0;
    if (cratesNum <= 0 && piecesNum <= 0 && crackedNum <= 0) {
      Alert.alert('Required', 'Please enter at least one crate, piece, or cracked egg quantity.');
      return;
    }

    setSubmitting(true);
    try {
      await recordEggProduction(
        {
          farm_id: formBranchId,
          flock_id: formFlockId,
          log_date: formDate,
          crates: cratesNum,
          pieces: piecesNum,
          cracked_pieces: crackedNum,
          crack_reason: crackedNum > 0 ? formCrackReason : undefined,
          notes: formNotes.trim() || undefined,
        },
        token
      );
      setModalVisible(false);
      setFormCrates('');
      setFormPieces('');
      setFormCracked('');
      setFormCrackReason('Cage Belt / Friction');
      setFormNotes('');
      await loadProduction();
      Alert.alert('Recorded', 'Egg harvest successfully logged.');
    } catch (err: any) {
      // Offline fallback: write directly to WatermelonDB daily_egg_logs
      try {
        const selFlock = batches.find((b) => b.id === formFlockId);
        const selBranch = branches.find((br) => br.id === formBranchId);
        const orgId = currentOrgId || selFlock?.organization_id || '';
        let createdRecordId = `offline-egg-${Date.now()}`;
        await database.write(async () => {
          const rec = await database.get<DailyEggLog>('daily_egg_logs').create((rec) => {
            rec.organizationId = orgId;
            rec.farmId = formBranchId;
            rec.flockId = formFlockId;
            rec.logDate = formDate;
            rec.goodEggs = preview.good;
            rec.crackedEggs = preview.cracked;
            rec.crackReason = preview.cracked > 0 ? formCrackReason : undefined;
            rec.brokenEggs = 0;
            rec.totalEggs = preview.total;
            rec.cratesCount = preview.crates;
            rec.singleEggsCount = preview.pieces;
            rec.notes = formNotes.trim() || undefined;
          });
          createdRecordId = rec.id;
        });

        // Immediately update React state with 0ms delay so the harvest ledger updates instantly!
        const newRecord: EggProductionItem = {
          id: createdRecordId,
          farm_id: formBranchId,
          farm_name: selBranch?.name || 'Main Branch',
          flock_id: formFlockId,
          flock_name: selFlock?.batch_name || 'Assigned Batch',
          log_date: formDate,
          crates_count: preview.crates,
          single_eggs_count: preview.pieces,
          cracked_eggs: preview.cracked,
          crack_reason: preview.cracked > 0 ? formCrackReason : undefined,
          good_eggs: preview.good,
          total_eggs: preview.total,
          notes: formNotes.trim() || null,
          created_at: new Date().toISOString(),
          is_offline: true,
        };

        const isToday = formDate === new Date().toISOString().slice(0, 10);
        setData((prev) => {
          const oldRecords = prev?.records || [];
          const updatedRecords = [newRecord, ...oldRecords];
          return {
            summary: {
              total_crates_today: (prev?.summary?.total_crates_today || 0) + (isToday ? preview.crates : 0),
              total_pieces_today: (prev?.summary?.total_pieces_today || 0) + (isToday ? preview.pieces : 0),
              total_cracked_today: (prev?.summary?.total_cracked_today || 0) + (isToday ? preview.cracked : 0),
              total_eggs_today: (prev?.summary?.total_eggs_today || 0) + (isToday ? preview.total : 0),
              total_eggs_collected: (prev?.summary?.total_eggs_collected || 0) + preview.total,
              total_crates_collected: (prev?.summary?.total_crates_collected || 0) + preview.crates,
              total_cracked_collected: (prev?.summary?.total_cracked_collected || 0) + preview.cracked,
              total_valuation: ((prev?.summary?.total_crates_collected || 0) + preview.crates) * 3800,
              overall_lay_rate_pct: prev?.summary?.overall_lay_rate_pct || 0,
              active_layers_count: prev?.summary?.active_layers_count || 0,
              total_records_count: updatedRecords.length,
            },
            records: updatedRecords,
          };
        });

        networkSyncManager.triggerSync();
        setModalVisible(false);
        setFormCrates('');
        setFormPieces('');
        setFormCracked('');
        setFormCrackReason('Cage Belt / Friction');
        setFormNotes('');
        Alert.alert('Saved Offline', 'Egg harvest recorded locally! It will automatically sync to cloud when connected.');
        return;
      } catch (localDbErr) {
        console.error('Failed to save egg log to WatermelonDB:', localDbErr);
      }
      Alert.alert('Error', err.message || 'Failed to record egg production');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenBulkModal = async () => {
    const branchId = selectedBranch || (branches[0]?.id || '');
    setBulkBranchId(branchId);
    const availableBatches = batches.filter(
      (b) => !branchId || b.farm_id === branchId || b.branch_id === branchId
    );
    const flockId = availableBatches[0]?.id || (batches[0]?.id || '');
    setBulkFlockId(flockId);
    setBulkModalVisible(true);
    if (flockId) {
      await loadMissingDatesForFlock(flockId);
    }
  };

  const loadMissingDatesForFlock = async (flockId: string) => {
    try {
      setLoadingMissing(true);
      const res = await getMissingEggProductionDates(flockId, token, 7);
      if (res.missing_dates && res.missing_dates.length > 0) {
        setBulkEntries(
          res.missing_dates.map((d, idx) => ({
            id: `entry_${d}_${idx}`,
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
            id: `entry_${dtStr}_${offset}`,
            date: dtStr,
            crates: '',
            pieces: '',
            cracked: '',
            notes: '',
          };
        });
        setBulkEntries(defaultDays);
      }
    } catch {
      const today = new Date();
      const defaultDays = [1, 2, 3].map((offset) => {
        const d = new Date(today);
        d.setDate(today.getDate() - offset);
        const dtStr = d.toISOString().split('T')[0];
        return {
          id: `entry_${dtStr}_${offset}`,
          date: dtStr,
          crates: '',
          pieces: '',
          cracked: '',
          notes: '',
        };
      });
      setBulkEntries(defaultDays);
    } finally {
      setLoadingMissing(false);
    }
  };

  const handleAddCustomDate = () => {
    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() - (bulkEntries.length + 1));
    const dtStr = nextDate.toISOString().split('T')[0];
    setBulkEntries((prev) => [
      ...prev,
      {
        id: `entry_${Date.now()}`,
        date: dtStr,
        crates: '',
        pieces: '',
        cracked: '',
        notes: '',
      },
    ]);
  };

  const handleRemoveDate = (id: string) => {
    setBulkEntries((prev) => prev.filter((e) => e.id !== id));
  };

  const handleCopyFirstDayCrates = () => {
    if (bulkEntries.length === 0) return;
    const firstCrates = bulkEntries[0].crates;
    const firstPieces = bulkEntries[0].pieces;
    if (!firstCrates && !firstPieces) {
      Alert.alert('Notice', 'Enter crates in Day 1 first to copy across all days.');
      return;
    }
    setBulkEntries((prev) =>
      prev.map((e, idx) => (idx === 0 ? e : { ...e, crates: firstCrates, pieces: firstPieces }))
    );
  };

  const bulkSummary = useMemo(() => {
    let totalCrates = 0;
    let totalPieces = 0;
    let totalCracked = 0;
    let invalidPieces = false;

    for (const e of bulkEntries) {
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
      daysCount: bulkEntries.length,
      totalCrates,
      totalPieces,
      totalCracked,
      totalEggs,
      goodEggs,
      invalidPieces,
    };
  }, [bulkEntries]);

  const handleSaveBulkProduction = async () => {
    if (!bulkBranchId || !bulkFlockId) {
      Alert.alert('Validation Error', 'Please select a branch and batch.');
      return;
    }
    if (bulkEntries.length === 0) {
      Alert.alert('Validation Error', 'No date entries to record.');
      return;
    }
    if (bulkSummary.invalidPieces) {
      Alert.alert(
        'Validation Error',
        'Loose pieces must be strictly less than 30 (30 pieces = 1 crate). Please convert to crates.'
      );
      return;
    }
    if (bulkSummary.totalEggs <= 0) {
      Alert.alert('Validation Error', 'Please enter at least 1 crate or piece in at least one day.');
      return;
    }

    const validEntries = bulkEntries.filter((e) => {
      const c = parseInt(e.crates) || 0;
      const p = parseInt(e.pieces) || 0;
      return c > 0 || p > 0;
    });

    if (validEntries.length === 0) {
      Alert.alert('Validation Error', 'Please enter crates or pieces for at least one day.');
      return;
    }

    try {
      setSubmittingBulk(true);
      const res = await recordBulkEggProduction(
        {
          branch_id: bulkBranchId,
          farm_id: bulkBranchId,
          flock_id: bulkFlockId,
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
      setBulkModalVisible(false);
      await loadProduction();
      Alert.alert('Bulk Recorded', res.message || `Saved ${validEntries.length} harvest days successfully!`);
    } catch (err: any) {
      // Offline fallback: write multiple records to WatermelonDB in one transaction
      try {
        const selFlock = batches.find((b) => b.id === bulkFlockId);
        const selBranch = branches.find((br) => br.id === bulkBranchId);
        const orgId = currentOrgId || selFlock?.organization_id || '';
        const createdItems: EggProductionItem[] = [];

        await database.write(async () => {
          for (const e of validEntries) {
            const crates = parseInt(e.crates) || 0;
            const pieces = parseInt(e.pieces) || 0;
            const cracked = parseInt(e.cracked) || 0;
            const total = crates * 30 + pieces;
            const good = Math.max(0, total - cracked);
            const rec = await database.get<DailyEggLog>('daily_egg_logs').create((rec) => {
              rec.organizationId = orgId;
              rec.farmId = bulkBranchId;
              rec.flockId = bulkFlockId;
              rec.logDate = e.date;
              rec.goodEggs = good;
              rec.crackedEggs = cracked;
              rec.brokenEggs = 0;
              rec.totalEggs = total;
              rec.cratesCount = crates;
              rec.singleEggsCount = pieces;
              rec.notes = e.notes.trim() || undefined;
            });

            createdItems.push({
              id: rec.id,
              farm_id: bulkBranchId,
              farm_name: selBranch?.name || 'Main Branch',
              flock_id: bulkFlockId,
              flock_name: selFlock?.batch_name || 'Assigned Batch',
              log_date: e.date,
              crates_count: crates,
              single_eggs_count: pieces,
              cracked_eggs: cracked,
              good_eggs: good,
              total_eggs: total,
              notes: e.notes.trim() || null,
              created_at: new Date().toISOString(),
              is_offline: true,
            });
          }
        });

        // Immediately update React state with 0ms delay!
        const todayStr = new Date().toISOString().slice(0, 10);
        setData((prev) => {
          const oldRecords = prev?.records || [];
          const updatedRecords = [...createdItems, ...oldRecords];
          const newToday = createdItems.filter((it) => it.log_date === todayStr);
          const addCratesToday = newToday.reduce((acc, it) => acc + it.crates_count, 0);
          const addPiecesToday = newToday.reduce((acc, it) => acc + it.single_eggs_count, 0);
          const addCrackedToday = newToday.reduce((acc, it) => acc + it.cracked_eggs, 0);
          const addEggsToday = newToday.reduce((acc, it) => acc + it.total_eggs, 0);
          const addEggsAll = createdItems.reduce((acc, it) => acc + it.total_eggs, 0);
          const addCratesAll = createdItems.reduce((acc, it) => acc + it.crates_count, 0);
          const addCrackedAll = createdItems.reduce((acc, it) => acc + it.cracked_eggs, 0);

          return {
            summary: {
              total_crates_today: (prev?.summary?.total_crates_today || 0) + addCratesToday,
              total_pieces_today: (prev?.summary?.total_pieces_today || 0) + addPiecesToday,
              total_cracked_today: (prev?.summary?.total_cracked_today || 0) + addCrackedToday,
              total_eggs_today: (prev?.summary?.total_eggs_today || 0) + addEggsToday,
              total_eggs_collected: (prev?.summary?.total_eggs_collected || 0) + addEggsAll,
              total_crates_collected: (prev?.summary?.total_crates_collected || 0) + addCratesAll,
              total_cracked_collected: (prev?.summary?.total_cracked_collected || 0) + addCrackedAll,
              total_valuation: ((prev?.summary?.total_crates_collected || 0) + addCratesAll) * 3800,
              overall_lay_rate_pct: prev?.summary?.overall_lay_rate_pct || 0,
              active_layers_count: prev?.summary?.active_layers_count || 0,
              total_records_count: updatedRecords.length,
            },
            records: updatedRecords,
          };
        });

        networkSyncManager.triggerSync();
        setBulkModalVisible(false);
        Alert.alert('Saved Offline', `Saved ${validEntries.length} harvest days locally! Will sync when connected.`);
        return;
      } catch (localDbErr) {
        console.error('Failed to save bulk eggs locally:', localDbErr);
      }
      Alert.alert('Error', err.message || 'Failed to save bulk production');
    } finally {
      setSubmittingBulk(false);
    }
  };

  const filteredRecords = useMemo(() => {
    if (!data?.records) return [];
    if (!searchQuery.trim()) return data.records;
    const q = searchQuery.toLowerCase();
    return data.records.filter(
      (r) =>
        (r.flock_name && r.flock_name.toLowerCase().includes(q)) ||
        (r.farm_name && r.farm_name.toLowerCase().includes(q)) ||
        (r.notes && r.notes.toLowerCase().includes(q))
    );
  }, [data?.records, searchQuery]);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
          <ArrowLeft size={22} color="#09090b" />
        </TouchableOpacity>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>Egg Production</Text>
          <Text style={styles.headerSubtitle}>
            {data?.summary?.total_crates_today || 0} crates &bull;{' '}
            {data?.summary?.total_pieces_today || 0} singles today
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity
            onPress={handleOpenBulkModal}
            style={styles.bulkBtn}
          >
            <Zap size={14} color="#09090b" />
            <Text style={styles.bulkBtnText}>Bulk</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setModalVisible(true)}
            style={styles.addBtn}
          >
            <Plus size={15} color="#ffffff" />
            <Text style={styles.addBtnText}>Daily</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.contentWrap}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {/* 3 Top KPIs */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Today's Eggs</Text>
            <Text style={styles.kpiValue}>
              {data?.summary?.total_crates_today || 0}
            </Text>
            <Text style={styles.kpiSub}>
              crates &bull; {data?.summary?.total_pieces_today || 0} pcs
            </Text>
          </View>

          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Cracked Today</Text>
            <Text style={[styles.kpiValue, { color: '#d97706' }]}>
              {data?.summary?.total_cracked_today || 0}
            </Text>
            <Text style={styles.kpiSub}>pieces damaged</Text>
          </View>

          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Lay Rate</Text>
            <Text style={[styles.kpiValue, { color: '#4f46e5' }]}>
              {data?.summary?.overall_lay_rate_pct || 0}%
            </Text>
            <Text style={styles.kpiSub}>
              {data?.summary?.active_layers_count || 0} layers
            </Text>
          </View>
        </View>

        {/* Search & Branch Filter */}
        <View style={styles.filterSection}>
          <View style={styles.searchWrap}>
            <Search size={15} color="#71717a" style={styles.searchIcon} />
            <TextInput
              placeholder="Search batches, notes..."
              placeholderTextColor="#a1a1aa"
              value={searchQuery}
              onChangeText={setSearchQuery}
              style={styles.searchInput}
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X size={15} color="#71717a" />
              </TouchableOpacity>
            ) : null}
          </View>

          {branches.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.branchChips}
            >
              <TouchableOpacity
                onPress={() => setSelectedBranch('')}
                style={[styles.chip, !selectedBranch && styles.chipActive]}
              >
                <Text style={[styles.chipText, !selectedBranch && styles.chipTextActive]}>
                  All Branches
                </Text>
              </TouchableOpacity>
              {branches.map((b) => {
                const active = selectedBranch === b.id;
                return (
                  <TouchableOpacity
                    key={b.id}
                    onPress={() => setSelectedBranch(b.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {b.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* Production Ledger List */}
        <View style={styles.ledgerHeader}>
          <Text style={styles.ledgerTitle}>
            HARVEST LEDGER ({filteredRecords.length})
          </Text>
          <Text style={styles.ledgerSub}>Canonical daily egg collection records</Text>
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="small" color="#09090b" />
            <Text style={styles.emptyText}>Loading records...</Text>
          </View>
        ) : filteredRecords.length === 0 ? (
          <View style={styles.centerBox}>
            <Egg size={36} color="#d4d4d8" />
            <Text style={styles.emptyTitle}>No Egg Harvest Records</Text>
            <Text style={styles.emptyText}>
              Tap "Record" above to log today's egg collection.
            </Text>
          </View>
        ) : (
          filteredRecords.map((item) => (
            <View key={item.id} style={styles.recordCard}>
              <View style={styles.recordHeader}>
                <View style={styles.flockWrap}>
                  <Egg size={15} color="#d97706" style={{ marginRight: 6 }} />
                  <Text style={styles.flockName}>{item.flock_name || 'Batch'}</Text>
                  {item.is_offline && (
                    <View style={styles.offlineBadge}>
                      <Text style={styles.offlineBadgeText}>Offline</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.recordDate}>{item.log_date}</Text>
              </View>

              <View style={styles.recordStatsRow}>
                <View style={styles.statCol}>
                  <Text style={styles.statLabel}>Harvest</Text>
                  <Text style={styles.statVal}>
                    {item.crates_count} crates, {item.single_eggs_count} pcs
                  </Text>
                </View>

                <View style={styles.statCol}>
                  <Text style={styles.statLabel}>Total Eggs</Text>
                  <Text style={[styles.statVal, { fontWeight: '900' }]}>
                    {Number(item.total_eggs || 0).toLocaleString()}
                  </Text>
                </View>

                <View style={styles.statCol}>
                  <Text style={styles.statLabel}>Lay Rate</Text>
                  <Text style={[styles.statVal, { color: '#4f46e5' }]}>
                    {item.lay_rate_pct != null ? `${item.lay_rate_pct}%` : '---'}
                  </Text>
                </View>
              </View>

              <View style={styles.recordFooter}>
                <View>
                  <Text style={styles.crackedText}>
                    Cracked: {item.cracked_eggs > 0 ? `${item.cracked_eggs} pcs` : '0'}
                  </Text>
                  {item.crack_reason ? (
                    <Text style={{ fontSize: 11, color: '#b45309', fontWeight: '700', marginTop: 1 }}>
                      ⚡ Reason: {item.crack_reason}
                    </Text>
                  ) : null}
                </View>
                {item.egg_value ? (
                  <Text style={styles.valText}>
                    Valuation: ₦{Math.round(Number(item.egg_value)).toLocaleString()}
                  </Text>
                ) : null}
              </View>

              {item.author_name ? (
                <Text style={{ fontSize: 11, color: '#71717a', fontStyle: 'italic', marginTop: 3 }}>
                  Recorded by: {item.author_name}
                </Text>
              ) : null}

              {item.notes ? (
                <Text style={styles.recordNotes} numberOfLines={2}>
                  {item.notes}
                </Text>
              ) : null}
            </View>
          ))
        )}
      </ScrollView>

      {/* Slide-In Modal for Recording Production */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Egg size={20} color="#d97706" style={{ marginRight: 8 }} />
                <Text style={styles.modalTitle}>Record Egg Production</Text>
              </View>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.closeBtn}
              >
                <X size={20} color="#71717a" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={{ maxHeight: 500 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets={true}
              contentContainerStyle={{ paddingBottom: 30 }}
            >
              {/* Branch Picker */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Farm Branch *</Text>
                <TouchableOpacity
                  style={styles.pickerTrigger}
                  onPress={() => setBranchDropdownOpen(!branchDropdownOpen)}
                >
                  <Building size={16} color="#71717a" style={{ marginRight: 8 }} />
                  <Text style={styles.pickerTriggerText}>
                    {branches.find((b) => b.id === formBranchId)?.name || 'Select Branch'}
                  </Text>
                  {branchDropdownOpen ? (
                    <ChevronUp size={16} color="#71717a" />
                  ) : (
                    <ChevronDown size={16} color="#71717a" />
                  )}
                </TouchableOpacity>

                {branchDropdownOpen && (
                  <View style={styles.dropdownList}>
                    {branches.map((b) => (
                      <TouchableOpacity
                        key={b.id}
                        style={[
                          styles.dropdownItem,
                          formBranchId === b.id && styles.dropdownItemActive,
                        ]}
                        onPress={() => {
                          setFormBranchId(b.id);
                          setBranchDropdownOpen(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.dropdownItemText,
                            formBranchId === b.id && styles.dropdownItemTextActive,
                          ]}
                        >
                          {b.name}
                        </Text>
                        {formBranchId === b.id && <Check size={16} color="#09090b" />}
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              {/* Batch Picker */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Assigned Layer Batch *</Text>
                <TouchableOpacity
                  style={styles.pickerTrigger}
                  onPress={() => setBatchDropdownOpen(!batchDropdownOpen)}
                >
                  <Layers size={16} color="#71717a" style={{ marginRight: 8 }} />
                  <Text style={styles.pickerTriggerText}>
                    {batches.find((b) => b.id === formFlockId)?.batch_name ||
                      'Select Batch'}
                  </Text>
                  {batchDropdownOpen ? (
                    <ChevronUp size={16} color="#71717a" />
                  ) : (
                    <ChevronDown size={16} color="#71717a" />
                  )}
                </TouchableOpacity>

                {batchDropdownOpen && (
                  <View style={styles.dropdownList}>
                    {branchBatches.length === 0 ? (
                      <View style={{ padding: 12 }}>
                        <Text style={styles.emptyDropText}>
                          No batches found for this branch.
                        </Text>
                      </View>
                    ) : (
                      branchBatches.map((b) => (
                        <TouchableOpacity
                          key={b.id}
                          style={[
                            styles.dropdownItem,
                            formFlockId === b.id && styles.dropdownItemActive,
                          ]}
                          onPress={() => {
                            setFormFlockId(b.id);
                            setBatchDropdownOpen(false);
                          }}
                        >
                          <Text
                            style={[
                              styles.dropdownItemText,
                              formFlockId === b.id && styles.dropdownItemTextActive,
                            ]}
                          >
                            {b.batch_name} ({b.current_count} birds)
                          </Text>
                          {formFlockId === b.id && <Check size={16} color="#09090b" />}
                        </TouchableOpacity>
                      ))
                    )}
                  </View>
                )}
              </View>

              {/* Date */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Collection Date *</Text>
                <TextInput
                  value={formDate}
                  onChangeText={setFormDate}
                  placeholder="YYYY-MM-DD"
                  style={styles.textInput}
                />
              </View>

              {/* Crates, Pieces & Cracked */}
              <View style={styles.rowInputs}>
                <View style={[styles.inputGroup, { flex: 1, marginRight: 8 }]}>
                  <Text style={styles.inputLabel}>Crates</Text>
                  <TextInput
                    value={formCrates}
                    onChangeText={setFormCrates}
                    keyboardType="numeric"
                    placeholder="28"
                    style={[styles.textInput, { fontWeight: '700' }]}
                  />
                  <Text style={styles.inputHint}>1 crate = 30 pcs</Text>
                </View>

                <View style={[styles.inputGroup, { flex: 1, marginRight: 8 }]}>
                  <Text style={styles.inputLabel}>Pieces</Text>
                  <TextInput
                    value={formPieces}
                    onChangeText={setFormPieces}
                    keyboardType="numeric"
                    placeholder="0 - 29"
                    style={[styles.textInput, { fontWeight: '700' }]}
                  />
                  <Text style={[styles.inputHint, { color: '#d97706' }]}>Max 29 pcs</Text>
                </View>

                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.inputLabel}>Cracked</Text>
                  <TextInput
                    value={formCracked}
                    onChangeText={setFormCracked}
                    keyboardType="numeric"
                    placeholder="0"
                    style={[styles.textInput, { fontWeight: '700', color: '#dc2626' }]}
                  />
                  <Text style={styles.inputHint}>Pieces</Text>
                </View>
              </View>

              {parseInt(formCracked) > 0 && (
                <View style={{ marginBottom: 12 }}>
                  <Text style={[styles.inputLabel, { color: '#b45309' }]}>Reason for Crack *</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                    {[
                      'Cage Belt / Friction',
                      'Pecking / Cannibalism',
                      'Rough Collection / Handling',
                      'Thin Shell / Calcium Deficiency',
                      'Overcrowded Nest Box',
                      'Transport / Movement',
                      'Other',
                    ].map((r) => {
                      const isSel = formCrackReason === r;
                      return (
                        <TouchableOpacity
                          key={r}
                          onPress={() => setFormCrackReason(r)}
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

              {/* Live Preview Calculation */}
              <View style={styles.previewBox}>
                <Text style={styles.previewTitle}>Calculated Total:</Text>
                <Text style={styles.previewVal}>
                  {preview.crates} crates, {preview.pieces} singles ({preview.total} eggs)
                </Text>
                <View style={styles.previewSubRow}>
                  <Text style={{ color: '#059669', fontWeight: '700', fontSize: 12 }}>
                    {preview.good} Good
                  </Text>
                  <Text style={{ color: '#a1a1aa', marginHorizontal: 6 }}>&bull;</Text>
                  <Text style={{ color: '#d97706', fontWeight: '700', fontSize: 12 }}>
                    {preview.cracked} Cracked
                  </Text>
                </View>
              </View>

              {/* Notes */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Notes (Optional)</Text>
                <TextInput
                  value={formNotes}
                  onChangeText={setFormNotes}
                  placeholder="Morning shift, observations..."
                  style={styles.textInput}
                />
              </View>
            </ScrollView>

            <TouchableOpacity
              onPress={handleRecord}
              disabled={submitting}
              style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={styles.submitBtnText}>Record Harvest</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* BULK PRODUCTION / CATCH-UP MODAL */}
      <Modal
        visible={bulkModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setBulkModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { maxHeight: '88%' }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={[styles.iconBox, { backgroundColor: '#fef3c7' }]}>
                  <Zap size={18} color="#d97706" />
                </View>
                <View>
                  <Text style={styles.modalTitle}>Bulk Production Catch-Up</Text>
                  <Text style={styles.modalSubtitle}>
                    Backfill missed egg harvests for {bulkSummary.daysCount} days
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setBulkModalVisible(false)}
                style={styles.closeBtn}
              >
                <X size={20} color="#71717a" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={styles.formScroll}>
              {/* Branch Selector */}
              <Text style={styles.inputLabel}>Farm Branch *</Text>
              <TouchableOpacity
                style={styles.dropdownBtn}
                onPress={() => setBulkBranchDropdownOpen(!bulkBranchDropdownOpen)}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Building size={16} color="#475569" />
                  <Text style={styles.dropdownBtnText}>
                    {branches.find((b) => b.id === bulkBranchId)?.name || 'Select Branch'}
                  </Text>
                </View>
                {bulkBranchDropdownOpen ? <ChevronUp size={16} color="#64748b" /> : <ChevronDown size={16} color="#64748b" />}
              </TouchableOpacity>

              {bulkBranchDropdownOpen && (
                <View style={styles.dropdownMenu}>
                  {branches.map((b) => (
                    <TouchableOpacity
                      key={b.id}
                      style={[styles.dropdownItem, bulkBranchId === b.id && styles.dropdownItemActive]}
                      onPress={() => {
                        setBulkBranchId(b.id);
                        setBulkBranchDropdownOpen(false);
                      }}
                    >
                      <Text style={[styles.dropdownItemText, bulkBranchId === b.id && styles.dropdownItemTextActive]}>
                        {b.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Batch Selector */}
              <Text style={styles.inputLabel}>Layer Batch *</Text>
              <TouchableOpacity
                style={styles.dropdownBtn}
                onPress={() => setBulkBatchDropdownOpen(!bulkBatchDropdownOpen)}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Layers size={16} color="#475569" />
                  <Text style={styles.dropdownBtnText}>
                    {batches.find((b) => b.id === bulkFlockId)?.batch_name || 'Select Batch'}
                  </Text>
                </View>
                {bulkBatchDropdownOpen ? <ChevronUp size={16} color="#64748b" /> : <ChevronDown size={16} color="#64748b" />}
              </TouchableOpacity>

              {bulkBatchDropdownOpen && (
                <View style={styles.dropdownMenu}>
                  {batches
                    .filter((b) => !bulkBranchId || b.farm_id === bulkBranchId || b.branch_id === bulkBranchId)
                    .map((b) => (
                      <TouchableOpacity
                        key={b.id}
                        style={[styles.dropdownItem, bulkFlockId === b.id && styles.dropdownItemActive]}
                        onPress={() => {
                          setBulkFlockId(b.id);
                          setBulkBatchDropdownOpen(false);
                          loadMissingDatesForFlock(b.id);
                        }}
                      >
                        <Text style={[styles.dropdownItemText, bulkFlockId === b.id && styles.dropdownItemTextActive]}>
                          {b.batch_name} ({b.species || 'Layers'})
                        </Text>
                      </TouchableOpacity>
                    ))}
                </View>
              )}

              {/* Fast Tools Bar */}
              <View style={styles.bulkFastBar}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={styles.bulkPendingBadge}>
                    ⚡ {bulkEntries.length} day(s) ready
                  </Text>
                  {loadingMissing && <ActivityIndicator size="small" color="#d97706" />}
                </View>

                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <TouchableOpacity
                    onPress={handleCopyFirstDayCrates}
                    style={styles.bulkToolBtn}
                  >
                    <Copy size={12} color="#09090b" />
                    <Text style={styles.bulkToolBtnText}>Copy Day 1</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleAddCustomDate}
                    style={styles.bulkToolBtn}
                  >
                    <Plus size={12} color="#09090b" />
                    <Text style={styles.bulkToolBtnText}>+ Add Date</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Date Rows */}
              {bulkEntries.map((item, idx) => {
                const c = parseInt(item.crates) || 0;
                const p = parseInt(item.pieces) || 0;
                const cr = parseInt(item.cracked) || 0;
                const dayTotal = c * 30 + p;
                const dayGood = Math.max(0, dayTotal - cr);

                return (
                  <View key={item.id} style={styles.bulkDayCard}>
                    <View style={styles.bulkDayHeader}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Calendar size={13} color="#475569" />
                        <TextInput
                          style={styles.bulkDateInput}
                          value={item.date}
                          onChangeText={(t) => {
                            setBulkEntries((prev) =>
                              prev.map((e) => (e.id === item.id ? { ...e, date: t } : e))
                            );
                          }}
                          placeholder="YYYY-MM-DD"
                        />
                        <Text style={styles.bulkDayNum}>Day {idx + 1}</Text>
                      </View>

                      {bulkEntries.length > 1 && (
                        <TouchableOpacity
                          onPress={() => handleRemoveDate(item.id)}
                          style={styles.bulkRemoveBtn}
                        >
                          <Trash2 size={13} color="#ef4444" />
                        </TouchableOpacity>
                      )}
                    </View>

                    <View style={styles.row}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.subInputLabel}>Crates (30 pcs)</Text>
                        <TextInput
                          style={styles.input}
                          keyboardType="numeric"
                          placeholder="e.g. 15"
                          placeholderTextColor="#94a3b8"
                          value={item.crates}
                          onChangeText={(t) => {
                            setBulkEntries((prev) =>
                              prev.map((e) => (e.id === item.id ? { ...e, crates: t } : e))
                            );
                          }}
                        />
                      </View>

                      <View style={{ flex: 1 }}>
                        <Text style={styles.subInputLabel}>Loose (&lt; 30)</Text>
                        <TextInput
                          style={[
                            styles.input,
                            parseInt(item.pieces) >= 30 && { borderColor: '#ef4444', borderWidth: 1.5 },
                          ]}
                          keyboardType="numeric"
                          placeholder="0 - 29"
                          placeholderTextColor="#94a3b8"
                          value={item.pieces}
                          onChangeText={(t) => {
                            setBulkEntries((prev) =>
                              prev.map((e) => (e.id === item.id ? { ...e, pieces: t } : e))
                            );
                          }}
                        />
                      </View>

                      <View style={{ flex: 0.8 }}>
                        <Text style={styles.subInputLabel}>Cracked</Text>
                        <TextInput
                          style={styles.input}
                          keyboardType="numeric"
                          placeholder="0"
                          placeholderTextColor="#94a3b8"
                          value={item.cracked}
                          onChangeText={(t) => {
                            setBulkEntries((prev) =>
                              prev.map((e) => (e.id === item.id ? { ...e, cracked: t } : e))
                            );
                          }}
                        />
                      </View>
                    </View>

                    {parseInt(item.pieces) >= 30 && (
                      <View style={styles.piecesWarningBox}>
                        <AlertTriangle size={12} color="#dc2626" />
                        <Text style={styles.piecesWarningText}>
                          Must be &lt; 30 pcs (30 pcs = 1 crate).
                        </Text>
                      </View>
                    )}

                    <View style={styles.bulkDayFooter}>
                      <Text style={styles.bulkDaySub}>
                        Harvest: <Text style={{ fontWeight: '800', color: '#09090b' }}>{dayTotal} eggs</Text> ({dayGood} good · {cr} cracked)
                      </Text>
                    </View>
                  </View>
                );
              })}

              <View style={{ height: 20 }} />
            </ScrollView>

            {/* Aggregated Summary Footer */}
            <View style={styles.bulkSummaryStrip}>
              <View>
                <Text style={styles.bulkSummaryLabel}>Total Bulk Eggs</Text>
                <Text style={styles.bulkSummaryVal}>
                  {bulkSummary.totalEggs.toLocaleString()}{' '}
                  <Text style={{ fontSize: 12, fontWeight: '600', color: '#64748b' }}>
                    ({bulkSummary.totalCrates} crt + {bulkSummary.totalPieces} pcs)
                  </Text>
                </Text>
              </View>

              <TouchableOpacity
                onPress={handleSaveBulkProduction}
                disabled={submittingBulk || bulkSummary.invalidPieces}
                style={[
                  styles.bulkSubmitBtn,
                  (submittingBulk || bulkSummary.invalidPieces) && { opacity: 0.6 },
                ]}
              >
                {submittingBulk ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.bulkSubmitBtnText}>
                    Save All ({bulkSummary.daysCount} Days)
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  iconBtn: {
    padding: 6,
    marginRight: 8,
  },
  headerTitleWrap: {
    flex: 1,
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
    backgroundColor: '#09090b',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 4,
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
    paddingBottom: 40,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '900',
    color: '#09090b',
    marginTop: 4,
  },
  kpiSub: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 2,
  },
  filterSection: {
    marginBottom: 16,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#09090b',
    padding: 0,
  },
  branchChips: {
    flexDirection: 'row',
    paddingVertical: 10,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  chipActive: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  chipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  chipTextActive: {
    color: '#ffffff',
  },
  ledgerHeader: {
    marginBottom: 10,
  },
  ledgerTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#09090b',
    letterSpacing: 0.5,
  },
  ledgerSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#09090b',
    marginTop: 10,
  },
  emptyText: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 4,
  },
  recordCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
  },
  recordHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  flockWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flockName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
  },
  offlineBadge: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 6,
  },
  offlineBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#b45309',
  },
  recordDate: {
    fontSize: 11,
    color: '#64748b',
  },
  recordStatsRow: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  statCol: {
    flex: 1,
  },
  statLabel: {
    fontSize: 9,
    color: '#64748b',
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  statVal: {
    fontSize: 12,
    color: '#09090b',
    fontWeight: '700',
    marginTop: 2,
  },
  recordFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  crackedText: {
    fontSize: 11,
    color: '#d97706',
    fontWeight: '600',
  },
  valText: {
    fontSize: 11,
    color: '#059669',
    fontWeight: '700',
  },
  recordNotes: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 6,
    fontStyle: 'italic',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 34,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#09090b',
  },
  closeBtn: {
    padding: 4,
  },
  inputGroup: {
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 4,
  },
  inputHint: {
    fontSize: 9,
    color: '#94a3b8',
    marginTop: 2,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    backgroundColor: '#f8fafc',
    color: '#09090b',
  },
  rowInputs: {
    flexDirection: 'row',
  },
  pickerTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#f8fafc',
  },
  pickerTriggerText: {
    flex: 1,
    fontSize: 13,
    color: '#09090b',
    fontWeight: '600',
  },
  dropdownList: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    marginTop: 4,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  dropdownItemActive: {
    backgroundColor: '#f8fafc',
  },
  dropdownItemText: {
    fontSize: 12,
    color: '#475569',
  },
  dropdownItemTextActive: {
    fontWeight: '700',
    color: '#09090b',
  },
  emptyDropText: {
    fontSize: 12,
    color: '#94a3b8',
  },
  previewBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12,
  },
  previewTitle: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  previewVal: {
    fontSize: 14,
    fontWeight: '900',
    color: '#09090b',
    marginTop: 2,
  },
  previewSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  submitBtn: {
    backgroundColor: '#09090b',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  bulkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#fde68a',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 4,
  },
  bulkBtnText: {
    color: '#92400e',
    fontSize: 12,
    fontWeight: '800',
  },
  bulkFastBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 12,
    paddingVertical: 4,
  },
  bulkPendingBadge: {
    fontSize: 12,
    fontWeight: '800',
    color: '#d97706',
  },
  bulkToolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
  },
  bulkToolBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0f172a',
  },
  bulkDayCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
  },
  bulkDayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  bulkDateInput: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
    padding: 0,
  },
  bulkDayNum: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  bulkRemoveBtn: {
    padding: 4,
  },
  subInputLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    marginBottom: 4,
  },
  bulkDayFooter: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  bulkDaySub: {
    fontSize: 11,
    color: '#64748b',
  },
  bulkSummaryStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    marginTop: 8,
  },
  bulkSummaryLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
  },
  bulkSummaryVal: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0f172a',
  },
  bulkSubmitBtn: {
    backgroundColor: '#09090b',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  bulkSubmitBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  piecesWarningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    padding: 6,
    borderRadius: 6,
    marginTop: 4,
  },
  piecesWarningText: {
    fontSize: 10,
    color: '#b91c1c',
    fontWeight: '700',
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  formScroll: {
    maxHeight: 480,
  },
  dropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#f8fafc',
    marginBottom: 8,
  },
  dropdownBtnText: {
    fontSize: 13,
    color: '#09090b',
    fontWeight: '600',
  },
  dropdownMenu: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    marginBottom: 8,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
  },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
    backgroundColor: '#f8fafc',
    color: '#09090b',
  },
});

export default EggProductionScreen;
