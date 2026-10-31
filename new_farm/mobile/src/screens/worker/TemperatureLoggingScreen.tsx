import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  PanResponder,
  ActivityIndicator,
} from 'react-native';
import {
  Building2,
  Lock,
  User,
  ArrowLeft,
  Thermometer,
  Droplets,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  Info,
} from 'lucide-react-native';
import {
  getBranchHouses,
  BranchHouse,
  recordEnvironmentLog,
  getRecentEnvironmentLogs,
  EnvironmentLogItem,
  getEnvironment30dSummary,
  Environment30dSummary,
} from '../../api/auth';

interface Props {
  farmId: string;
  farmName?: string;
  organizationId: string;
  authorId?: string;
  authorName?: string;
  token?: string;
  onSuccess?: () => void;
  onBack?: () => void;
}

export const TemperatureLoggingScreen: React.FC<Props> = ({
  farmId,
  farmName,
  organizationId,
  authorId,
  authorName,
  token = '',
  onSuccess,
  onBack,
}) => {
  const [houses, setHouses] = useState<BranchHouse[]>([]);
  const [selectedHouseId, setSelectedHouseId] = useState<string>('');
  const [tempInput, setTempInput] = useState<string>('24.5');
  const [humidityInput, setHumidityInput] = useState<string>('60');
  const [notes, setNotes] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [summary, setSummary] = useState<Environment30dSummary | null>(null);
  const [recentLogs, setRecentLogs] = useState<EnvironmentLogItem[]>([]);
  const [ambientTemp, setAmbientTemp] = useState<number | null>(null);

  // Edge Swipe-Back gesture handler
  const panResponder = useMemo(() => {
    return PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        return evt.nativeEvent.pageX < 45 && gestureState.dx > 25 && Math.abs(gestureState.dy) < 30;
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx > 60 && Math.abs(gestureState.vy) < 1.5) {
          if (onBack) onBack();
        }
      },
    });
  }, [onBack]);

  const loadData = async () => {
    try {
      setLoading(true);
      if (token && farmId) {
        const [housesRes, summaryRes, logsRes] = await Promise.allSettled([
          getBranchHouses(farmId, token),
          getEnvironment30dSummary({ farm_id: farmId }, token),
          getRecentEnvironmentLogs({ farm_id: farmId, limit: 15 }, token),
        ]);

        if (housesRes.status === 'fulfilled' && housesRes.value.length > 0) {
          setHouses(housesRes.value);
          if (!selectedHouseId) {
            setSelectedHouseId(housesRes.value[0].id);
          }
        }

        if (summaryRes.status === 'fulfilled') {
          setSummary(summaryRes.value);
        }

        if (logsRes.status === 'fulfilled') {
          setRecentLogs(logsRes.value);
        }
      }
    } catch {
      // offline fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    // Fetch Open-Meteo ambient temperature for Nigerian hub/farm coordinates
    const fetchAmbient = async () => {
      try {
        const res = await fetch(
          'https://api.open-meteo.com/v1/forecast?latitude=7.3775&longitude=3.9470&current=temperature_2m,relative_humidity_2m'
        );
        if (res.ok) {
          const w = await res.json();
          if (w.current?.temperature_2m != null) {
            const t = Math.round(w.current.temperature_2m * 10) / 10;
            setAmbientTemp(t);
            setTempInput(String(t));
          }
          if (w.current?.relative_humidity_2m != null) {
            setHumidityInput(String(Math.round(w.current.relative_humidity_2m)));
          }
        }
      } catch {}
    };
    fetchAmbient();
  }, [farmId, token]);

  const selectedHouse = houses.find((h) => h.id === selectedHouseId) || houses[0];

  const handleSave = async () => {
    const tempVal = parseFloat(tempInput);
    if (isNaN(tempVal) || tempVal < 0 || tempVal > 55) {
      Alert.alert('Invalid Temperature', 'Please enter a valid pen temperature between 0°C and 55°C.');
      return;
    }

    const humVal = humidityInput ? parseFloat(humidityInput) : undefined;
    if (humVal !== undefined && (isNaN(humVal) || humVal < 0 || humVal > 100)) {
      Alert.alert('Invalid Humidity', 'Humidity percentage must be between 0% and 100%.');
      return;
    }

    if (!selectedHouseId && houses.length > 0) {
      Alert.alert('House Selection Required', 'Please select a house/pen to log readings for.');
      return;
    }

    try {
      setSaving(true);
      await recordEnvironmentLog(
        {
          house_id: selectedHouseId || undefined,
          farm_id: farmId,
          temperature_celsius: tempVal,
          humidity_pct: humVal,
          notes: notes.trim() || undefined,
          is_manual: true,
        },
        token
      );

      Alert.alert(
        'Reading Logged',
        `Pen temperature of ${tempVal}°C recorded successfully.`,
        [
          {
            text: 'OK',
            onPress: () => {
              if (onSuccess) onSuccess();
            },
          },
        ]
      );
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save environmental log.');
    } finally {
      setSaving(false);
    }
  };

  const getVerdictStyle = (level?: string) => {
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

  const vStyle = getVerdictStyle(summary?.verdict_level);

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      {/* Top App Bar */}
      <View style={styles.appBar}>
        <TouchableOpacity style={styles.backButton} onPress={onBack} activeOpacity={0.7}>
          <ArrowLeft size={18} color="#09090b" />
          <Text style={styles.backText}>Operations</Text>
        </TouchableOpacity>

        <View style={styles.branchPill}>
          <Building2 size={12} color="#15803d" />
          <Text style={styles.branchPillText} numberOfLines={1}>
            {farmName || 'Assigned Branch'}
          </Text>
          <Lock size={11} color="#16a34a" />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Section Title */}
        <View style={styles.titleSection}>
          <View style={styles.badgeRow}>
            <View style={styles.titleBadge}>
              <Thermometer size={14} color="#0284c7" />
              <Text style={styles.titleBadgeText}>Climate Intelligence</Text>
            </View>
            {authorName && (
              <View style={styles.authorBadge}>
                <User size={12} color="#71717a" />
                <Text style={styles.authorBadgeText}>{authorName}</Text>
              </View>
            )}
          </View>
          <Text style={styles.titleText}>Log Pen Temperature</Text>
          <Text style={styles.subtitleText}>
            Record internal thermometer readings to track microclimate safety & flock laying comfort.
          </Text>
        </View>

        {/* 30-Day Rolling Microclimate Overview Banner */}
        <View style={[styles.summaryCard, { backgroundColor: vStyle.bg, borderColor: vStyle.border }]}>
          <View style={styles.summaryTopRow}>
            <View style={[styles.verdictBadge, { borderColor: vStyle.border, backgroundColor: '#ffffff' }]}>
              <View style={[styles.verdictDot, { backgroundColor: vStyle.text }]} />
              <Text style={[styles.verdictBadgeText, { color: vStyle.text }]}>{vStyle.label}</Text>
            </View>
            <Text style={styles.summaryPeriod}>Past 30 Days</Text>
          </View>

          <Text style={styles.summaryTitle}>{summary?.verdict_title || 'Past 30 Days: Favorable & Stable'}</Text>
          <Text style={styles.summaryDesc}>
            {summary?.verdict_summary ||
              'Safe temperature parameters maintained across recorded days. Ambient weather continuously updates.'}
          </Text>

          {/* 4 Stats Chips */}
          <View style={styles.statsGrid}>
            <View style={styles.statChip}>
              <Text style={styles.statChipLabel}>Avg Temp</Text>
              <Text style={styles.statChipVal}>
                {summary?.avg_temperature != null ? `${summary.avg_temperature}°C` : '--'}
              </Text>
            </View>
            <View style={styles.statChip}>
              <Text style={styles.statChipLabel}>Safe Range</Text>
              <Text style={[styles.statChipVal, { color: '#15803d' }]}>
                {summary?.optimal_days_pct ?? 100}%
              </Text>
            </View>
            <View style={styles.statChip}>
              <Text style={styles.statChipLabel}>Heat Alerts</Text>
              <Text style={[styles.statChipVal, (summary?.heat_stress_count || 0) > 0 && { color: '#dc2626' }]}>
                {summary?.heat_stress_count ?? 0}
              </Text>
            </View>
            <View style={styles.statChip}>
              <Text style={styles.statChipLabel}>Total Logs</Text>
              <Text style={styles.statChipVal}>{summary?.total_readings ?? 0}</Text>
            </View>
          </View>
        </View>

        {/* Species Microclimate Insight */}
        {summary?.species_intelligence && (
          <View style={styles.speciesCard}>
            <View style={styles.speciesHeader}>
              <Sparkles size={16} color="#0284c7" />
              <Text style={styles.speciesBadge}>
                {summary.species_intelligence.species} Laying &amp; Health Intelligence
              </Text>
            </View>
            <Text style={styles.speciesTitle}>{summary.species_intelligence.title}</Text>
            <Text style={styles.speciesImpact}>{summary.species_intelligence.impact}</Text>
            <View style={styles.speciesActionBox}>
              <Info size={13} color="#0369a1" />
              <Text style={styles.speciesActionText}>
                Action: {summary.species_intelligence.action}
              </Text>
            </View>
          </View>
        )}

        {/* Ambient Autofill Note */}
        {ambientTemp != null && (
          <View style={styles.ambientInfo}>
            <Info size={14} color="#0284c7" />
            <Text style={styles.ambientText}>
              Ambient weather fetched ({ambientTemp}°C). If reading an inside pen thermometer, adjust accordingly.
            </Text>
          </View>
        )}

        {/* Pen / Housing Unit Selector */}
        {houses.length > 1 && (
          <View style={styles.formGroup}>
            <Text style={styles.inputLabel}>Select Pen / Housing Unit</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.penPillRow}>
              {houses.map((h) => (
                <TouchableOpacity
                  key={h.id}
                  style={[styles.penPill, selectedHouseId === h.id && styles.penPillActive]}
                  onPress={() => setSelectedHouseId(h.id)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.penPillText, selectedHouseId === h.id && styles.penPillTextActive]}>
                    {h.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Temperature & Humidity Inputs */}
        <View style={styles.inputRow}>
          <View style={[styles.formGroup, { flex: 1 }]}>
            <Text style={styles.inputLabel}>Temperature (°C) *</Text>
            <TextInput
              style={styles.textInput}
              keyboardType="numeric"
              value={tempInput}
              onChangeText={setTempInput}
              placeholder="e.g. 25.5"
            />
            {selectedHouse && (
              <Text style={styles.rangeHint}>
                Safe: {selectedHouse.min_temp_celsius ?? 18}°C - {selectedHouse.max_temp_celsius ?? 28}°C
              </Text>
            )}
          </View>

          <View style={[styles.formGroup, { flex: 1 }]}>
            <Text style={styles.inputLabel}>Humidity (%)</Text>
            <TextInput
              style={styles.textInput}
              keyboardType="numeric"
              value={humidityInput}
              onChangeText={setHumidityInput}
              placeholder="e.g. 60"
            />
            <Text style={styles.rangeHint}>Optimal: 50% - 70%</Text>
          </View>
        </View>

        {/* Notes */}
        <View style={styles.formGroup}>
          <Text style={styles.inputLabel}>Observations / Pen Notes</Text>
          <TextInput
            style={[styles.textInput, styles.textArea]}
            multiline
            numberOfLines={2}
            value={notes}
            onChangeText={setNotes}
            placeholder="e.g. Birds comfortable, roof sprinkler activated at midday..."
          />
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.8}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Text style={styles.saveButtonText}>Save Temperature Reading</Text>
          )}
        </TouchableOpacity>

        {/* Recent Readings List */}
        <View style={styles.recentSection}>
          <View style={styles.recentHeader}>
            <Text style={styles.recentTitle}>Recent Readings ({recentLogs.length})</Text>
            <TouchableOpacity onPress={loadData} activeOpacity={0.7}>
              <RefreshCw size={14} color="#71717a" />
            </TouchableOpacity>
          </View>

          {recentLogs.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No temperature logs recorded yet.</Text>
            </View>
          ) : (
            recentLogs.map((log) => {
              const isHot = log.evaluation?.status === 'TOO_HOT';
              const isCold = log.evaluation?.status === 'TOO_COLD';
              return (
                <View key={log.id} style={styles.logRow}>
                  <View style={styles.logLeft}>
                    <Text style={styles.logTemp}>{log.temperature_celsius}°C</Text>
                    {log.humidity_pct != null && (
                      <Text style={styles.logHum}>{log.humidity_pct}% RH</Text>
                    )}
                    <View
                      style={[
                        styles.evalPill,
                        isHot
                          ? styles.evalPillHot
                          : isCold
                          ? styles.evalPillCold
                          : styles.evalPillSafe,
                      ]}
                    >
                      <Text
                        style={[
                          styles.evalPillText,
                          isHot
                            ? styles.evalTextHot
                            : isCold
                            ? styles.evalTextCold
                            : styles.evalTextSafe,
                        ]}
                      >
                        {log.evaluation?.status === 'NORMAL' ? 'Optimal' : log.evaluation?.status}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.logRight}>
                    <Text style={styles.logDate}>
                      {new Date(log.reading_time).toLocaleDateString()}
                    </Text>
                    <Text style={styles.logAuthor}>{log.logged_by}</Text>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  backText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#09090b',
  },
  branchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f0fdf4',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#dcfce7',
    maxWidth: 160,
  },
  branchPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803d',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  titleSection: {
    marginBottom: 16,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  titleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f0f9ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  titleBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0369a1',
  },
  authorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  authorBadgeText: {
    fontSize: 11,
    color: '#71717a',
    fontWeight: '600',
  },
  titleText: {
    fontSize: 22,
    fontWeight: '900',
    color: '#09090b',
    letterSpacing: -0.3,
  },
  subtitleText: {
    fontSize: 12,
    color: '#71717a',
    marginTop: 4,
    lineHeight: 17,
  },
  summaryCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  verdictBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
    borderWidth: 1,
  },
  verdictDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  verdictBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  summaryPeriod: {
    fontSize: 10,
    color: '#71717a',
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#09090b',
    marginBottom: 4,
  },
  summaryDesc: {
    fontSize: 11,
    color: '#52525b',
    lineHeight: 16,
    marginBottom: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  statChip: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    padding: 8,
    alignItems: 'center',
  },
  statChipLabel: {
    fontSize: 9,
    color: '#71717a',
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  statChipVal: {
    fontSize: 13,
    fontWeight: '900',
    color: '#09090b',
  },
  speciesCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 12,
    marginBottom: 14,
  },
  speciesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  speciesBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0284c7',
    textTransform: 'uppercase',
  },
  speciesTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
    marginBottom: 3,
  },
  speciesImpact: {
    fontSize: 11,
    color: '#475569',
    lineHeight: 15,
    marginBottom: 8,
  },
  speciesActionBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    backgroundColor: '#f0f9ff',
    padding: 8,
    borderRadius: 8,
  },
  speciesActionText: {
    fontSize: 10,
    color: '#0369a1',
    fontWeight: '700',
    flex: 1,
    lineHeight: 14,
  },
  ambientInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: '#f0f9ff',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#bae6fd',
    marginBottom: 14,
  },
  ambientText: {
    fontSize: 11,
    color: '#0369a1',
    flex: 1,
    lineHeight: 15,
  },
  formGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#09090b',
    marginBottom: 6,
  },
  penPillRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  penPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#f4f4f5',
    marginRight: 8,
  },
  penPillActive: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  penPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#52525b',
  },
  penPillTextActive: {
    color: '#ffffff',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#09090b',
    backgroundColor: '#ffffff',
  },
  textArea: {
    minHeight: 60,
    textAlignVertical: 'top',
  },
  rangeHint: {
    fontSize: 10,
    color: '#71717a',
    marginTop: 4,
  },
  saveButton: {
    backgroundColor: '#09090b',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  recentSection: {
    borderTopWidth: 1,
    borderTopColor: '#f4f4f5',
    paddingTop: 16,
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  recentTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#71717a',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  emptyBox: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 12,
    color: '#a1a1aa',
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  logLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logTemp: {
    fontSize: 15,
    fontWeight: '800',
    color: '#09090b',
  },
  logHum: {
    fontSize: 11,
    color: '#71717a',
    fontWeight: '600',
  },
  evalPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  evalPillSafe: {
    backgroundColor: '#f0fdf4',
  },
  evalPillHot: {
    backgroundColor: '#fff1f2',
  },
  evalPillCold: {
    backgroundColor: '#fef3c7',
  },
  evalPillText: {
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  evalTextSafe: {
    color: '#15803d',
  },
  evalTextHot: {
    color: '#e11d48',
  },
  evalTextCold: {
    color: '#b45309',
  },
  logRight: {
    alignItems: 'flex-end',
  },
  logDate: {
    fontSize: 11,
    color: '#71717a',
    fontWeight: '600',
  },
  logAuthor: {
    fontSize: 10,
    color: '#a1a1aa',
  },
});
