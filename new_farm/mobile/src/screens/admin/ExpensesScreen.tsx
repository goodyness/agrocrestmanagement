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
  X,
  Search,
  DollarSign,
  Wheat,
  AlertCircle,
  CheckCircle2,
  Filter,
  ChevronDown,
  ChevronUp,
  Check,
} from 'lucide-react-native';
import {
  ExpensesSummaryData,
  ExpenseItem,
  getExpenses,
  createExpense,
  getFarmBranches,
  FarmBranch,
  getBatches,
  BatchItem,
} from '../../api/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { database } from '../../database';
import FlockModel from '../../database/models/Flock';
import Expense from '../../database/models/Expense';
import { networkSyncManager } from '../../sync/networkStatus';

interface ExpensesScreenProps {
  token: string;
  onClose: () => void;
  organizationId?: string;
  initialBranches?: FarmBranch[];
  initialBatches?: BatchItem[];
}

const CATEGORIES = [
  'All Categories',
  'Feed Purchase',
  'Feed',
  'Medication / Vaccines',
  'Transportation',
  'Labor / Wages',
  'Utilities & Fuel',
  'Repairs & Maintenance',
  'Supplies / Packaging',
  'Farm Renovation',
  'Other',
];

export const ExpensesScreen: React.FC<ExpensesScreenProps> = ({
  token,
  onClose,
  organizationId,
  initialBranches = [],
  initialBatches = [],
}) => {
  const [data, setData] = useState<ExpensesSummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('All Categories');
  const [searchQuery, setSearchQuery] = useState('');

  // Dropdown data
  const [branches, setBranches] = useState<FarmBranch[]>(initialBranches);
  const [batches, setBatches] = useState<BatchItem[]>(initialBatches);

  // Slide-in modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [branchDropdownOpen, setBranchDropdownOpen] = useState(false);
  const [batchDropdownOpen, setBatchDropdownOpen] = useState(false);
  const [formCategory, setFormCategory] = useState('Feed Purchase');
  const [formBranchId, setFormBranchId] = useState('');
  const [formFlockId, setFormFlockId] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formDate, setFormDate] = useState(new Date().toISOString().split('T')[0]);
  const [formNotes, setFormNotes] = useState('');

  // Feed fields
  const [formFeedBrand, setFormFeedBrand] = useState('TopFeed Layer Mash');
  const [formUnit, setFormUnit] = useState('bags');
  const [formQuantity, setFormQuantity] = useState('1');
  const [formPricePerUnit, setFormPricePerUnit] = useState('');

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
      console.warn('Failed to load initial branches/batches in expenses:', err);
    }
  };

  const loadExpensesData = async () => {
    try {
      setLoading(true);
      const res = await getExpenses(
        {
          category: selectedCategory !== 'All Categories' ? selectedCategory : undefined,
        },
        token
      );
      setData(res);
    } catch (err: any) {
      console.warn('Failed to load expenses on mobile:', err);
      // Offline fallback: load from local WatermelonDB
      try {
        const allExpenses = await database.get<Expense>('expenses').query().fetch();
        const localExpenses = organizationId
          ? allExpenses.filter((e) => !e.organizationId || e.organizationId === organizationId)
          : allExpenses;
        if (localExpenses.length > 0) {
          const filtered = selectedCategory !== 'All Categories'
            ? localExpenses.filter((e) => e.category === selectedCategory)
            : localExpenses;
          const mapped: ExpenseItem[] = filtered.map((e) => ({
            id: e.id,
            branch_id: e.farmId,
            branch_name: branches.find((br) => br.id === e.farmId)?.name || 'Main Branch',
            flock_id: e.flockId || null,
            flock_name: batches.find((b) => b.id === e.flockId)?.batch_name || null,
            category: e.category,
            amount: e.amount,
            expense_date: e.expenseDate,
            price_per_unit: e.pricePerUnit || null,
            quantity_units: e.quantityUnits || null,
            unit: e.unit || undefined,
            feed_brand: e.feedBrand || null,
            notes: e.description || null,
            description: e.description || null,
            author_name: 'Farm Admin',
          }));
          const totalAmt = filtered.reduce((acc, e) => acc + e.amount, 0);
          const catTotals: Record<string, number> = {};
          filtered.forEach((e) => {
            catTotals[e.category] = (catTotals[e.category] || 0) + e.amount;
          });
          const topCat = Object.entries(catTotals).sort((a, b) => b[1] - a[1])[0] || ['Operational', 0];

          setData({
            total_expenses: totalAmt,
            average_expense: filtered.length > 0 ? Math.round(totalAmt / filtered.length) : 0,
            top_category: { category: topCat[0], amount: topCat[1] },
            total_count: filtered.length,
            expenses: mapped,
          });
        }
      } catch (dbErr) {
        console.warn('Failed to load local expenses:', dbErr);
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
    loadExpensesData();
  }, [selectedCategory]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadExpensesData();
  };

  const computedFeedAmount = useMemo(() => {
    if (formCategory === 'Feed' || formCategory === 'Feed Purchase') {
      const qty = parseFloat(formQuantity) || 0;
      const price = parseFloat(formPricePerUnit) || 0;
      return qty * price;
    }
    return parseFloat(formAmount) || 0;
  }, [formCategory, formQuantity, formPricePerUnit, formAmount]);

  const isBatchRequired = useMemo(() => {
    return [
      'Feed',
      'Feed Purchase',
      'Medication / Vaccines',
      'Medications & Vaccines',
      'Supplements / Vitamins',
      'Chicks / Stock Acquisition',
      'Day-Old Chicks',
      'Care & Health',
      'Veterinary',
    ].includes(formCategory);
  }, [formCategory]);

  useEffect(() => {
    if (isBatchRequired && !formFlockId && batches.length > 0) {
      setFormFlockId(batches[0].id);
    }
  }, [isBatchRequired, batches]);

  const handleCreate = async () => {
    if (!formBranchId) {
      Alert.alert('Required', 'Please select a farm branch.');
      return;
    }
    if (isBatchRequired && !formFlockId) {
      Alert.alert(
        'Batch Required',
        `${formCategory} cannot be recorded as a general farm expense. Please select a specific batch.`
      );
      return;
    }
    const isFeed = formCategory === 'Feed' || formCategory === 'Feed Purchase';
    if (isFeed) {
      if (!formQuantity || parseFloat(formQuantity) <= 0) {
        Alert.alert('Required', 'Please enter a valid quantity.');
        return;
      }
      if (!formPricePerUnit || parseFloat(formPricePerUnit) <= 0) {
        Alert.alert('Required', 'Please enter a valid unit price.');
        return;
      }
    } else {
      if (!formAmount || parseFloat(formAmount) <= 0) {
        Alert.alert('Required', 'Please enter a valid amount.');
        return;
      }
    }

    try {
      setSubmitting(true);
      await createExpense(
        {
          branch_id: formBranchId,
          flock_id: formFlockId || null,
          category: formCategory,
          amount: isFeed ? computedFeedAmount : parseFloat(formAmount),
          expense_date: formDate,
          price_per_unit: isFeed ? parseFloat(formPricePerUnit) : undefined,
          quantity_units: isFeed ? parseFloat(formQuantity) : undefined,
          unit: isFeed ? formUnit : undefined,
          feed_brand: isFeed ? formFeedBrand : undefined,
          notes: formNotes || undefined,
        },
        token
      );
      setModalVisible(false);
      setFormNotes('');
      setFormAmount('');
      setFormPricePerUnit('');
      setFormQuantity('1');
      loadExpensesData();
    } catch (err: any) {
      // Offline fallback: write directly to WatermelonDB expenses table
      try {
        const finalAmt = isFeed ? computedFeedAmount : parseFloat(formAmount);
        const selFlock = batches.find((b) => b.id === formFlockId);
        const orgId = selFlock?.organization_id || '';
        await database.write(async () => {
          await database.get<Expense>('expenses').create((rec) => {
            rec.organizationId = orgId;
            rec.farmId = formBranchId;
            rec.flockId = formFlockId || undefined;
            rec.category = formCategory;
            rec.amount = finalAmt;
            rec.expenseDate = formDate;
            rec.description = formNotes || `${formCategory} expense`;
            rec.paymentMethod = 'CASH';
            rec.pricePerUnit = isFeed ? parseFloat(formPricePerUnit) || undefined : undefined;
            rec.quantityUnits = isFeed ? parseFloat(formQuantity) || undefined : undefined;
            rec.unit = isFeed ? formUnit : undefined;
            rec.feedBrand = isFeed ? formFeedBrand : undefined;
          });
        });
        networkSyncManager.triggerSync();
        setModalVisible(false);
        setFormNotes('');
        setFormAmount('');
        setFormPricePerUnit('');
        setFormQuantity('1');
        loadExpensesData();
        Alert.alert('Saved Offline', 'Expense recorded locally! It will automatically sync to cloud when connected.');
        return;
      } catch (localDbErr) {
        console.error('Failed to save expense locally:', localDbErr);
      }
      Alert.alert('Error', err.message || 'Failed to record expense');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredExpenses = useMemo(() => {
    if (!data?.expenses) return [];
    if (!searchQuery.trim()) return data.expenses;
    const q = searchQuery.toLowerCase();
    return data.expenses.filter(
      (e) =>
        e.category.toLowerCase().includes(q) ||
        (e.notes && e.notes.toLowerCase().includes(q)) ||
        (e.feed_brand && e.feed_brand.toLowerCase().includes(q)) ||
        (e.flock_name && e.flock_name.toLowerCase().includes(q))
    );
  }, [data?.expenses, searchQuery]);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
          <ArrowLeft size={22} color="#09090b" />
        </TouchableOpacity>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>Expenses Management</Text>
          <Text style={styles.headerSubtitle}>
            ₦{(data?.total_expenses || 0).toLocaleString()} · {data?.total_count || 0} records
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => setModalVisible(true)}
          style={styles.addBtn}
        >
          <Plus size={16} color="#ffffff" />
          <Text style={styles.addBtnText}>Add</Text>
        </TouchableOpacity>
      </View>

      {/* Top 3 KPI Cards */}
      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Total</Text>
          <Text style={styles.kpiValue}>
            ₦{(data?.total_expenses || 0).toLocaleString()}
          </Text>
          <Text style={styles.kpiSub}>{data?.total_count || 0} items</Text>
        </View>

        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Average</Text>
          <Text style={styles.kpiValue}>
            ₦{Math.round(data?.average_expense || 0).toLocaleString()}
          </Text>
          <Text style={styles.kpiSub}>per entry</Text>
        </View>

        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Top Category</Text>
          <Text style={styles.kpiValue} numberOfLines={1}>
            {data?.top_category?.category || 'None'}
          </Text>
          <Text style={styles.kpiSub}>
            ₦{(data?.top_category?.amount || 0).toLocaleString()}
          </Text>
        </View>
      </View>

      {/* Search & Category Filter Chips */}
      <View style={styles.filterSection}>
        <View style={styles.searchWrap}>
          <Search size={15} color="#71717a" style={styles.searchIcon} />
          <TextInput
            placeholder="Search expenses..."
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

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryChips}
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                onPress={() => setSelectedCategory(cat)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Expenses History List */}
      <ScrollView
        style={styles.listWrap}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="small" color="#09090b" />
            <Text style={styles.loadingText}>Loading expense records...</Text>
          </View>
        ) : filteredExpenses.length === 0 ? (
          <View style={styles.centerBox}>
            <Text style={styles.emptyText}>No expense records found.</Text>
          </View>
        ) : (
          filteredExpenses.map((item) => {
            let desc = item.notes || '-';
            if (
              (item.category === 'Feed' || item.category === 'Feed Purchase') &&
              item.quantity_units &&
              item.price_per_unit
            ) {
              desc = `${item.quantity_units} ${item.unit || 'bags'} of ${
                item.feed_brand || 'Feed'
              } @ ₦${Number(item.price_per_unit || 0).toLocaleString()}/${item.unit || 'bags'}`;
              if (item.notes) desc += ` (${item.notes})`;
            }

            return (
              <View key={item.id} style={styles.expenseCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.categoryWrap}>
                    <Text style={styles.cardCategory}>{item.category}</Text>
                    {item.flock_name ? (
                      <View style={styles.batchBadge}>
                        <Text style={styles.batchBadgeText}>↳ {item.flock_name}</Text>
                      </View>
                    ) : (
                      <View style={styles.generalBadge}>
                        <Text style={styles.generalBadgeText}>General</Text>
                      </View>
                    )}
                    {item.is_offline && (
                      <View style={styles.offlineBadge}>
                        <Text style={styles.offlineBadgeText}>Offline</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.cardAmount}>₦{Number(item.amount || 0).toLocaleString()}</Text>
                </View>

                <Text style={styles.cardDesc} numberOfLines={2}>
                  {desc}
                </Text>

                <View style={styles.cardFooter}>
                  <Text style={styles.cardDate}>{item.expense_date}</Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Slide-in Add Expense Modal */}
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
                <Text style={styles.sheetTitle}>Record New Expense</Text>
                <Text style={styles.sheetSub}>
                  Batches or general farm operations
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
              {/* Category Dropdown */}
              <View style={{ marginBottom: 14 }}>
                <Text style={styles.inputLabel}>Category *</Text>
                <TouchableOpacity
                  style={[styles.dropdownBtn, categoryDropdownOpen && styles.dropdownBtnOpen]}
                  onPress={() => {
                    setCategoryDropdownOpen(!categoryDropdownOpen);
                    setBranchDropdownOpen(false);
                    setBatchDropdownOpen(false);
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={styles.dropdownBtnText}>{formCategory}</Text>
                  {categoryDropdownOpen ? (
                    <ChevronUp size={18} color="#09090b" />
                  ) : (
                    <ChevronDown size={18} color="#71717a" />
                  )}
                </TouchableOpacity>

                {categoryDropdownOpen && (
                  <View style={styles.dropdownMenu}>
                    {CATEGORIES.filter((c) => c !== 'All Categories').map((c) => {
                      const isSel = formCategory === c;
                      return (
                        <TouchableOpacity
                          key={c}
                          style={[styles.dropdownOption, isSel && styles.dropdownOptionActive]}
                          onPress={() => {
                            setFormCategory(c);
                            setCategoryDropdownOpen(false);
                          }}
                        >
                          <Text
                            style={[
                              styles.dropdownOptionText,
                              isSel && styles.dropdownOptionTextActive,
                            ]}
                          >
                            {c}
                          </Text>
                          {isSel && <Check size={16} color="#09090b" />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>

              {/* Branch Dropdown */}
              <View style={{ marginBottom: 14 }}>
                <Text style={styles.inputLabel}>Branch *</Text>
                <TouchableOpacity
                  style={[styles.dropdownBtn, branchDropdownOpen && styles.dropdownBtnOpen]}
                  onPress={() => {
                    setBranchDropdownOpen(!branchDropdownOpen);
                    setCategoryDropdownOpen(false);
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
                <Text style={styles.inputLabel}>Batch (Optional)</Text>
                <TouchableOpacity
                  style={[styles.dropdownBtn, batchDropdownOpen && styles.dropdownBtnOpen]}
                  onPress={() => {
                    setBatchDropdownOpen(!batchDropdownOpen);
                    setCategoryDropdownOpen(false);
                    setBranchDropdownOpen(false);
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.dropdownBtnText, isBatchRequired && !formFlockId && { color: '#dc2626' }]}>
                    {(() => {
                      if (!formFlockId) {
                        return isBatchRequired
                          ? `Assign Batch (Required for ${formCategory})`
                          : 'General Farm Expense (No Batch)';
                      }
                      const sel = batches.find((b) => b.id === formFlockId);
                      return sel
                        ? `${sel.batch_name || (sel as any).name} (${sel.species})`
                        : 'Select Batch';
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
                    {!isBatchRequired && (
                      <TouchableOpacity
                        style={[styles.dropdownOption, !formFlockId && styles.dropdownOptionActive]}
                        onPress={() => {
                          setFormFlockId('');
                          setBatchDropdownOpen(false);
                        }}
                      >
                        <View>
                          <Text
                            style={[
                              styles.dropdownOptionText,
                              !formFlockId && styles.dropdownOptionTextActive,
                            ]}
                          >
                            General Farm Expense
                          </Text>
                          <Text style={styles.dropdownOptionSub}>Not tied to a specific batch</Text>
                        </View>
                        {!formFlockId && <Check size={16} color="#09090b" />}
                      </TouchableOpacity>
                    )}

                    {batches.map((b) => {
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
                    })}
                  </View>
                )}
              </View>

              {/* Dynamic Feed Section */}
              {formCategory === 'Feed' || formCategory === 'Feed Purchase' ? (
                <View style={styles.feedBox}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Wheat size={16} color="#d97706" />
                    <Text style={styles.feedBoxTitle}>Feed Purchase Details</Text>
                  </View>

                  <Text style={[styles.inputLabel, { marginTop: 8 }]}>
                    Feed Brand / Description
                  </Text>
                  <TextInput
                    style={styles.textInput}
                    value={formFeedBrand}
                    onChangeText={setFormFeedBrand}
                    placeholder="e.g. Layer Mash 25kg"
                  />

                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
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
                      <Text style={styles.inputLabel}>Qty ({formUnit})</Text>
                      <TextInput
                        style={styles.textInput}
                        keyboardType="numeric"
                        value={formQuantity}
                        onChangeText={setFormQuantity}
                        placeholder="1"
                      />
                    </View>

                    <View style={{ flex: 1.2 }}>
                      <Text style={styles.inputLabel}>Price/Unit (₦)</Text>
                      <TextInput
                        style={styles.textInput}
                        keyboardType="numeric"
                        value={formPricePerUnit}
                        onChangeText={setFormPricePerUnit}
                        placeholder="15600"
                      />
                    </View>
                  </View>

                  <View style={styles.totalPreview}>
                    <Text style={styles.totalPreviewLabel}>Calculated Amount:</Text>
                    <Text style={styles.totalPreviewVal}>
                      ₦{Number(computedFeedAmount || 0).toLocaleString()}
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={{ marginBottom: 12 }}>
                  <Text style={styles.inputLabel}>Amount (₦) *</Text>
                  <TextInput
                    style={styles.textInput}
                    keyboardType="numeric"
                    value={formAmount}
                    onChangeText={setFormAmount}
                    placeholder="e.g. 25000"
                  />
                </View>
              )}

              {/* Expense Date */}
              <View style={{ marginBottom: 12 }}>
                <Text style={styles.inputLabel}>Expense Date *</Text>
                <TextInput
                  style={styles.textInput}
                  value={formDate}
                  onChangeText={setFormDate}
                  placeholder="YYYY-MM-DD"
                />
              </View>

              {/* Notes */}
              <View style={{ marginBottom: 16 }}>
                <Text style={styles.inputLabel}>Notes / Remarks</Text>
                <TextInput
                  style={[styles.textInput, { height: 60, textAlignVertical: 'top' }]}
                  multiline
                  value={formNotes}
                  onChangeText={setFormNotes}
                  placeholder="Optional details or invoice receipt info"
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
                onPress={handleCreate}
                disabled={submitting}
                style={styles.submitBtn}
              >
                <Text style={styles.submitBtnText}>
                  {submitting ? 'Recording...' : 'Record Expense'}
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
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fafafa',
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    padding: 10,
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
    fontSize: 14,
    fontWeight: '900',
    color: '#09090b',
    marginTop: 2,
  },
  kpiSub: {
    fontSize: 9,
    color: '#a1a1aa',
    marginTop: 1,
  },
  filterSection: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f4f4f5',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 36,
  },
  searchIcon: {
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 12,
    color: '#09090b',
    padding: 0,
  },
  categoryChips: {
    gap: 6,
    paddingTop: 10,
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
  },
  listWrap: {
    flex: 1,
  },
  listContent: {
    padding: 16,
    gap: 10,
  },
  centerBox: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 12,
    color: '#71717a',
    marginTop: 8,
  },
  emptyText: {
    fontSize: 13,
    color: '#a1a1aa',
  },
  expenseCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    padding: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  categoryWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  cardCategory: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
  },
  batchBadge: {
    backgroundColor: '#f4f4f5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  batchBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#27272a',
  },
  generalBadge: {
    backgroundColor: '#f4f4f5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  generalBadgeText: {
    fontSize: 10,
    color: '#71717a',
  },
  offlineBadge: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  offlineBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#d97706',
  },
  cardAmount: {
    fontSize: 15,
    fontWeight: '900',
    color: '#09090b',
  },
  cardDesc: {
    fontSize: 12,
    color: '#52525b',
    marginTop: 6,
    lineHeight: 16,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f4f4f5',
  },
  cardDate: {
    fontSize: 10,
    color: '#a1a1aa',
  },
  deleteBtn: {
    padding: 4,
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
  feedBox: {
    backgroundColor: '#fefce8',
    borderColor: '#fef08a',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  feedBoxTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400e',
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
  totalPreview: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#fef08a',
  },
  totalPreviewLabel: {
    fontSize: 11,
    color: '#92400e',
    fontWeight: '600',
  },
  totalPreviewVal: {
    fontSize: 14,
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
});

export default ExpensesScreen;
