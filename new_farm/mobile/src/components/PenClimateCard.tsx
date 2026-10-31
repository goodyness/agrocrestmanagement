import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {
  Thermometer,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Sliders,
  Building,
  RefreshCw,
  X,
} from 'lucide-react-native';
import {
  BranchHouse,
  EnvironmentLogItem,
  Environment30dSummary,
  getBranchHouses,
  getRecentEnvironmentLogs,
  getEnvironment30dSummary,
  recordEnvironmentLog,
  updateHouseThresholds,
} from '../api/auth';

interface PenClimateCardProps {
  branchId?: string | null;
  branchName?: string | null;
  userToken: string;
  canManageThresholds?: boolean;
}

export const PenClimateCard: React.FC<PenClimateCardProps> = ({
  branchId,
  branchName,
  userToken,
  canManageThresholds = false,
}) => {
  const [houses, setHouses] = useState<BranchHouse[]>([]);
  const [recentLogs, setRecentLogs] = useState<EnvironmentLogItem[]>([]);
  const [summary30d, setSummary30d] = useState<Environment30dSummary | null>(null);
  const [loading, setLoading] = useState(true);

  // Log modal
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [selectedHouseId, setSelectedHouseId] = useState('');
  const [tempInput, setTempInput] = useState('');
  const [humidityInput, setHumidityInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Threshold modal
  const [thresholdHouse, setThresholdHouse] = useState<BranchHouse | null>(null);
  const [minTempInput, setMinTempInput] = useState('');
  const [maxTempInput, setMaxTempInput] = useState('');
  const [updatingThreshold, setUpdatingThreshold] = useState(false);

  const fetchData = async () => {
    if (!branchId || !userToken) return;
    try {
      setLoading(true);
      const [hList, lList, sData] = await Promise.all([
        getBranchHouses(branchId, userToken),
        getRecentEnvironmentLogs({ farm_id: branchId, limit: 10 }, userToken),
        getEnvironment30dSummary({ farm_id: branchId }, userToken).catch(() => null),
      ]);
      setHouses(hList);
      setRecentLogs(lList);
      if (sData) setSummary30d(sData);
      if (hList.length > 0 && !selectedHouseId) {
        setSelectedHouseId(hList[0].id);
      }
    } catch (err) {
      console.warn('Failed to load mobile pen climate data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [branchId, userToken]);

  const handleRecordLog = async () => {
    if (!selectedHouseId || !tempInput) {
      Alert.alert('Required', 'Please choose a pen and enter temperature.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await recordEnvironmentLog(
        {
          house_id: selectedHouseId,
          temperature_celsius: parseFloat(tempInput),
          humidity_pct: humidityInput ? parseFloat(humidityInput) : null,
          notes: notesInput.trim() || null,
        },
        userToken
      );

      Alert.alert(
        res.evaluation.status === 'NORMAL' ? 'Safe Range Confirmed' : 'Range Warning',
        res.evaluation.message,
        [{ text: 'OK', onPress: () => setIsLogModalOpen(false) }]
      );

      setTempInput('');
      setHumidityInput('');
      setNotesInput('');
      await fetchData();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to record temperature reading');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateThresholds = async () => {
    if (!thresholdHouse) return;
    try {
      setUpdatingThreshold(true);
      await updateHouseThresholds(
        thresholdHouse.id,
        {
          min_temp_celsius: minTempInput ? parseFloat(minTempInput) : undefined,
          max_temp_celsius: maxTempInput ? parseFloat(maxTempInput) : undefined,
        },
        userToken
      );
      Alert.alert('Success', `Updated safe range for ${thresholdHouse.name}`);
      setThresholdHouse(null);
      await fetchData();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to update thresholds');
    } finally {
      setUpdatingThreshold(false);
    }
  };

  const latestReadingsByHouse: Record<string, EnvironmentLogItem> = {};
  recentLogs.forEach((l) => {
    if (!latestReadingsByHouse[l.house_id]) {
      latestReadingsByHouse[l.house_id] = l;
    }
  });

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleSection}>
          <Thermometer size={16} color="#dc2626" />
          <Text style={styles.title}>Housing Units & Microclimate</Text>
        </View>
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.logButton}
            onPress={() => setIsLogModalOpen(true)}
          >
            <Plus size={12} color="#ffffff" />
            <Text style={styles.logButtonText}>Log Temp</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={fetchData} style={styles.refreshBtn}>
            <RefreshCw size={14} color="#6b7280" />
          </TouchableOpacity>
        </View>
      </View>
      <Text style={styles.subTitle}>
        Inside-pen climate readings for {branchName || 'Farm'}
      </Text>

      {/* 30-Day Climate Overview Banner */}
      {summary30d && (
        <View
          style={[
            styles.banner30d,
            summary30d.verdict_level === 'favorable'
              ? styles.bannerFavorable
              : summary30d.verdict_level === 'concerning'
              ? styles.bannerConcerning
              : styles.bannerMild,
          ]}
        >
          <View style={styles.bannerTop}>
            <View
              style={[
                styles.badge30d,
                summary30d.verdict_level === 'favorable'
                  ? styles.badgeFavorable
                  : summary30d.verdict_level === 'concerning'
                  ? styles.badgeConcerning
                  : styles.badgeMild,
              ]}
            >
              <Text
                style={[
                  styles.badge30dText,
                  summary30d.verdict_level === 'favorable'
                    ? styles.textFavorable
                    : summary30d.verdict_level === 'concerning'
                    ? styles.textConcerning
                    : styles.textMild,
                ]}
              >
                {summary30d.verdict_level === 'favorable'
                  ? 'Favorable'
                  : summary30d.verdict_level === 'concerning'
                  ? 'Heat Warning'
                  : 'Mild Climate'}
              </Text>
            </View>
            <Text style={styles.bannerStat}>
              {summary30d.optimal_days_pct}% Safe Comfort Zone
            </Text>
          </View>
          <Text style={styles.bannerTitle}>{summary30d.verdict_title}</Text>
          <Text style={styles.bannerSummary}>{summary30d.verdict_summary}</Text>
        </View>
      )}

      {/* Pens List */}
      {loading ? (
        <ActivityIndicator size="small" color="#09090b" style={{ marginVertical: 12 }} />
      ) : houses.length === 0 ? (
        <View style={styles.emptyCard}>
          <Building size={20} color="#9ca3af" />
          <Text style={styles.emptyText}>No pens configured yet.</Text>
        </View>
      ) : (
        <View style={styles.pensGrid}>
          {houses.map((house) => {
            const latest = latestReadingsByHouse[house.id];
            const minTemp = house.min_temp_celsius ?? 18;
            const maxTemp = house.max_temp_celsius ?? 28;

            const isHot = latest && latest.temperature_celsius > maxTemp;
            const isCold = latest && latest.temperature_celsius < minTemp;
            const isNormal = latest && !isHot && !isCold;

            return (
              <View
                key={house.id}
                style={[
                  styles.houseCard,
                  isHot ? styles.cardHot : isCold ? styles.cardCold : isNormal ? styles.cardNormal : null,
                ]}
              >
                <View style={styles.houseHeader}>
                  <Text style={styles.houseName}>{house.name}</Text>
                  {canManageThresholds && (
                    <TouchableOpacity
                      onPress={() => {
                        setThresholdHouse(house);
                        setMinTempInput(String(minTemp));
                        setMaxTempInput(String(maxTemp));
                      }}
                      style={styles.sliderBtn}
                    >
                      <Sliders size={12} color="#6b7280" />
                    </TouchableOpacity>
                  )}
                </View>

                <View style={styles.tempRow}>
                  {latest ? (
                    <Text style={styles.tempDisplay}>
                      {latest.temperature_celsius.toFixed(1)}°C{' '}
                      {latest.humidity_pct ? (
                        <Text style={styles.humDisplay}>({latest.humidity_pct}%)</Text>
                      ) : null}
                    </Text>
                  ) : (
                    <Text style={styles.noReadingText}>No reading today</Text>
                  )}

                  {latest && (
                    <View
                      style={[
                        styles.statusBadge,
                        isHot ? styles.badgeHot : isCold ? styles.badgeCold : styles.badgeNormal,
                      ]}
                    >
                      {isHot ? (
                        <AlertTriangle size={10} color="#dc2626" />
                      ) : isCold ? (
                        <AlertTriangle size={10} color="#d97706" />
                      ) : (
                        <CheckCircle2 size={10} color="#059669" />
                      )}
                      <Text
                        style={[
                          styles.statusBadgeText,
                          isHot
                            ? { color: '#dc2626' }
                            : isCold
                            ? { color: '#d97706' }
                            : { color: '#059669' },
                        ]}
                      >
                        {isHot ? 'Too Hot' : isCold ? 'Too Cold' : 'Optimal'}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.boundsRow}>
                  <Text style={styles.boundsText}>
                    Safe Range: {minTemp}°C - {maxTemp}°C
                  </Text>
                  {latest && (
                    <Text style={styles.boundsTime}>
                      {new Date(latest.reading_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Log Modal */}
      <Modal visible={isLogModalOpen} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Thermometer size={16} color="#dc2626" />
                <Text style={styles.modalTitle}>Record Pen Temperature</Text>
              </View>
              <TouchableOpacity onPress={() => setIsLogModalOpen(false)}>
                <X size={18} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Select Pen / House</Text>
            <View style={styles.penSelectorRow}>
              {houses.map((h) => (
                <TouchableOpacity
                  key={h.id}
                  onPress={() => setSelectedHouseId(h.id)}
                  style={[
                    styles.penPill,
                    selectedHouseId === h.id ? styles.penPillActive : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.penPillText,
                      selectedHouseId === h.id ? styles.penPillTextActive : null,
                    ]}
                  >
                    {h.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.inputsRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Temp (°C) *</Text>
                <TextInput
                  value={tempInput}
                  onChangeText={setTempInput}
                  keyboardType="numeric"
                  placeholder="e.g. 27.5"
                  style={styles.textInput}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Humidity (%)</Text>
                <TextInput
                  value={humidityInput}
                  onChangeText={setHumidityInput}
                  keyboardType="numeric"
                  placeholder="e.g. 60"
                  style={styles.textInput}
                />
              </View>
            </View>

            <Text style={styles.fieldLabel}>Observations</Text>
            <TextInput
              value={notesInput}
              onChangeText={setNotesInput}
              placeholder="e.g. Curtains lowered, fans active"
              style={styles.textInput}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setIsLogModalOpen(false)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleRecordLog}
                disabled={submitting}
                style={styles.saveBtn}
              >
                <Text style={styles.saveBtnText}>
                  {submitting ? 'Saving...' : 'Save & Check'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Threshold Modal */}
      {thresholdHouse && (
        <Modal visible={true} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Sliders size={16} color="#09090b" />
                  <Text style={styles.modalTitle}>{thresholdHouse.name} Safe Bounds</Text>
                </View>
                <TouchableOpacity onPress={() => setThresholdHouse(null)}>
                  <X size={18} color="#6b7280" />
                </TouchableOpacity>
              </View>

              <Text style={styles.fieldLabel}>Minimum Safe Temp (°C)</Text>
              <TextInput
                value={minTempInput}
                onChangeText={setMinTempInput}
                keyboardType="numeric"
                style={styles.textInput}
              />

              <Text style={styles.fieldLabel}>Maximum Safe Temp (°C)</Text>
              <TextInput
                value={maxTempInput}
                onChangeText={setMaxTempInput}
                keyboardType="numeric"
                style={styles.textInput}
              />

              <View style={styles.modalActions}>
                <TouchableOpacity
                  onPress={() => setThresholdHouse(null)}
                  style={styles.cancelBtn}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleUpdateThresholds}
                  disabled={updatingThreshold}
                  style={styles.saveBtn}
                >
                  <Text style={styles.saveBtnText}>
                    {updatingThreshold ? 'Saving...' : 'Update Range'}
                  </Text>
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
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    marginVertical: 8,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  logButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#09090b',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },
  logButtonText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  refreshBtn: {
    padding: 4,
  },
  subTitle: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 2,
    marginBottom: 10,
  },
  emptyCard: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: '#f9fafb',
    borderRadius: 12,
  },
  emptyText: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 4,
  },
  pensGrid: {
    gap: 8,
  },
  houseCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  cardNormal: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
  },
  cardHot: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  cardCold: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
  },
  houseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  houseName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#111827',
  },
  sliderBtn: {
    padding: 4,
  },
  tempRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  tempDisplay: {
    fontSize: 20,
    fontWeight: '900',
    color: '#09090b',
  },
  humDisplay: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
  },
  noReadingText: {
    fontSize: 12,
    color: '#9ca3af',
    fontStyle: 'italic',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  badgeNormal: {
    backgroundColor: '#dcfce7',
  },
  badgeHot: {
    backgroundColor: '#fee2e2',
  },
  badgeCold: {
    backgroundColor: '#fef3c7',
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  boundsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  boundsText: {
    fontSize: 10,
    color: '#6b7280',
  },
  boundsTime: {
    fontSize: 10,
    color: '#9ca3af',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 20,
    width: '100%',
    maxWidth: 380,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#374151',
    marginTop: 8,
    marginBottom: 4,
  },
  penSelectorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6,
  },
  penPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#f9fafb',
  },
  penPillActive: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  penPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#374151',
  },
  penPillTextActive: {
    color: '#ffffff',
  },
  inputsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    backgroundColor: '#f9fafb',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 16,
  },
  cancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cancelBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
  },
  saveBtn: {
    backgroundColor: '#09090b',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  saveBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  banner30d: {
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginVertical: 10,
  },
  bannerFavorable: {
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
  },
  bannerConcerning: {
    backgroundColor: '#fff1f2',
    borderColor: '#fecdd3',
  },
  bannerMild: {
    backgroundColor: '#f0f9ff',
    borderColor: '#bae6fd',
  },
  bannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  badge30d: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeFavorable: {
    backgroundColor: '#dcfce7',
  },
  badgeConcerning: {
    backgroundColor: '#ffe4e6',
  },
  badgeMild: {
    backgroundColor: '#e0f2fe',
  },
  badge30dText: {
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  textFavorable: {
    color: '#15803d',
  },
  textConcerning: {
    color: '#be123c',
  },
  textMild: {
    color: '#0369a1',
  },
  bannerStat: {
    fontSize: 10,
    fontWeight: '700',
    color: '#52525b',
  },
  bannerTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#09090b',
    marginBottom: 2,
  },
  bannerSummary: {
    fontSize: 11,
    color: '#4b5563',
    lineHeight: 15,
  },
});
