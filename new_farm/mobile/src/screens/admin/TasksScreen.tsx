import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Modal,
  RefreshControl,
  TextInput,
  Alert,
  Switch,
  Platform,
} from 'react-native';
import {
  ArrowLeft,
  CheckSquare,
  Plus,
  Clock,
  Calendar,
  Repeat,
  CheckCircle2,
  Trash2,
  User,
  Building2,
  AlertCircle,
  ChevronDown,
  X,
  Check,
} from 'lucide-react-native';
import {
  TaskItem,
  TaskPriority,
  TaskTargetType,
  FarmBranch,
  EnrolledWorker,
  getAdminTasks,
  createAdminTask,
  toggleWorkerTask,
  deleteAdminTask,
  getEnrolledWorkers,
} from '../../api/auth';

interface TasksScreenProps {
  token: string;
  onClose: () => void;
  branches: FarmBranch[];
  workers: EnrolledWorker[];
}

const TASK_TYPES = [
  'General Farm Routine',
  'Pen Flushing & Bedding Refresh',
  'Biosecurity & Footbath Refresh',
  'Feeding & Water Dispensing',
  'Egg Collection & Crating',
  'Medication & Vaccination',
  'Equipment & Nipple Line Sweep',
  'Health & Observation Sweep',
  'Deep House Disinfection',
];

const SCHEDULE_PRESETS = [
  { id: '0', label: 'Today (Immediate)', days: 0 },
  { id: '1', label: 'Tomorrow (+1 Day)', days: 1 },
  { id: '2', label: 'In 2 Days (+2 Days)', days: 2 },
  { id: '3', label: 'In 3 Days (+3 Days)', days: 3 },
  { id: '7', label: 'In 1 Week (+7 Days)', days: 7 },
  { id: '14', label: 'In 2 Weeks (+14 Days)', days: 14 },
  { id: 'custom', label: 'Custom Date...', days: -1 },
];

