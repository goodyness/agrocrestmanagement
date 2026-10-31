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
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {
  Users,
  UserCheck,
  Truck,
  Briefcase,
  ShieldCheck,
  ShieldAlert,
  Trash2,
  Plus,
  Search,
  X,
  Phone,
  Mail,
  MapPin,
  ChevronDown,
  ChevronUp,
  Check,
  Edit2,
  Building,
  Key,
  DollarSign,
  AlertTriangle,
} from 'lucide-react-native';
import {
  CustomerItem,
  SupplierItem,
  PersonUserItem,
  PeopleOverviewData,
  getPeopleOverview,
  getCustomers,
  createCustomer,
  updateCustomer,
  getSuppliers,
  createSupplier,
  updateSupplier,
  getPartners,
  enrollPartner,
  updatePartner,
  getSupervisors,
  enrollSupervisor,
  updateSupervisor,
  updateWorkerProfile,
  enrollWorker,
  suspendWorker,
  unsuspendWorker,
  deleteCustomer,
  deleteSupplier,
  deletePartner,
  deleteSupervisor,
  WorkerResponse,
  FarmBranch,
  getFarmBranches,
} from '../../api/auth';

type PeopleTab = 'workers' | 'customers' | 'suppliers' | 'partners' | 'supervisors';

interface PeopleScreenProps {
  token: string;
  initialTab?: PeopleTab;
  onWorkerSuspend?: (worker: WorkerResponse) => void;
  onWorkerUnsuspend?: (worker: WorkerResponse) => void;
  onClose?: () => void;
}

const CUSTOMER_TYPES = ['All', 'wholesaler', 'retailer', 'restaurant', 'regular', 'other'];

const SUPPLY_CATEGORIES = [
  'Feed',
  'Medication',
  'Vaccines',
  'Equipment',
  'Day-Old Chicks',
  'Packaging',
  'Other',
];