export const TasksScreen: React.FC<TasksScreenProps> = ({
  token,
  onClose,
  branches,
  workers,
}) => {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'completed' | 'recurring'>('all');
  const [selectedBranchFilter, setSelectedBranchFilter] = useState<string>('all');
  const [branchFilterModalOpen, setBranchFilterModalOpen] = useState(false);

  // Live worker list
  const [workerList, setWorkerList] = useState<EnrolledWorker[]>(workers || []);

  // Assign Task Modal States
  const [modalVisible, setModalVisible] = useState(false);
  const [targetType, setTargetType] = useState<TaskTargetType>('all_branches');
  const [selectedBranchId, setSelectedBranchId] = useState<string>(branches[0]?.id || '');
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>('');

  // Dropdown open states in Modal
  const [branchPickerOpen, setBranchPickerOpen] = useState(false);
  const [workerPickerOpen, setWorkerPickerOpen] = useState(false);
  const [taskTypePickerOpen, setTaskTypePickerOpen] = useState(false);
  const [priorityPickerOpen, setPriorityPickerOpen] = useState(false);
  const [schedulePickerOpen, setSchedulePickerOpen] = useState(false);

  // Form inputs
  const [taskType, setTaskType] = useState<string>(TASK_TYPES[0]);
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('normal');

  // Schedule states
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>('0');
  const [customDueDateStr, setCustomDueDateStr] = useState<string>(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().slice(0, 10);
  });

  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceIntervalDays, setRecurrenceIntervalDays] = useState<number>(3);
  const [savingTask, setSavingTask] = useState(false);
  const [actionTaskId, setActionTaskId] = useState<string | null>(null);

  const loadTasks = async () => {
    try {
      setLoading(true);
      const params: any = {};
      if (selectedBranchFilter !== 'all') {
        params.farm_id = selectedBranchFilter;
      }
      const data = await getAdminTasks(params, token);
      setTasks(data);
    } catch (err: any) {
      Alert.alert('Load Error', err?.message || 'Failed to load task roster');
    } finally {
      setLoading(false);
    }
  };

  const loadWorkers = async () => {
    try {
      const fetched = await getEnrolledWorkers(token);
      if (Array.isArray(fetched) && fetched.length > 0) {
        setWorkerList(fetched);
      }
    } catch {
      // Fallback to workers prop
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadTasks(), loadWorkers()]);
    setRefreshing(false);
  };

  useEffect(() => {
    loadTasks();
    loadWorkers();
  }, [selectedBranchFilter]);

  // Eligible workers for selected branch (supporting both branch_id and farm_id)
  const effectiveWorkers = workerList.length > 0 ? workerList : workers;
  const modalEligibleWorkers = effectiveWorkers.filter(
    (w) =>
      !selectedBranchId ||
      w.branch_id === selectedBranchId ||
      (w as any).farm_id === selectedBranchId
  );

  const handleCreateTask = async () => {
    if (!title.trim()) {
      Alert.alert('Validation Error', 'Task title cannot be empty.');
      return;
    }
    if (targetType === 'branch' && !selectedBranchId) {
      Alert.alert('Validation Error', 'Please select a farm branch for this task.');
      return;
    }
    if (targetType === 'individual' && !selectedWorkerId) {
      Alert.alert('Validation Error', 'Please select an enrolled worker to assign this task.');
      return;
    }

    // Determine due date
    let dueDateIso: string;
    if (selectedScheduleId === 'custom') {
      const trimmed = customDueDateStr.trim();
      const parsed = new Date(trimmed);
      if (isNaN(parsed.getTime())) {
        Alert.alert('Validation Error', 'Please enter a valid due date (YYYY-MM-DD).');
        return;
      }
      dueDateIso = parsed.toISOString();
    } else {
      const preset = SCHEDULE_PRESETS.find((s) => s.id === selectedScheduleId);
      const days = preset ? preset.days : 0;
      const d = new Date();
      d.setDate(d.getDate() + days);
      dueDateIso = d.toISOString();
    }

    setSavingTask(true);
    try {
      await createAdminTask(
        {
          target_type: targetType,
          task_type: taskType,
          title: title.trim(),
          instructions: instructions.trim() || undefined,
          priority: priority,
          due_date: dueDateIso,
          farm_id: targetType === 'all_branches' ? undefined : selectedBranchId,
          assigned_to_id: targetType === 'individual' ? selectedWorkerId : undefined,
          is_recurring: isRecurring,
          recurrence_interval_days: isRecurring ? Number(recurrenceIntervalDays) || 3 : undefined,
        },
        token
      );

      Alert.alert('Success', 'Operational task assigned successfully.');
      setModalVisible(false);
      resetModalForm();
      await loadTasks();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to create task');
    } finally {
      setSavingTask(false);
    }
  };

  const resetModalForm = () => {
    setTitle('');
    setInstructions('');
    setPriority('normal');
    setIsRecurring(false);
    setRecurrenceIntervalDays(3);
    setSelectedScheduleId('0');
    setTargetType('all_branches');
    if (branches.length > 0) setSelectedBranchId(branches[0].id);
    setSelectedWorkerId('');
    closeAllDropdowns();
  };

  const closeAllDropdowns = () => {
    setBranchPickerOpen(false);
    setWorkerPickerOpen(false);
    setTaskTypePickerOpen(false);
    setPriorityPickerOpen(false);
    setSchedulePickerOpen(false);
  };

  const handleToggle = async (task: TaskItem) => {
    if (task.status === 'completed') {
      Alert.alert('Task Completed', 'This task has already been completed and cannot be unmarked.');
      return;
    }
    try {
      setActionTaskId(task.id);
      const updated = await toggleWorkerTask(task.id, token);
      if (task.is_recurring) {
        await loadTasks();
      } else {
        setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
      }
    } catch (err: any) {
      Alert.alert('Task Error', err?.message || 'Could not update task status');
    } finally {
      setActionTaskId(null);
    }
  };

  const handleDelete = (task: TaskItem) => {
    Alert.alert(
      'Delete Task',
      `Are you sure you want to remove "${task.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setActionTaskId(task.id);
              await deleteAdminTask(task.id, token);
              setTasks((prev) => prev.filter((t) => t.id !== task.id));
            } catch (err: any) {
              Alert.alert('Delete Error', err?.message || 'Could not delete task');
            } finally {
              setActionTaskId(null);
            }
          },
        },
      ]
    );
  };

  const filteredTasks = tasks.filter((t) => {
    if (activeTab === 'pending') return t.status !== 'completed';
    if (activeTab === 'completed') return t.status === 'completed';
    if (activeTab === 'recurring') return t.is_recurring;
    return true;
  });

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'completed').length;
  const pendingTasks = totalTasks - completedTasks;
  const recurringTasksCount = tasks.filter((t) => t.is_recurring).length;

  const getPriorityLabel = (p: TaskPriority) => {
    switch (p) {
      case 'urgent':
        return 'Urgent (Critical / Outbreak)';
      case 'high':
        return 'High (Priority Operation)';
      case 'normal':
        return 'Normal (Standard Chore)';
      case 'low':
        return 'Low (Non-urgent Routine)';
    }
  };

  const getPriorityColor = (p: TaskPriority) => {
    switch (p) {
      case 'urgent':
        return '#dc2626';
      case 'high':
        return '#b45309';
      case 'normal':
        return '#0284c7';
      case 'low':
        return '#71717a';
    }
  };

  const selectedSchedulePreset = SCHEDULE_PRESETS.find((s) => s.id === selectedScheduleId);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={onClose}>
          <ArrowLeft size={22} color="#09090b" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Tasks &amp; Routines Engine</Text>
          <Text style={styles.headerSubtitle}>
            Operational duties, branch tasks &amp; recurring schedules
          </Text>
        </View>
        <TouchableOpacity
          style={styles.newTaskBtn}
          onPress={() => setModalVisible(true)}
          activeOpacity={0.8}
        >
          <Plus size={16} color="#ffffff" />
          <Text style={styles.newTaskBtnText}>Assign</Text>
        </TouchableOpacity>
      </View>

      {/* KPI Stats Bar */}
      <View style={styles.statsBar}>
        <View style={styles.statBox}>
          <Text style={styles.statVal}>{totalTasks}</Text>
          <Text style={styles.statLabel}>Total</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statBox}>
          <Text style={[styles.statVal, { color: '#d97706' }]}>{pendingTasks}</Text>
          <Text style={styles.statLabel}>Pending</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statBox}>
          <Text style={[styles.statVal, { color: '#15803d' }]}>{completedTasks}</Text>
          <Text style={styles.statLabel}>Done</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statBox}>
          <Text style={[styles.statVal, { color: '#2563eb' }]}>{recurringTasksCount}</Text>
          <Text style={styles.statLabel}>Routines</Text>
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'all' && styles.tabItemActive]}
          onPress={() => setActiveTab('all')}
        >
          <Text style={[styles.tabItemText, activeTab === 'all' && styles.tabItemTextActive]}>
            All ({totalTasks})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'pending' && styles.tabItemActive]}
          onPress={() => setActiveTab('pending')}
        >
          <Text style={[styles.tabItemText, activeTab === 'pending' && styles.tabItemTextActive]}>
            Pending ({pendingTasks})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'completed' && styles.tabItemActive]}
          onPress={() => setActiveTab('completed')}
        >
          <Text style={[styles.tabItemText, activeTab === 'completed' && styles.tabItemTextActive]}>
            Done ({completedTasks})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === 'recurring' && styles.tabItemActive]}
          onPress={() => setActiveTab('recurring')}
        >
          <Text style={[styles.tabItemText, activeTab === 'recurring' && styles.tabItemTextActive]}>
            Routines ({recurringTasksCount})
          </Text>
        </TouchableOpacity>
      </View>

      {/* COMPACT BRANCH FILTER DROPDOWN BAR (Reduced Height) */}
      <View style={styles.compactFilterBar}>
        <Text style={styles.compactFilterLabel}>Branch:</Text>
        <TouchableOpacity
          style={styles.compactDropdownTrigger}
          onPress={() => setBranchFilterModalOpen(true)}
          activeOpacity={0.7}
        >
          <Building2 size={13} color="#15803d" />
          <Text style={styles.compactDropdownText} numberOfLines={1}>
            {selectedBranchFilter === 'all'
              ? 'All Branches'
              : branches.find((b) => b.id === selectedBranchFilter)?.name || 'Branch'}
          </Text>
          <ChevronDown size={14} color="#71717a" />
        </TouchableOpacity>
      </View>

      {/* Main List */}
      <ScrollView
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      >
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#15803d" />
            <Text style={styles.loadingText}>Syncing operational task ledger...</Text>
          </View>
        ) : filteredTasks.length === 0 ? (
          <View style={styles.emptyCard}>
            <CheckSquare size={36} color="#a1a1aa" />
            <Text style={styles.emptyTitle}>No Tasks Found</Text>
            <Text style={styles.emptySub}>
              {activeTab === 'recurring'
                ? 'No recurring routines configured yet. Assign a recurring routine (e.g. Flush pen every 3 days) to automate chores.'
                : 'No operational tasks assigned under this view. Tap "+ Assign" to create one.'}
            </Text>
          </View>
        ) : (
          filteredTasks.map((task) => {
            const isCompleted = task.status === 'completed';
            const isProcessing = actionTaskId === task.id;

            let priorityBg = '#f4f4f5';
            let priorityColor = '#52525b';
            if (task.priority === 'urgent') {
              priorityBg = '#fee2e2';
              priorityColor = '#dc2626';
            } else if (task.priority === 'high') {
              priorityBg = '#fef3c7';
              priorityColor = '#b45309';
            } else if (task.priority === 'normal') {
              priorityBg = '#e0f2fe';
              priorityColor = '#0369a1';
            }

            return (
              <View key={task.id} style={styles.taskCard}>
                <View style={styles.taskCardHeader}>
                  <TouchableOpacity
                    style={[
                      styles.checkbox,
                      isCompleted && styles.checkboxCompleted,
                      isCompleted && styles.checkboxDisabled,
                    ]}
                    onPress={() => handleToggle(task)}
                    disabled={isProcessing || isCompleted}
                    activeOpacity={isCompleted ? 1 : 0.7}
                  >
                    {isCompleted && <CheckCircle2 size={16} color="#ffffff" />}
                  </TouchableOpacity>

                  <View style={{ flex: 1 }}>
                    <Text style={[styles.taskTitle, isCompleted && styles.taskTitleDone]}>
                      {task.title}
                    </Text>
                    <Text style={styles.taskType}>{task.task_type}</Text>
                  </View>

                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => handleDelete(task)}
                    disabled={isProcessing}
                  >
                    <Trash2 size={16} color="#a1a1aa" />
                  </TouchableOpacity>
                </View>

                {task.instructions ? (
                  <Text style={styles.taskInstructions}>{task.instructions}</Text>
                ) : null}

                {/* Badges Row */}
                <View style={styles.badgesRow}>
                  {/* Priority */}
                  <View style={[styles.badge, { backgroundColor: priorityBg }]}>
                    <Text style={[styles.badgeText, { color: priorityColor }]}>
                      {task.priority.toUpperCase()}
                    </Text>
                  </View>

                  {/* Target Scope */}
                  <View style={[styles.badge, { backgroundColor: '#f4f4f5' }]}>
                    {task.target_type === 'all_branches' ? (
                      <Text style={styles.badgeText}>All Branches</Text>
                    ) : task.target_type === 'branch' ? (
                      <Text style={styles.badgeText}>Branch: {task.farm_name || 'Assigned'}</Text>
                    ) : (
                      <Text style={styles.badgeText}>Worker: {task.assigned_to_name || 'Assigned'}</Text>
                    )}
                  </View>

                  {/* Recurring badge */}
                  {task.is_recurring && (
                    <View style={[styles.badge, { backgroundColor: '#dbeafe' }]}>
                      <Repeat size={11} color="#1d4ed8" style={{ marginRight: 3 }} />
                      <Text style={[styles.badgeText, { color: '#1d4ed8' }]}>
                        Every {task.recurrence_interval_days}d
                      </Text>
                    </View>
                  )}
                </View>

                {/* Footer Meta */}
                <View style={styles.taskFooter}>
                  <View style={styles.metaItem}>
                    <Clock size={12} color="#71717a" />
                    <Text style={styles.metaText}>
                      {task.due_date ? `Due: ${task.due_date.slice(0, 10)}` : 'Routine'}
                    </Text>
                  </View>

                  {isCompleted && task.completed_by_name && (
                    <View style={styles.metaItem}>
                      <User size={12} color="#15803d" />
                      <Text style={[styles.metaText, { color: '#15803d', fontWeight: '700' }]}>
                        Done by {task.completed_by_name}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* BRANCH FILTER MODAL PICKER */}
      <Modal visible={branchFilterModalOpen} animationType="fade" transparent>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setBranchFilterModalOpen(false)}
        >
          <View style={styles.dropdownModalContent}>
            <View style={styles.dropdownModalHeader}>
              <Text style={styles.dropdownModalTitle}>Filter by Branch</Text>
              <TouchableOpacity onPress={() => setBranchFilterModalOpen(false)}>
                <X size={18} color="#71717a" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 280 }}>
              <TouchableOpacity
                style={[
                  styles.dropdownModalItem,
                  selectedBranchFilter === 'all' && styles.dropdownModalItemActive,
                ]}
                onPress={() => {
                  setSelectedBranchFilter('all');
                  setBranchFilterModalOpen(false);
                }}
              >
                <Text
                  style={[
                    styles.dropdownModalItemText,
                    selectedBranchFilter === 'all' && styles.dropdownModalItemTextActive,
                  ]}
                >
                  All Branches (Organization-Wide)
                </Text>
                {selectedBranchFilter === 'all' && <Check size={16} color="#15803d" />}
              </TouchableOpacity>

              {branches.map((b) => (
                <TouchableOpacity
                  key={b.id}
                  style={[
                    styles.dropdownModalItem,
                    selectedBranchFilter === b.id && styles.dropdownModalItemActive,
                  ]}
                  onPress={() => {
                    setSelectedBranchFilter(b.id);
                    setBranchFilterModalOpen(false);
                  }}
                >
                  <View>
                    <Text
                      style={[
                        styles.dropdownModalItemText,
                        selectedBranchFilter === b.id && styles.dropdownModalItemTextActive,
                      ]}
                    >
                      {b.name}
                    </Text>
                    {b.state ? (
                      <Text style={styles.dropdownModalItemSub}>{b.state} State</Text>
                    ) : null}
                  </View>
                  {selectedBranchFilter === b.id && <Check size={16} color="#15803d" />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ASSIGN TASK MODAL */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Assign New Farm Task</Text>
                <Text style={styles.modalSubtitle}>Dispatch one-off duty or automated routine</Text>
              </View>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => {
                  setModalVisible(false);
                  closeAllDropdowns();
                }}
              >
                <X size={20} color="#71717a" />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody}>
              {/* Target Scope Selection */}
              <Text style={styles.fieldLabel}>Assignment Scope</Text>
              <View style={styles.scopeSelector}>
                <TouchableOpacity
                  style={[
                    styles.scopeOption,
                    targetType === 'all_branches' && styles.scopeOptionActive,
                  ]}
                  onPress={() => {
                    setTargetType('all_branches');
                    closeAllDropdowns();
                  }}
                >
                  <Text
                    style={[
                      styles.scopeOptionText,
                      targetType === 'all_branches' && styles.scopeOptionTextActive,
                    ]}
                  >
                    All Branches
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.scopeOption,
                    targetType === 'branch' && styles.scopeOptionActive,
                  ]}
                  onPress={() => {
                    setTargetType('branch');
                    closeAllDropdowns();
                  }}
                >
                  <Text
                    style={[
                      styles.scopeOptionText,
                      targetType === 'branch' && styles.scopeOptionTextActive,
                    ]}
                  >
                    Branch
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.scopeOption,
                    targetType === 'individual' && styles.scopeOptionActive,
                  ]}
                  onPress={() => {
                    setTargetType('individual');
                    closeAllDropdowns();
                  }}
                >
                  <Text
                    style={[
                      styles.scopeOptionText,
                      targetType === 'individual' && styles.scopeOptionTextActive,
                    ]}
                  >
                    Worker
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Branch Dropdown Picker (if target is branch or individual) */}
              {targetType !== 'all_branches' && (
                <View style={{ marginTop: 12 }}>
                  <Text style={styles.fieldLabel}>Select Farm Branch *</Text>
                  <TouchableOpacity
                    style={styles.pickerTrigger}
                    onPress={() => {
                      setBranchPickerOpen(!branchPickerOpen);
                      setWorkerPickerOpen(false);
                      setTaskTypePickerOpen(false);
                      setPriorityPickerOpen(false);
                      setSchedulePickerOpen(false);
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Building2 size={15} color="#15803d" />
                      <Text style={styles.pickerTriggerText}>
                        {branches.find((b) => b.id === selectedBranchId)?.name || 'Choose Branch'}
                      </Text>
                    </View>
                    <ChevronDown size={16} color="#71717a" />
                  </TouchableOpacity>

                  {branchPickerOpen && (
                    <View style={styles.pickerDropdown}>
                      {branches.map((b) => (
                        <TouchableOpacity
                          key={b.id}
                          style={[
                            styles.pickerItem,
                            selectedBranchId === b.id && styles.pickerItemActive,
                          ]}
                          onPress={() => {
                            setSelectedBranchId(b.id);
                            setSelectedWorkerId('');
                            setBranchPickerOpen(false);
                          }}
                        >
                          <Text
                            style={[
                              styles.pickerItemText,
                              selectedBranchId === b.id && styles.pickerItemTextActive,
                            ]}
                          >
                            {b.name} ({b.state} State)
                          </Text>
                          {selectedBranchId === b.id && <Check size={14} color="#15803d" />}
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              )}

              {/* Worker Dropdown Picker (if target is individual) */}
              {targetType === 'individual' && (
                <View style={{ marginTop: 12 }}>
                  <Text style={styles.fieldLabel}>Assign To Worker *</Text>
                  <TouchableOpacity
                    style={styles.pickerTrigger}
                    onPress={() => {
                      setWorkerPickerOpen(!workerPickerOpen);
                      setBranchPickerOpen(false);
                      setTaskTypePickerOpen(false);
                      setPriorityPickerOpen(false);
                      setSchedulePickerOpen(false);
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <User size={15} color="#15803d" />
                      <Text
                        style={[
                          styles.pickerTriggerText,
                          !selectedWorkerId && { color: '#a1a1aa' },
                        ]}
                      >
                        {selectedWorkerId
                          ? modalEligibleWorkers.find((w) => w.id === selectedWorkerId)?.full_name ||
                            'Selected Worker'
                          : '-- Choose Worker in Branch --'}
                      </Text>
                    </View>
                    <ChevronDown size={16} color="#71717a" />
                  </TouchableOpacity>

                  {workerPickerOpen && (
                    <View style={styles.pickerDropdown}>
                      {modalEligibleWorkers.length === 0 ? (
                        <View style={{ padding: 12 }}>
                          <Text style={styles.noWorkersText}>
                            No enrolled workers found under this branch.
                          </Text>
                        </View>
                      ) : (
                        modalEligibleWorkers.map((w) => (
                          <TouchableOpacity
                            key={w.id}
                            style={[
                              styles.pickerItem,
                              selectedWorkerId === w.id && styles.pickerItemActive,
                            ]}
                            onPress={() => {
                              setSelectedWorkerId(w.id);
                              setWorkerPickerOpen(false);
                            }}
                          >
                            <View>
                              <Text
                                style={[
                                  styles.pickerItemText,
                                  selectedWorkerId === w.id && styles.pickerItemTextActive,
                                ]}
                              >
                                {w.full_name}
                              </Text>
                              <Text style={styles.workerSubText}>{w.email}</Text>
                            </View>
                            {selectedWorkerId === w.id && <Check size={14} color="#15803d" />}
                          </TouchableOpacity>
                        ))
                      )}
                    </View>
                  )}
                </View>
              )}

              {/* Task Type Dropdown */}
              <View style={{ marginTop: 14 }}>
                <Text style={styles.fieldLabel}>Task Category</Text>
                <TouchableOpacity
                  style={styles.pickerTrigger}
                  onPress={() => {
                    setTaskTypePickerOpen(!taskTypePickerOpen);
                    setBranchPickerOpen(false);
                    setWorkerPickerOpen(false);
                    setPriorityPickerOpen(false);
                    setSchedulePickerOpen(false);
                  }}
                >
                  <Text style={styles.pickerTriggerText}>{taskType}</Text>
                  <ChevronDown size={16} color="#71717a" />
                </TouchableOpacity>

                {taskTypePickerOpen && (
                  <View style={styles.pickerDropdown}>
                    {TASK_TYPES.map((tt) => (
                      <TouchableOpacity
                        key={tt}
                        style={[
                          styles.pickerItem,
                          taskType === tt && styles.pickerItemActive,
                        ]}
                        onPress={() => {
                          setTaskType(tt);
                          setTaskTypePickerOpen(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.pickerItemText,
                            taskType === tt && styles.pickerItemTextActive,
                          ]}
                        >
                          {tt}
                        </Text>
                        {taskType === tt && <Check size={14} color="#15803d" />}
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              {/* Title */}
              <View style={{ marginTop: 14 }}>
                <Text style={styles.fieldLabel}>Task Title *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Flush pen drinking lines and check nipples"
                  placeholderTextColor="#a1a1aa"
                  value={title}
                  onChangeText={setTitle}
                />
              </View>

              {/* Detail / Instructions */}
              <View style={{ marginTop: 14 }}>
                <Text style={styles.fieldLabel}>Detailed Instructions (Optional)</Text>
                <TextInput
                  style={[styles.input, { height: 68, textAlignVertical: 'top' }]}
                  placeholder="Specify disinfectants, flock pen numbers or safety directives..."
                  placeholderTextColor="#a1a1aa"
                  multiline
                  value={instructions}
                  onChangeText={setInstructions}
                />
              </View>

              {/* PRIORITY DROPDOWN */}
              <View style={{ marginTop: 14 }}>
                <Text style={styles.fieldLabel}>Priority Level</Text>
                <TouchableOpacity
                  style={styles.pickerTrigger}
                  onPress={() => {
                    setPriorityPickerOpen(!priorityPickerOpen);
                    setBranchPickerOpen(false);
                    setWorkerPickerOpen(false);
                    setTaskTypePickerOpen(false);
                    setSchedulePickerOpen(false);
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View
                      style={[
                        styles.priorityDot,
                        { backgroundColor: getPriorityColor(priority) },
                      ]}
                    />
                    <Text style={styles.pickerTriggerText}>{getPriorityLabel(priority)}</Text>
                  </View>
                  <ChevronDown size={16} color="#71717a" />
                </TouchableOpacity>

                {priorityPickerOpen && (
                  <View style={styles.pickerDropdown}>
                    {(['urgent', 'high', 'normal', 'low'] as TaskPriority[]).map((p) => (
                      <TouchableOpacity
                        key={p}
                        style={[
                          styles.pickerItem,
                          priority === p && styles.pickerItemActive,
                        ]}
                        onPress={() => {
                          setPriority(p);
                          setPriorityPickerOpen(false);
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <View
                            style={[
                              styles.priorityDot,
                              { backgroundColor: getPriorityColor(p) },
                            ]}
                          />
                          <Text
                            style={[
                              styles.pickerItemText,
                              priority === p && styles.pickerItemTextActive,
                            ]}
                          >
                            {getPriorityLabel(p)}
                          </Text>
                        </View>
                        {priority === p && <Check size={14} color="#15803d" />}
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              {/* DUE SCHEDULE DROPDOWN + CUSTOM FIELD */}
              <View style={{ marginTop: 14 }}>
                <Text style={styles.fieldLabel}>Due Schedule</Text>
                <TouchableOpacity
                  style={styles.pickerTrigger}
                  onPress={() => {
                    setSchedulePickerOpen(!schedulePickerOpen);
                    setBranchPickerOpen(false);
                    setWorkerPickerOpen(false);
                    setTaskTypePickerOpen(false);
                    setPriorityPickerOpen(false);
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Calendar size={15} color="#15803d" />
                    <Text style={styles.pickerTriggerText}>
                      {selectedScheduleId === 'custom'
                        ? `Custom: ${customDueDateStr}`
                        : selectedSchedulePreset?.label || 'Today'}
                    </Text>
                  </View>
                  <ChevronDown size={16} color="#71717a" />
                </TouchableOpacity>

                {schedulePickerOpen && (
                  <View style={styles.pickerDropdown}>
                    {SCHEDULE_PRESETS.map((s) => (
                      <TouchableOpacity
                        key={s.id}
                        style={[
                          styles.pickerItem,
                          selectedScheduleId === s.id && styles.pickerItemActive,
                        ]}
                        onPress={() => {
                          setSelectedScheduleId(s.id);
                          setSchedulePickerOpen(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.pickerItemText,
                            selectedScheduleId === s.id && styles.pickerItemTextActive,
                          ]}
                        >
                          {s.label}
                        </Text>
                        {selectedScheduleId === s.id && <Check size={14} color="#15803d" />}
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Custom Date Input Field */}
                {selectedScheduleId === 'custom' && (
                  <View style={{ marginTop: 8 }}>
                    <Text style={styles.subFieldLabel}>Enter Specific Date (YYYY-MM-DD):</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="e.g. 2026-11-05"
                      placeholderTextColor="#a1a1aa"
                      value={customDueDateStr}
                      onChangeText={setCustomDueDateStr}
                    />
                  </View>
                )}
              </View>

              {/* Recurring Routine Toggle */}
              <View style={styles.recurringSection}>
                <View style={styles.switchRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.switchTitle}>Recurring Farm Routine</Text>
                    <Text style={styles.switchSubtitle}>
                      Automatically advances due date and repeats once completed
                    </Text>
                  </View>
                  <Switch
                    value={isRecurring}
                    onValueChange={setIsRecurring}
                    trackColor={{ false: '#e4e4e7', true: '#15803d' }}
                  />
                </View>

                {isRecurring && (
                  <View style={{ marginTop: 12 }}>
                    <Text style={styles.fieldLabel}>Repeat Frequency</Text>
                    <View style={styles.intervalRow}>
                      {[
                        { label: 'Daily (1d)', val: 1 },
                        { label: 'Every 2 Days', val: 2 },
                        { label: 'Every 3 Days', val: 3 },
                        { label: 'Weekly (7d)', val: 7 },
                        { label: 'Every 14 Days', val: 14 },
                      ].map((item) => (
                        <TouchableOpacity
                          key={item.val}
                          style={[
                            styles.intervalChip,
                            recurrenceIntervalDays === item.val && styles.intervalChipActive,
                          ]}
                          onPress={() => setRecurrenceIntervalDays(item.val)}
                        >
                          <Text
                            style={[
                              styles.intervalChipText,
                              recurrenceIntervalDays === item.val &&
                                styles.intervalChipTextActive,
                            ]}
                          >
                            {item.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            </ScrollView>

            {/* Modal Footer */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => {
                  setModalVisible(false);
                  closeAllDropdowns();
                }}
                disabled={savingTask}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleCreateTask}
                disabled={savingTask}
              >
                {savingTask ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.submitBtnText}>Assign Task</Text>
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
    paddingTop: Platform.OS === 'android' ? 24 : 48,
    paddingBottom: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 12,
  },
  backButton: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#09090b',
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 1,
  },
  newTaskBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#15803d',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 4,
  },
  newTaskBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  statsBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statVal: {
    fontSize: 18,
    fontWeight: '900',
    color: '#09090b',
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#71717a',
    textTransform: 'uppercase',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: '70%',
    alignSelf: 'center',
    backgroundColor: '#e2e8f0',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 6,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  tabItemActive: {
    backgroundColor: '#09090b',
  },
  tabItemText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#71717a',
  },
  tabItemTextActive: {
    color: '#ffffff',
  },
  // COMPACT BRANCH FILTER BAR (Replaces tall scroll pills)
  compactFilterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 8,
  },
  compactFilterLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#71717a',
  },
  compactDropdownTrigger: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 6,
  },
  compactDropdownText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#09090b',
  },
  dropdownModalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 20,
    marginTop: 'auto',
    marginBottom: 'auto',
    maxHeight: 380,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  dropdownModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    marginBottom: 6,
  },
  dropdownModalTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
  },
  dropdownModalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  dropdownModalItemActive: {
    backgroundColor: '#f0fdf4',
  },
  dropdownModalItemText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#09090b',
  },
  dropdownModalItemTextActive: {
    color: '#15803d',
    fontWeight: '800',
  },
  dropdownModalItemSub: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 1,
  },
  listContent: {
    padding: 14,
    paddingBottom: 40,
  },
  centerBox: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: '#71717a',
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 30,
    alignItems: 'center',
    marginTop: 20,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#09090b',
    marginTop: 10,
  },
  emptySub: {
    fontSize: 12,
    color: '#71717a',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  taskCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
  },
  taskCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#d4d4d8',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  checkboxCompleted: {
    backgroundColor: '#15803d',
    borderColor: '#15803d',
  },
  checkboxDisabled: {
    opacity: 0.85,
  },
  taskTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
  },
  taskTitleDone: {
    textDecorationLine: 'line-through',
    color: '#a1a1aa',
  },
  taskType: {
    fontSize: 11,
    fontWeight: '600',
    color: '#71717a',
    marginTop: 2,
  },
  deleteBtn: {
    padding: 4,
  },
  taskInstructions: {
    fontSize: 12,
    color: '#52525b',
    marginTop: 8,
    lineHeight: 18,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#52525b',
  },
  taskFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8,
    marginTop: 10,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 11,
    color: '#71717a',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#09090b',
  },
  modalSubtitle: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  modalBody: {
    padding: 16,
    paddingBottom: 24,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 6,
  },
  subFieldLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 4,
  },
  scopeSelector: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    padding: 3,
    gap: 4,
  },
  scopeOption: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  scopeOptionActive: {
    backgroundColor: '#15803d',
  },
  scopeOptionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#71717a',
  },
  scopeOptionTextActive: {
    color: '#ffffff',
  },
  noWorkersText: {
    fontSize: 12,
    color: '#dc2626',
    fontStyle: 'italic',
  },
  workerSubText: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 1,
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
    backgroundColor: '#ffffff',
  },
  pickerTriggerText: {
    fontSize: 13,
    color: '#09090b',
    fontWeight: '600',
  },
  pickerDropdown: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    marginTop: 4,
    backgroundColor: '#ffffff',
    maxHeight: 220,
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  pickerItemActive: {
    backgroundColor: '#f0fdf4',
  },
  pickerItemText: {
    fontSize: 12,
    color: '#374151',
  },
  pickerItemTextActive: {
    fontWeight: '800',
    color: '#15803d',
  },
  priorityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#09090b',
    backgroundColor: '#ffffff',
  },
  recurringSection: {
    marginTop: 16,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
  },
  switchSubtitle: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 2,
  },
  intervalRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  intervalChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  intervalChipActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  intervalChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#52525b',
  },
  intervalChipTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  modalFooter: {
    flexDirection: 'row',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#71717a',
  },
  submitBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#15803d',
    alignItems: 'center',
  },
  submitBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
});