export const PeopleScreen: React.FC<PeopleScreenProps> = ({
  token,
  initialTab = 'workers',
  onWorkerSuspend,
  onWorkerUnsuspend,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<PeopleTab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustType, setSelectedCustType] = useState('All');

  // Overview data
  const [overview, setOverview] = useState<PeopleOverviewData | null>(null);
  const [branches, setBranches] = useState<FarmBranch[]>([]);

  // Create Modal states
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [branchDropdownOpen, setBranchDropdownOpen] = useState(false);
  const [typeDropdownOpen, setTypeDropdownOpen] = useState(false);

  // Form Fields - Generic
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formBranchId, setFormBranchId] = useState('');
  const [formPassword, setFormPassword] = useState('');

  // Customer specifics
  const [formCustType, setFormCustType] = useState('regular');
  const [formCreditLimit, setFormCreditLimit] = useState('');

  // Supplier specifics
  const [formSupplyTypes, setFormSupplyTypes] = useState<string[]>(['Feed']);
  const [formContactPerson, setFormContactPerson] = useState('');
  const [formNotes, setFormNotes] = useState('');

  // Edit Modal states
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [editingCategory, setEditingCategory] = useState<PeopleTab>('workers');

  const loadData = async () => {
    try {
      setLoading(true);
      const [ovData, brList] = await Promise.all([
        getPeopleOverview(token).catch(() => null),
        getFarmBranches(token).catch(() => []),
      ]);
      if (ovData) setOverview(ovData);
      setBranches(brList);
      if (brList.length > 0 && !formBranchId) {
        setFormBranchId(brList[0].id);
      }
    } catch (err) {
      console.warn('Failed to load people overview:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const toggleSupplyCategory = (cat: string) => {
    setFormSupplyTypes((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const resetForm = () => {
    setFormName('');
    setFormPhone('');
    setFormEmail('');
    setFormAddress('');
    setFormPassword('');
    setFormCustType('regular');
    setFormCreditLimit('');
    setFormSupplyTypes(['Feed']);
    setFormContactPerson('');
    setFormNotes('');
    setBranchDropdownOpen(false);
    setTypeDropdownOpen(false);
  };

  // Suspend worker state
  const [suspendModalOpen, setSuspendModalOpen] = useState(false);
  const [selectedWorkerForSuspend, setSelectedWorkerForSuspend] = useState<WorkerResponse | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [suspendDurationType, setSuspendDurationType] = useState<'days' | 'weeks' | 'months' | 'indefinite'>('days');
  const [suspendDurationValue, setSuspendDurationValue] = useState<number>(3);
  const [suspending, setSuspending] = useState(false);
  const [suspendError, setSuspendError] = useState<string | null>(null);

  const handleOpenCreateModal = () => {
    resetForm();
    if (branches.length > 0) setFormBranchId(branches[0].id);
    setCreateModalOpen(true);
  };

  const handleOpenSuspendModal = (worker: WorkerResponse) => {
    setSelectedWorkerForSuspend(worker);
    setSuspendReason('');
    setSuspendDurationType('days');
    setSuspendDurationValue(3);
    setSuspendError(null);
    setSuspendModalOpen(true);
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
      await suspendWorker(
        selectedWorkerForSuspend.id,
        {
          reason: suspendReason.trim(),
          duration_type: suspendDurationType,
          duration_value: suspendDurationType === 'indefinite' ? undefined : Number(suspendDurationValue),
        },
        token
      );
      const workerName = selectedWorkerForSuspend.full_name;
      const workerEmail = selectedWorkerForSuspend.email;
      const suspendedWorker = selectedWorkerForSuspend;
      setSuspendModalOpen(false);
      setSelectedWorkerForSuspend(null);
      Alert.alert(
        'Worker Suspended',
        `A suspension notice email has been dispatched to ${workerEmail || workerName}.`
      );
      loadData();
      onWorkerSuspend?.(suspendedWorker);
    } catch (err: any) {
      setSuspendError(err.message || 'Failed to suspend worker');
    } finally {
      setSuspending(false);
    }
  };

  const handleToggleSuspendWorker = (worker: WorkerResponse) => {
    if (worker.is_suspended) {
      Alert.alert(
        'Lift Suspension',
        `Are you sure you want to lift suspension for ${worker.full_name}?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Reactivate',
            onPress: async () => {
              try {
                await unsuspendWorker(worker.id, token);
                Alert.alert('Success', `${worker.full_name} is now active.`);
                loadData();
                onWorkerUnsuspend?.(worker);
              } catch (err: any) {
                Alert.alert('Error', err.message || 'Failed to lift suspension');
              }
            },
          },
        ]
      );
    } else {
      handleOpenSuspendModal(worker);
    }
  };

  const handleDeleteCustomer = (c: CustomerItem) => {
    Alert.alert(
      'Delete Customer',
      `Are you sure you want to delete ${c.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCustomer(c.id, token);
              loadData();
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to delete customer');
            }
          },
        },
      ]
    );
  };

  const handleDeleteSupplier = (s: SupplierItem) => {
    Alert.alert(
      'Delete Supplier',
      `Are you sure you want to delete supplier ${s.name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteSupplier(s.id, token);
              loadData();
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to delete supplier');
            }
          },
        },
      ]
    );
  };

  const handleDeletePartner = (p: PersonUserItem) => {
    Alert.alert(
      'Remove Partner',
      `Are you sure you want to remove partner ${p.full_name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await deletePartner(p.id, token);
              loadData();
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to remove partner');
            }
          },
        },
      ]
    );
  };

  const handleDeleteSupervisor = (sp: PersonUserItem) => {
    Alert.alert(
      'Remove Supervisor',
      `Are you sure you want to remove supervisor ${sp.full_name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteSupervisor(sp.id, token);
              loadData();
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to remove supervisor');
            }
          },
        },
      ]
    );
  };

  const handleCreateSubmit = async () => {
    if (!formName.trim()) {
      Alert.alert('Required', 'Please enter a name.');
      return;
    }

    try {
      setSubmitting(true);

      if (activeTab === 'customers') {
        await createCustomer(
          {
            name: formName.trim(),
            phone: formPhone.trim() || undefined,
            email: formEmail.trim() || undefined,
            customer_type: formCustType,
            address: formAddress.trim() || undefined,
            credit_limit: parseFloat(formCreditLimit) || 0,
          },
          token
        );
        Alert.alert('Success', `Customer "${formName}" created successfully!`);
      } else if (activeTab === 'suppliers') {
        if (!formPhone.trim()) {
          Alert.alert('Required', 'Please enter a phone number for the supplier.');
          setSubmitting(false);
          return;
        }
        await createSupplier(
          {
            name: formName.trim(),
            phone: formPhone.trim(),
            email: formEmail.trim() || undefined,
            address: formAddress.trim() || undefined,
            supply_types: formSupplyTypes.length > 0 ? formSupplyTypes : ['Other'],
            contact_person: formContactPerson.trim() || undefined,
            notes: formNotes.trim() || undefined,
          },
          token
        );
        Alert.alert('Success', `Supplier "${formName}" created successfully!`);
      } else if (activeTab === 'partners') {
        if (!formEmail.trim() || !formPassword.trim()) {
          Alert.alert('Required', 'Email and password are required for Partner access.');
          setSubmitting(false);
          return;
        }
        await enrollPartner(
          {
            full_name: formName.trim(),
            email: formEmail.trim().toLowerCase(),
            phone: formPhone.trim() || undefined,
            password: formPassword,
            branch_id: formBranchId || undefined,
          },
          token
        );
        Alert.alert('Success', `Partner "${formName}" enrolled! Welcome email sent.`);
      } else if (activeTab === 'supervisors') {
        if (!formEmail.trim() || !formPassword.trim()) {
          Alert.alert('Required', 'Email and password are required for Farm Supervisor.');
          setSubmitting(false);
          return;
        }
        await enrollSupervisor(
          {
            full_name: formName.trim(),
            email: formEmail.trim().toLowerCase(),
            phone: formPhone.trim() || undefined,
            password: formPassword,
            branch_id: formBranchId || undefined,
          },
          token
        );
        Alert.alert('Success', `Farm Supervisor "${formName}" enrolled! Welcome email sent.`);
      } else if (activeTab === 'workers') {
        if (!formEmail.trim() || !formPassword.trim()) {
          Alert.alert('Required', 'Email and password are required for Farm Worker.');
          setSubmitting(false);
          return;
        }
        await enrollWorker(
          {
            full_name: formName.trim(),
            email: formEmail.trim().toLowerCase(),
            phone: formPhone.trim() || '',
            password: formPassword,
            branch_id: formBranchId || (branches[0]?.id ?? ''),
          },
          token
        );
        Alert.alert('Success', `Worker "${formName}" enrolled! Welcome email sent.`);
      }

      setCreateModalOpen(false);
      resetForm();
      await loadData();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEdit = (item: any, category: PeopleTab) => {
    setEditingItem(item);
    setEditingCategory(category);
    setFormName(item.full_name || item.name || '');
    setFormPhone(item.phone || '');
    setFormEmail(item.email || '');
    setFormAddress(item.address || '');
    setFormBranchId(item.farm_id || item.branch_id || (branches[0]?.id ?? ''));
    setFormCustType(item.customer_type || 'regular');
    setFormCreditLimit(item.credit_limit ? String(item.credit_limit) : '');
    setFormSupplyTypes(item.supply_types || ['Feed']);
    setFormContactPerson(item.contact_person || '');
    setFormNotes(item.notes || '');
    setEditModalOpen(true);
  };

  const handleEditSubmit = async () => {
    if (!editingItem) return;
    try {
      setSubmitting(true);
      if (editingCategory === 'customers') {
        await updateCustomer(
          editingItem.id,
          {
            name: formName.trim(),
            phone: formPhone.trim() || undefined,
            email: formEmail.trim() || undefined,
            customer_type: formCustType,
            address: formAddress.trim() || undefined,
            credit_limit: parseFloat(formCreditLimit) || 0,
          },
          token
        );
        Alert.alert('Success', 'Customer updated!');
      } else if (editingCategory === 'suppliers') {
        await updateSupplier(
          editingItem.id,
          {
            name: formName.trim(),
            phone: formPhone.trim(),
            email: formEmail.trim() || undefined,
            address: formAddress.trim() || undefined,
            supply_types: formSupplyTypes,
            contact_person: formContactPerson.trim() || undefined,
            notes: formNotes.trim() || undefined,
          },
          token
        );
        Alert.alert('Success', 'Supplier updated!');
      } else if (editingCategory === 'partners') {
        await updatePartner(
          editingItem.id,
          {
            full_name: formName.trim(),
            phone: formPhone.trim() || undefined,
            branch_id: formBranchId || undefined,
          },
          token
        );
        Alert.alert('Success', 'Partner profile updated!');
      } else if (editingCategory === 'supervisors') {
        await updateSupervisor(
          editingItem.id,
          {
            full_name: formName.trim(),
            phone: formPhone.trim() || undefined,
            branch_id: formBranchId || undefined,
          },
          token
        );
        Alert.alert('Success', 'Supervisor profile updated!');
      } else if (editingCategory === 'workers') {
        await updateWorkerProfile(
          editingItem.id,
          {
            full_name: formName.trim(),
            phone: formPhone.trim() || undefined,
            branch_id: formBranchId || undefined,
          },
          token
        );
        Alert.alert('Success', 'Worker profile updated!');
      }

      setEditModalOpen(false);
      await loadData();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to update profile');
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered lists
  const filteredWorkers = useMemo(() => {
    const list = overview?.workers || [];
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      (w) =>
        w.full_name.toLowerCase().includes(q) ||
        w.email.toLowerCase().includes(q) ||
        (w.phone && w.phone.includes(q))
    );
  }, [overview?.workers, searchQuery]);

  const filteredCustomers = useMemo(() => {
    let list = overview?.customers || [];
    if (selectedCustType !== 'All') {
      list = list.filter((c) => c.customer_type.toLowerCase() === selectedCustType.toLowerCase());
    }
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        (c.address && c.address.toLowerCase().includes(q))
    );
  }, [overview?.customers, searchQuery, selectedCustType]);

  const filteredSuppliers = useMemo(() => {
    const list = overview?.suppliers || [];
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.phone.includes(q) ||
        (s.supply_types && s.supply_types.some((t) => t.toLowerCase().includes(q))) ||
        (s.contact_person && s.contact_person.toLowerCase().includes(q))
    );
  }, [overview?.suppliers, searchQuery]);

  const filteredPartners = useMemo(() => {
    const list = overview?.partners || [];
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      (p) =>
        p.full_name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        (p.phone && p.phone.includes(q))
    );
  }, [overview?.partners, searchQuery]);

  const filteredSupervisors = useMemo(() => {
    const list = overview?.supervisors || [];
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.phone && s.phone.includes(q))
    );
  }, [overview?.supervisors, searchQuery]);

  const counts = overview?.counts || {
    workers: 0,
    customers: 0,
    suppliers: 0,
    partners: 0,
    supervisors: 0,
    total: 0,
  };

  return (
    <View style={styles.container}>
      {/* Top Section Header matching Batches Screen */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>People &amp; Directory ({counts.total})</Text>
        <TouchableOpacity onPress={handleOpenCreateModal}>
          <Text style={styles.sectionActionText}>+ Add Person</Text>
        </TouchableOpacity>
      </View>

      {/* Horizontal Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabBar}
      >
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'workers' && styles.tabItemActive]}
          onPress={() => setActiveTab('workers')}
        >
          <UserCheck size={14} color={activeTab === 'workers' ? '#ffffff' : '#71717a'} />
          <Text style={[styles.tabText, activeTab === 'workers' && styles.tabTextActive]}>
            Workers ({counts.workers})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'customers' && styles.tabItemActive]}
          onPress={() => setActiveTab('customers')}
        >
          <Briefcase size={14} color={activeTab === 'customers' ? '#ffffff' : '#71717a'} />
          <Text style={[styles.tabText, activeTab === 'customers' && styles.tabTextActive]}>
            Customers ({counts.customers})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'suppliers' && styles.tabItemActive]}
          onPress={() => setActiveTab('suppliers')}
        >
          <Truck size={14} color={activeTab === 'suppliers' ? '#ffffff' : '#71717a'} />
          <Text style={[styles.tabText, activeTab === 'suppliers' && styles.tabTextActive]}>
            Suppliers ({counts.suppliers})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'partners' && styles.tabItemActive]}
          onPress={() => setActiveTab('partners')}
        >
          <Users size={14} color={activeTab === 'partners' ? '#ffffff' : '#71717a'} />
          <Text style={[styles.tabText, activeTab === 'partners' && styles.tabTextActive]}>
            Partners ({counts.partners})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'supervisors' && styles.tabItemActive]}
          onPress={() => setActiveTab('supervisors')}
        >
          <ShieldCheck size={14} color={activeTab === 'supervisors' ? '#ffffff' : '#71717a'} />
          <Text style={[styles.tabText, activeTab === 'supervisors' && styles.tabTextActive]}>
            Supervisors ({counts.supervisors})
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Search Bar */}
      <View style={styles.searchWrap}>
        <Search size={15} color="#71717a" style={{ marginRight: 8 }} />
        <TextInput
          placeholder={`Search ${activeTab}...`}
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

      {/* Optional Customer Type Filter Chips */}
      {activeTab === 'customers' && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterChips}
        >
          {CUSTOMER_TYPES.map((t) => (
            <TouchableOpacity
              key={t}
              onPress={() => setSelectedCustType(t)}
              style={[
                styles.filterChip,
                selectedCustType.toLowerCase() === t.toLowerCase() && styles.filterChipActive,
              ]}
            >
              <Text
                style={[
                  styles.filterChipText,
                  selectedCustType.toLowerCase() === t.toLowerCase() && styles.filterChipTextActive,
                ]}
              >
                {t.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Main List Container */}
      <View style={styles.listContent}>
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="small" color="#09090b" />
            <Text style={styles.loadingText}>Loading directory...</Text>
          </View>
        ) : null}

        {/* TAB 1: WORKERS */}
        {!loading && activeTab === 'workers' && (
          filteredWorkers.length === 0 ? (
            <View style={styles.emptyCard}>
              <UserCheck size={32} color="#a1a1aa" />
              <Text style={styles.emptyTitle}>No Workers Found</Text>
              <Text style={styles.emptySub}>Enroll farm staff to grant them task access.</Text>
            </View>
          ) : (
            filteredWorkers.map((w) => (
              <View key={w.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardHeaderLeft}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>{w.full_name.charAt(0).toUpperCase()}</Text>
                    </View>
                    <View>
                      <Text style={styles.cardTitle}>{w.full_name}</Text>
                      <Text style={styles.cardSub}>{w.email}</Text>
                    </View>
                  </View>
                  <View style={styles.cardHeaderRight}>
                    <TouchableOpacity
                      style={[
                        styles.suspendActionBtn,
                        w.is_suspended ? styles.unsuspendActionBtn : styles.suspendActionBtnOutline,
                      ]}
                      onPress={() => handleToggleSuspendWorker(w)}
                    >
                      {w.is_suspended ? (
                        <>
                          <ShieldCheck size={12} color="#16a34a" />
                          <Text style={styles.unsuspendActionBtnText}>Lift</Text>
                        </>
                      ) : (
                        <>
                          <ShieldAlert size={12} color="#dc2626" />
                          <Text style={styles.suspendActionBtnText}>Suspend</Text>
                        </>
                      )}
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.editBtn}
                      onPress={() => handleOpenEdit(w, 'workers')}
                    >
                      <Edit2 size={12} color="#09090b" />
                      <Text style={styles.editBtnText}>Edit</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.cardMetaRow}>
                  <View style={styles.metaItem}>
                    <Building size={12} color="#71717a" />
                    <Text style={styles.metaText}>{w.branch_name || 'Unassigned'}</Text>
                  </View>
                  {w.phone && (
                    <View style={styles.metaItem}>
                      <Phone size={12} color="#71717a" />
                      <Text style={styles.metaText}>{w.phone}</Text>
                    </View>
                  )}
                  <View
                    style={[
                      styles.statusPill,
                      w.is_suspended ? styles.statusPillRed : styles.statusPillGreen,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        w.is_suspended ? { color: '#dc2626' } : { color: '#16a34a' },
                      ]}
                    >
                      {w.is_suspended ? 'Suspended' : 'Active'}
                    </Text>
                  </View>
                </View>
              </View>
            ))
          )
        )}

        {/* TAB 2: CUSTOMERS */}
        {!loading && activeTab === 'customers' && (
          filteredCustomers.length === 0 ? (
            <View style={styles.emptyCard}>
              <Briefcase size={32} color="#a1a1aa" />
              <Text style={styles.emptyTitle}>No Customers Found</Text>
              <Text style={styles.emptySub}>Add egg buyers, wholesalers, and regular buyers.</Text>
            </View>
          ) : (
            filteredCustomers.map((c) => (
              <View key={c.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardHeaderLeft}>
                    <View style={[styles.avatar, { backgroundColor: '#fef3c7' }]}>
                      <Text style={[styles.avatarText, { color: '#d97706' }]}>
                        {c.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={styles.cardTitle}>{c.name}</Text>
                        <View style={styles.typeBadge}>
                          <Text style={styles.typeBadgeText}>
                            {c.customer_type.toUpperCase()}
                          </Text>
                        </View>
                      </View>
                      {c.email ? <Text style={styles.cardSub}>{c.email}</Text> : null}
                    </View>
                  </View>
                  <View style={styles.cardHeaderRight}>
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => handleDeleteCustomer(c)}
                    >
                      <Trash2 size={13} color="#dc2626" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.editBtn}
                      onPress={() => handleOpenEdit(c, 'customers')}
                    >
                      <Edit2 size={12} color="#09090b" />
                      <Text style={styles.editBtnText}>Edit</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.cardMetaRow}>
                  {c.phone && (
                    <View style={styles.metaItem}>
                      <Phone size={12} color="#71717a" />
                      <Text style={styles.metaText}>{c.phone}</Text>
                    </View>
                  )}
                  {c.address && (
                    <View style={styles.metaItem}>
                      <MapPin size={12} color="#71717a" />
                      <Text style={styles.metaText} numberOfLines={1}>{c.address}</Text>
                    </View>
                  )}
                </View>

                <View style={styles.cardBalanceRow}>
                  <Text style={styles.balanceLabel}>
                    Credit Limit: <Text style={{ fontWeight: '700', color: '#09090b' }}>₦{Number(c.credit_limit || 0).toLocaleString()}</Text>
                  </Text>
                  <Text style={styles.balanceLabel}>
                    Balance Due:{' '}
                    <Text
                      style={{
                        fontWeight: '800',
                        color: (c.outstanding_balance || 0) > 0 ? '#dc2626' : '#16a34a',
                      }}
                    >
                      ₦{Number(c.outstanding_balance || 0).toLocaleString()}
                    </Text>
                  </Text>
                </View>
              </View>
            ))
          )
        )}

        {/* TAB 3: SUPPLIERS */}
        {!loading && activeTab === 'suppliers' && (
          filteredSuppliers.length === 0 ? (
            <View style={styles.emptyCard}>
              <Truck size={32} color="#a1a1aa" />
              <Text style={styles.emptyTitle}>No Suppliers Found</Text>
              <Text style={styles.emptySub}>Add feed mills, medication vendors, and equipment sources.</Text>
            </View>
          ) : (
            filteredSuppliers.map((s) => (
              <View key={s.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardHeaderLeft}>
                    <View style={[styles.avatar, { backgroundColor: '#e0e7ff' }]}>
                      <Text style={[styles.avatarText, { color: '#4338ca' }]}>
                        {s.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View>
                      <Text style={styles.cardTitle}>{s.name}</Text>
                      {s.contact_person ? (
                        <Text style={styles.cardSub}>Contact: {s.contact_person}</Text>
                      ) : null}
                    </View>
                  </View>
                  <View style={styles.cardHeaderRight}>
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => handleDeleteSupplier(s)}
                    >
                      <Trash2 size={13} color="#dc2626" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.editBtn}
                      onPress={() => handleOpenEdit(s, 'suppliers')}
                    >
                      <Edit2 size={12} color="#09090b" />
                      <Text style={styles.editBtnText}>Edit</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Supply Types Chips */}
                <View style={styles.chipsRow}>
                  {s.supply_types.map((cat, idx) => (
                    <View key={idx} style={styles.supplyChip}>
                      <Text style={styles.supplyChipText}>{cat}</Text>
                    </View>
                  ))}
                </View>

                <View style={styles.cardMetaRow}>
                  <View style={styles.metaItem}>
                    <Phone size={12} color="#71717a" />
                    <Text style={styles.metaText}>{s.phone}</Text>
                  </View>
                  {s.email && (
                    <View style={styles.metaItem}>
                      <Mail size={12} color="#71717a" />
                      <Text style={styles.metaText}>{s.email}</Text>
                    </View>
                  )}
                  {s.address && (
                    <View style={styles.metaItem}>
                      <MapPin size={12} color="#71717a" />
                      <Text style={styles.metaText} numberOfLines={1}>{s.address}</Text>
                    </View>
                  )}
                </View>

                {s.notes && (
                  <Text style={styles.cardNotes}>&ldquo;{s.notes}&rdquo;</Text>
                )}
              </View>
            ))
          )
        )}

        {/* TAB 4: PARTNERS */}
        {!loading && activeTab === 'partners' && (
          filteredPartners.length === 0 ? (
            <View style={styles.emptyCard}>
              <Users size={32} color="#a1a1aa" />
              <Text style={styles.emptyTitle}>No Partners Enrolled</Text>
              <Text style={styles.emptySub}>
                Enrol equity partners to provide transparent view into batch performance.
              </Text>
            </View>
          ) : (
            filteredPartners.map((p) => (
              <View key={p.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardHeaderLeft}>
                    <View style={[styles.avatar, { backgroundColor: '#f3e8ff' }]}>
                      <Text style={[styles.avatarText, { color: '#7e22ce' }]}>
                        {p.full_name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View>
                      <Text style={styles.cardTitle}>{p.full_name}</Text>
                      <Text style={styles.cardSub}>{p.email}</Text>
                    </View>
                  </View>
                  <View style={styles.cardHeaderRight}>
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => handleDeletePartner(p)}
                    >
                      <Trash2 size={13} color="#dc2626" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.editBtn}
                      onPress={() => handleOpenEdit(p, 'partners')}
                    >
                      <Edit2 size={12} color="#09090b" />
                      <Text style={styles.editBtnText}>Edit</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.cardMetaRow}>
                  <View style={styles.metaItem}>
                    <Building size={12} color="#71717a" />
                    <Text style={styles.metaText}>{p.branch_name || 'All Branches'}</Text>
                  </View>
                  {p.phone && (
                    <View style={styles.metaItem}>
                      <Phone size={12} color="#71717a" />
                      <Text style={styles.metaText}>{p.phone}</Text>
                    </View>
                  )}
                  <View style={[styles.statusPill, styles.statusPillGreen]}>
                    <Text style={[styles.statusPillText, { color: '#16a34a' }]}>Partner</Text>
                  </View>
                </View>
              </View>
            ))
          )
        )}

        {/* TAB 5: SUPERVISORS */}
        {!loading && activeTab === 'supervisors' && (
          filteredSupervisors.length === 0 ? (
            <View style={styles.emptyCard}>
              <ShieldCheck size={32} color="#a1a1aa" />
              <Text style={styles.emptyTitle}>No Farm Supervisors Found</Text>
              <Text style={styles.emptySub}>
                Enrol site supervisors to manage operations across specific farm branches.
              </Text>
            </View>
          ) : (
            filteredSupervisors.map((s) => (
              <View key={s.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={styles.cardHeaderLeft}>
                    <View style={[styles.avatar, { backgroundColor: '#ecfdf5' }]}>
                      <Text style={[styles.avatarText, { color: '#047857' }]}>
                        {s.full_name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View>
                      <Text style={styles.cardTitle}>{s.full_name}</Text>
                      <Text style={styles.cardSub}>{s.email}</Text>
                    </View>
                  </View>
                  <View style={styles.cardHeaderRight}>
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => handleDeleteSupervisor(s)}
                    >
                      <Trash2 size={13} color="#dc2626" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.editBtn}
                      onPress={() => handleOpenEdit(s, 'supervisors')}
                    >
                      <Edit2 size={12} color="#09090b" />
                      <Text style={styles.editBtnText}>Edit</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.cardMetaRow}>
                  <View style={styles.metaItem}>
                    <Building size={12} color="#71717a" />
                    <Text style={styles.metaText}>{s.branch_name || 'All Branches'}</Text>
                  </View>
                  {s.phone && (
                    <View style={styles.metaItem}>
                      <Phone size={12} color="#71717a" />
                      <Text style={styles.metaText}>{s.phone}</Text>
                    </View>
                  )}
                  <View style={[styles.statusPill, styles.statusPillGreen]}>
                    <Text style={[styles.statusPillText, { color: '#16a34a' }]}>Supervisor</Text>
                  </View>
                </View>
              </View>
            ))
          )
        )}
      </View>

      {/* CREATE MODAL */}
      <Modal visible={createModalOpen} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {activeTab === 'customers'
                  ? 'Add New Customer'
                  : activeTab === 'suppliers'
                  ? 'Add New Supplier'
                  : activeTab === 'partners'
                  ? 'Enrol Partner'
                  : activeTab === 'supervisors'
                  ? 'Enrol Farm Supervisor'
                  : 'Enroll Frontline Worker'}
              </Text>
              <TouchableOpacity onPress={() => setCreateModalOpen(false)}>
                <X size={20} color="#71717a" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 480 }}>
              {/* Full Name */}
              <Text style={styles.inputLabel}>
                {activeTab === 'suppliers' || activeTab === 'customers' ? 'Business / Full Name *' : 'Full Name *'}
              </Text>
              <TextInput
                placeholder="e.g. Mama Ngozi Egg Depot"
                placeholderTextColor="#a1a1aa"
                value={formName}
                onChangeText={setFormName}
                style={styles.textInput}
              />

              {/* Phone */}
              <Text style={styles.inputLabel}>
                Phone Number {activeTab === 'suppliers' ? '*' : '(Optional)'}
              </Text>
              <TextInput
                placeholder="08012345678"
                placeholderTextColor="#a1a1aa"
                value={formPhone}
                onChangeText={setFormPhone}
                keyboardType="phone-pad"
                style={styles.textInput}
              />

              {/* Email */}
              <Text style={styles.inputLabel}>
                Email Address {['partners', 'supervisors', 'workers'].includes(activeTab) ? '*' : '(Optional)'}
              </Text>
              <TextInput
                placeholder="name@example.com"
                placeholderTextColor="#a1a1aa"
                value={formEmail}
                onChangeText={setFormEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                style={styles.textInput}
              />

              {/* Customer Type Picker */}
              {activeTab === 'customers' && (
                <>
                  <Text style={styles.inputLabel}>Customer Type</Text>
                  <TouchableOpacity
                    style={styles.dropdownBtn}
                    onPress={() => setTypeDropdownOpen(!typeDropdownOpen)}
                  >
                    <Text style={styles.dropdownBtnText}>{formCustType.toUpperCase()}</Text>
                    {typeDropdownOpen ? <ChevronUp size={16} color="#71717a" /> : <ChevronDown size={16} color="#71717a" />}
                  </TouchableOpacity>
                  {typeDropdownOpen && (
                    <View style={styles.dropdownMenu}>
                      {['regular', 'wholesaler', 'retailer', 'restaurant', 'other'].map((ct) => (
                        <TouchableOpacity
                          key={ct}
                          style={styles.dropdownItem}
                          onPress={() => {
                            setFormCustType(ct);
                            setTypeDropdownOpen(false);
                          }}
                        >
                          <Text style={styles.dropdownItemText}>{ct.toUpperCase()}</Text>
                          {formCustType === ct && <Check size={14} color="#09090b" />}
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}

                  <Text style={styles.inputLabel}>Credit Limit (₦)</Text>
                  <TextInput
                    placeholder="0"
                    placeholderTextColor="#a1a1aa"
                    value={formCreditLimit}
                    onChangeText={setFormCreditLimit}
                    keyboardType="numeric"
                    style={styles.textInput}
                  />
                </>
              )}

              {/* Supplier Multi-Categories */}
              {activeTab === 'suppliers' && (
                <>
                  <Text style={styles.inputLabel}>Supply Categories (Select all that apply) *</Text>
                  <View style={styles.chipsWrap}>
                    {SUPPLY_CATEGORIES.map((cat) => {
                      const selected = formSupplyTypes.includes(cat);
                      return (
                        <TouchableOpacity
                          key={cat}
                          style={[styles.supplyToggle, selected && styles.supplyToggleActive]}
                          onPress={() => toggleSupplyCategory(cat)}
                        >
                          <Text
                            style={[
                              styles.supplyToggleText,
                              selected && styles.supplyToggleTextActive,
                            ]}
                          >
                            {selected ? `✓ ${cat}` : cat}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={styles.inputLabel}>Contact Person (Optional)</Text>
                  <TextInput
                    placeholder="e.g. Alhaji Bello"
                    placeholderTextColor="#a1a1aa"
                    value={formContactPerson}
                    onChangeText={setFormContactPerson}
                    style={styles.textInput}
                  />

                  <Text style={styles.inputLabel}>Notes / Delivery Terms (Optional)</Text>
                  <TextInput
                    placeholder="Delivers layer mash weekly, payment terms..."
                    placeholderTextColor="#a1a1aa"
                    value={formNotes}
                    onChangeText={setFormNotes}
                    style={styles.textInput}
                  />
                </>
              )}

              {/* Address (Customers & Suppliers) */}
              {(activeTab === 'customers' || activeTab === 'suppliers') && (
                <>
                  <Text style={styles.inputLabel}>Physical Address (Optional)</Text>
                  <TextInput
                    placeholder="Market stall, warehouse or street address"
                    placeholderTextColor="#a1a1aa"
                    value={formAddress}
                    onChangeText={setFormAddress}
                    style={styles.textInput}
                  />
                </>
              )}

              {/* Branch Picker (Partners, Supervisors, Workers) */}
              {['partners', 'supervisors', 'workers'].includes(activeTab) && (
                <>
                  <Text style={styles.inputLabel}>Assigned Farm Branch</Text>
                  <TouchableOpacity
                    style={styles.dropdownBtn}
                    onPress={() => setBranchDropdownOpen(!branchDropdownOpen)}
                  >
                    <Text style={styles.dropdownBtnText}>
                      {branches.find((b) => b.id === formBranchId)?.name || 'All Branches'}
                    </Text>
                    {branchDropdownOpen ? <ChevronUp size={16} color="#71717a" /> : <ChevronDown size={16} color="#71717a" />}
                  </TouchableOpacity>
                  {branchDropdownOpen && (
                    <View style={styles.dropdownMenu}>
                      {activeTab === 'partners' && (
                        <TouchableOpacity
                          style={styles.dropdownItem}
                          onPress={() => {
                            setFormBranchId('');
                            setBranchDropdownOpen(false);
                          }}
                        >
                          <Text style={styles.dropdownItemText}>All Branches</Text>
                          {!formBranchId && <Check size={14} color="#09090b" />}
                        </TouchableOpacity>
                      )}
                      {branches.map((b) => (
                        <TouchableOpacity
                          key={b.id}
                          style={styles.dropdownItem}
                          onPress={() => {
                            setFormBranchId(b.id);
                            setBranchDropdownOpen(false);
                          }}
                        >
                          <Text style={styles.dropdownItemText}>{b.name}</Text>
                          {formBranchId === b.id && <Check size={14} color="#09090b" />}
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}

                  <Text style={styles.inputLabel}>Password for User Login *</Text>
                  <TextInput
                    placeholder="Enter plain password"
                    placeholderTextColor="#a1a1aa"
                    value={formPassword}
                    onChangeText={setFormPassword}
                    secureTextEntry
                    style={styles.textInput}
                  />
                  <Text style={styles.inputHint}>
                    ✉️ An automated welcome email containing their credentials will be sent.
                  </Text>
                </>
              )}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setCreateModalOpen(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleCreateSubmit}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.submitBtnText}>Create Profile</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* EDIT MODAL */}
      <Modal visible={editModalOpen} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Profile</Text>
              <TouchableOpacity onPress={() => setEditModalOpen(false)}>
                <X size={20} color="#71717a" />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets={true}
              contentContainerStyle={{ paddingBottom: 24 }}
              style={{ maxHeight: 440 }}
            >
              <Text style={styles.inputLabel}>Full Name / Business Name</Text>
              <TextInput
                value={formName}
                onChangeText={setFormName}
                style={styles.textInput}
              />

              <Text style={styles.inputLabel}>Phone Number</Text>
              <TextInput
                value={formPhone}
                onChangeText={setFormPhone}
                keyboardType="phone-pad"
                style={styles.textInput}
              />

              {editingCategory === 'customers' && (
                <>
                  <Text style={styles.inputLabel}>Customer Type</Text>
                  <TouchableOpacity
                    style={styles.dropdownBtn}
                    onPress={() => setTypeDropdownOpen(!typeDropdownOpen)}
                  >
                    <Text style={styles.dropdownBtnText}>{formCustType.toUpperCase()}</Text>
                    {typeDropdownOpen ? <ChevronUp size={16} color="#71717a" /> : <ChevronDown size={16} color="#71717a" />}
                  </TouchableOpacity>
                  {typeDropdownOpen && (
                    <View style={styles.dropdownMenu}>
                      {['regular', 'wholesaler', 'retailer', 'restaurant', 'other'].map((ct) => (
                        <TouchableOpacity
                          key={ct}
                          style={styles.dropdownItem}
                          onPress={() => {
                            setFormCustType(ct);
                            setTypeDropdownOpen(false);
                          }}
                        >
                          <Text style={styles.dropdownItemText}>{ct.toUpperCase()}</Text>
                          {formCustType === ct && <Check size={14} color="#09090b" />}
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}

                  <Text style={styles.inputLabel}>Credit Limit (₦)</Text>
                  <TextInput
                    value={formCreditLimit}
                    onChangeText={setFormCreditLimit}
                    keyboardType="numeric"
                    style={styles.textInput}
                  />

                  <Text style={styles.inputLabel}>Address</Text>
                  <TextInput
                    value={formAddress}
                    onChangeText={setFormAddress}
                    style={styles.textInput}
                  />
                </>
              )}

              {editingCategory === 'suppliers' && (
                <>
                  <Text style={styles.inputLabel}>Supply Categories</Text>
                  <View style={styles.chipsWrap}>
                    {SUPPLY_CATEGORIES.map((cat) => {
                      const selected = formSupplyTypes.includes(cat);
                      return (
                        <TouchableOpacity
                          key={cat}
                          style={[styles.supplyToggle, selected && styles.supplyToggleActive]}
                          onPress={() => toggleSupplyCategory(cat)}
                        >
                          <Text
                            style={[
                              styles.supplyToggleText,
                              selected && styles.supplyToggleTextActive,
                            ]}
                          >
                            {selected ? `✓ ${cat}` : cat}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={styles.inputLabel}>Contact Person</Text>
                  <TextInput
                    value={formContactPerson}
                    onChangeText={setFormContactPerson}
                    style={styles.textInput}
                  />

                  <Text style={styles.inputLabel}>Address</Text>
                  <TextInput
                    value={formAddress}
                    onChangeText={setFormAddress}
                    style={styles.textInput}
                  />

                  <Text style={styles.inputLabel}>Notes</Text>
                  <TextInput
                    value={formNotes}
                    onChangeText={setFormNotes}
                    style={styles.textInput}
                  />
                </>
              )}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setEditModalOpen(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleEditSubmit}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.submitBtnText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* SUSPEND WORKER MODAL CONTAINER */}
      <Modal
        visible={suspendModalOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setSuspendModalOpen(false);
          setSelectedWorkerForSuspend(null);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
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
                  setSuspendModalOpen(false);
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
              style={[styles.textInput, { height: 75, textAlignVertical: 'top', paddingTop: 8 }]}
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
                  style={styles.textInput}
                  keyboardType="number-pad"
                  value={String(suspendDurationValue)}
                  onChangeText={(val) => setSuspendDurationValue(Math.max(1, parseInt(val) || 1))}
                />
              </View>
            ) : (
              <View style={styles.indefiniteNoticeBox}>
                <Text style={styles.indefiniteNoticeText}>
                  Worker will remain suspended until you explicitly tap &ldquo;Lift Suspension&rdquo;.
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
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
    marginBottom: 10,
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
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 0,
    paddingVertical: 4,
    gap: 8,
    marginBottom: 8,
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
  },
  tabItemActive: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  tabTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    marginHorizontal: 0,
    marginTop: 2,
    marginBottom: 12,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#09090b',
  },
  filterChips: {
    paddingHorizontal: 0,
    paddingBottom: 8,
    gap: 6,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
  },
  filterChipActive: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  filterChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
  },
  filterChipTextActive: {
    color: '#ffffff',
  },
  listContent: {
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 24,
  },
  centerBox: {
    padding: 30,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 12,
    color: '#71717a',
    marginTop: 8,
  },
  emptyCard: {
    padding: 32,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    marginTop: 4,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#09090b',
    marginTop: 8,
  },
  emptySub: {
    fontSize: 12,
    color: '#71717a',
    textAlign: 'center',
    marginTop: 4,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    marginHorizontal: 0,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#09090b',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
  },
  cardSub: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 1,
  },

  cardHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  deleteBtn: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#fca5a5',
  },
  suspendActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
  },
  suspendActionBtnOutline: {
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
  },
  unsuspendActionBtn: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  suspendActionBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#dc2626',
  },
  unsuspendActionBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#16a34a',
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
  },
  editBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#09090b',
  },
  typeBadge: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  typeBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#b45309',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 8,
  },
  supplyChip: {
    backgroundColor: '#eef2ff',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  supplyChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#4338ca',
  },
  cardMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  statusPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 'auto',
  },
  statusPillGreen: {
    backgroundColor: '#dcfce7',
  },
  statusPillRed: {
    backgroundColor: '#fee2e2',
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
  },
  cardBalanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  balanceLabel: {
    fontSize: 11,
    color: '#71717a',
  },
  cardNotes: {
    fontSize: 11,
    fontStyle: 'italic',
    color: '#64748b',
    marginTop: 6,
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
    padding: 16,
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#09090b',
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
    marginTop: 8,
    marginBottom: 4,
  },
  inputHint: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 4,
    fontStyle: 'italic',
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    backgroundColor: '#f8fafc',
    color: '#09090b',
  },
  dropdownBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: '#f8fafc',
  },
  dropdownBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#09090b',
  },
  dropdownMenu: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    backgroundColor: '#ffffff',
    marginTop: 4,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  dropdownItemText: {
    fontSize: 12,
    color: '#09090b',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
    marginBottom: 6,
  },
  supplyToggle: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  supplyToggleActive: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  supplyToggleText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
  },
  supplyToggleTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cancelBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  submitBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: '#09090b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
    marginBottom: 12,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#09090b',
    textTransform: 'uppercase',
  },
  formModalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '85%',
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
  subFieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#71717a',
    marginBottom: 4,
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
    opacity: 0.6,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  errorBox: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  errorText: {
    color: '#dc2626',
    fontSize: 12,
    fontWeight: '600',
  },
});

export default PeopleScreen;
