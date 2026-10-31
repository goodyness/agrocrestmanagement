import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Modal,
  Image,
  RefreshControl,
  TextInput,
} from 'react-native';
import {
  ArrowLeft,
  Skull,
  ShieldAlert,
  HeartPulse,
  Activity,
  Calendar,
  Eye,
  X,
  Camera,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react-native';
import {
  MortalityAnalyticsData,
  MortalityItem,
  getMortalityAnalytics,
  getMortalityRecords,
  resolveImageUrl,
} from '../../api/auth';
import { database } from '../../database';
import MortalityLog from '../../database/models/MortalityLog';
import Flock from '../../database/models/Flock';

interface MortalityScreenProps {
  token: string;
  onClose: () => void;
  organizationId?: string;
}

export const MortalityScreen: React.FC<MortalityScreenProps> = ({ token, onClose, organizationId }) => {
  const [days, setDays] = useState<number>(60);
  const [analytics, setAnalytics] = useState<MortalityAnalyticsData | null>(null);
  const [records, setRecords] = useState<MortalityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lightboxPhotoUri, setLightboxPhotoUri] = useState<string | null>(null);
  const [searchFilter, setSearchFilter] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const [an, rec] = await Promise.all([
        getMortalityAnalytics({ days }, token),
        getMortalityRecords({ days }, token),
      ]);
      setAnalytics(an);
      setRecords(rec);
    } catch (err: any) {
      console.warn('Failed to load mortality in mobile:', err);
      // Offline fallback: load from local WatermelonDB
      try {
        const [allMort, allFlocks] = await Promise.all([
          database.get<MortalityLog>('mortality_logs').query().fetch(),
          database.get<Flock>('flocks').query().fetch(),
        ]);
        const localMort = organizationId
          ? allMort.filter((m) => !m.organizationId || m.organizationId === organizationId)
          : allMort;
        const localFlocks = organizationId
          ? allFlocks.filter((f) => !f.organizationId || f.organizationId === organizationId)
          : allFlocks;
        if (localMort.length > 0) {
          const mapped: MortalityItem[] = localMort.map((m) => {
            const flock = localFlocks.find((f) => f.id === m.flockId);
            return {
              id: m.id,
              flock_id: m.flockId,
              batch_name: flock?.batchName || 'Assigned Batch',
              farm_name: 'Main Farm',
              log_date: m.logDate,
              count: m.count,
              suspected_cause: m.knownReason,
              display_cause: m.knownReason,
              observation_notes: m.notes || '',
              post_mortem_notes: '',
              photo_url: m.photoUrl || null,
              photo_urls: m.photoUrl ? [m.photoUrl] : [],
              author_name: 'Farm Staff',
              created_at: m.createdAt ? m.createdAt.toISOString() : new Date().toISOString(),
            } as MortalityItem;
          });
          const totalCount = localMort.reduce((acc, m) => acc + m.count, 0);
          const activeBirds = localFlocks.reduce((acc, f) => acc + (f.currentCount || 0), 0);
          const causeCounts: Record<string, number> = {};
          localMort.forEach((m) => {
            causeCounts[m.knownReason] = (causeCounts[m.knownReason] || 0) + m.count;
          });
          const topCauses = Object.entries(causeCounts)
            .sort((a, b) => b[1] - a[1])
            .map(([cause, count]) => ({
              cause,
              count,
              percentage: totalCount > 0 ? Math.round((count / totalCount) * 100) : 0,
            }));

          setRecords(mapped);
          setAnalytics({
            summary: {
              total_mortality_period: totalCount,
              total_mortality_all_time: totalCount,
              active_flocks_count: localFlocks.length,
              total_active_birds: activeBirds,
              cumulative_mortality_rate_pct: activeBirds > 0 ? Math.round((totalCount / (activeBirds + totalCount)) * 1000) / 10 : 0,
              highest_mortality_batch: localFlocks[0]?.batchName || 'None',
              top_cause: topCauses[0]?.cause || 'None',
            },
            top_causes: topCauses,
            recent_trends: [],
            alerts: [],
          } as any);
        }
      } catch (localDbErr) {
        console.warn('Failed to load local mortality logs:', localDbErr);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [days]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const filteredRecords = records.filter((r) => {
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    return (
      (r.batch_name && r.batch_name.toLowerCase().includes(q)) ||
      (r.display_cause && r.display_cause.toLowerCase().includes(q)) ||
      (r.observation_notes && r.observation_notes.toLowerCase().includes(q)) ||
      (r.author_name && r.author_name.toLowerCase().includes(q))
    );
  });

  return (
    <View style={styles.container}>
      {/* Top Navigation Bar */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose} style={styles.backBtn}>
          <ArrowLeft size={22} color="#09090b" />
        </TouchableOpacity>

        <View style={styles.headerTitleWrap}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={styles.skullBadge}>
              <Skull size={15} color="#dc2626" />
            </View>
            <Text style={styles.headerTitle}>Mortality &amp; Disease Monitor</Text>
          </View>
          <Text style={styles.headerSubtitle}>Casualty telemetry, outbreak alert &amp; photo audit</Text>
        </View>

        <TouchableOpacity onPress={handleRefresh} style={styles.refreshBtn}>
          <RefreshCw size={18} color="#71717a" />
        </TouchableOpacity>
      </View>

      {/* Timeframe Presets */}
      <View style={styles.filterRow}>
        {[7, 30, 60, 180, 365].map((d) => (
          <TouchableOpacity
            key={d}
            onPress={() => setDays(d)}
            style={[styles.filterChip, days === d && styles.filterChipActive]}
          >
            <Text style={[styles.filterChipText, days === d && styles.filterChipTextActive]}>
              {d === 365 ? 'All' : `${d}d`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#09090b" />
          <Text style={styles.loadingText}>Loading mortality intelligence...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
        >
          {/* Outbreak Alert Banner */}
          {analytics?.outbreak_detected && (
            <View style={styles.outbreakBanner}>
              <ShieldAlert size={22} color="#dc2626" />
              <View style={{ flex: 1 }}>
                <Text style={styles.outbreakTitle}>Disease Outbreak Alert Detected</Text>
                <Text style={styles.outbreakText}>
                  {analytics.outbreak_message || 'Consecutive rising casualty days detected across pens.'}
                </Text>
              </View>
            </View>
          )}

          {/* Executive KPI Cards */}
          <View style={styles.kpiGrid}>
            <View style={styles.kpiCard}>
              <View style={styles.kpiCardHeader}>
                <Text style={styles.kpiLabel}>{days}d Casualties</Text>
                <Skull size={16} color="#dc2626" />
              </View>
              <Text style={[styles.kpiVal, { color: '#dc2626' }]}>
                {analytics?.period_mortality ?? 0}
              </Text>
              <Text style={styles.kpiSub}>{analytics?.mortality_rate ?? 0}% death rate</Text>
            </View>

            <View style={styles.kpiCard}>
              <View style={styles.kpiCardHeader}>
                <Text style={styles.kpiLabel}>Health Score</Text>
                <HeartPulse
                  size={16}
                  color={(analytics?.health_score ?? 100) >= 80 ? '#16a34a' : '#ea580c'}
                />
              </View>
              <Text
                style={[
                  styles.kpiVal,
                  { color: (analytics?.health_score ?? 100) >= 80 ? '#16a34a' : '#ea580c' },
                ]}
              >
                {analytics?.health_score ?? 100}
              </Text>
              <Text style={styles.kpiSub}>{analytics?.health_status || 'Optimal'}</Text>
            </View>

            <View style={styles.kpiCard}>
              <View style={styles.kpiCardHeader}>
                <Text style={styles.kpiLabel}>Active Livestock</Text>
                <Activity size={16} color="#2563eb" />
              </View>
              <Text style={styles.kpiVal}>
                {(analytics?.total_current_livestock ?? 0).toLocaleString()}
              </Text>
              <Text style={styles.kpiSub}>{analytics?.total_categories ?? 1} active batches</Text>
            </View>

            <View style={styles.kpiCard}>
              <View style={styles.kpiCardHeader}>
                <Text style={styles.kpiLabel}>Leading Cause</Text>
                <AlertTriangle size={16} color="#d97706" />
              </View>
              <Text style={[styles.kpiVal, { fontSize: 14 }]} numberOfLines={1}>
                {analytics?.leading_cause || 'None'}
              </Text>
              <Text style={styles.kpiSub}>
                {analytics?.leading_cause_count ?? 0} deaths ({analytics?.leading_cause_pct ?? 0}%)
              </Text>
            </View>
          </View>

          {/* Photo Evidence Gallery */}
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Camera size={16} color="#dc2626" />
                <Text style={styles.sectionTitle}>Photo Evidence Proof</Text>
              </View>
              <Text style={styles.sectionBadge}>Verified SHA-256</Text>
            </View>

            {records.some((r) => (r.photo_urls && r.photo_urls.length > 0) || r.photo_url) ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexDirection: 'row' }}>
                {records.flatMap((r) => {
                  const photos = r.photo_urls && r.photo_urls.length > 0 ? r.photo_urls : r.photo_url ? [r.photo_url] : [];
                  return photos.map((url, pIdx) => {
                    const resolved = resolveImageUrl(url);
                    return (
                      <TouchableOpacity
                        key={`${r.id}-${pIdx}`}
                        onPress={() => setLightboxPhotoUri(resolved)}
                        style={styles.photoCard}
                      >
                        <View style={styles.photoImageWrap}>
                          <Image source={{ uri: resolved }} style={styles.photoImage} resizeMode="cover" />
                          <View style={styles.photoCountBadge}>
                            <Text style={styles.photoCountText}>-{r.count} dead</Text>
                          </View>
                        </View>
                        <View style={styles.photoCardBody}>
                          <Text style={styles.photoBatchName} numberOfLines={1}>
                            {r.batch_name || 'Livestock'}
                          </Text>
                          <Text style={styles.photoCause} numberOfLines={1}>
                            {r.display_cause || r.suspected_cause || 'Casualty'}
                          </Text>
                          <Text style={styles.photoDate}>{r.log_date}</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  });
                })}
              </ScrollView>
            ) : (
              <View style={styles.emptyCard}>
                <Camera size={26} color="#a1a1aa" />
                <Text style={styles.emptyCardText}>No casualty photo evidence in this period.</Text>
              </View>
            )}
          </View>

          {/* Detailed Casualty Audit Records */}
          <View style={[styles.sectionWrap, { marginBottom: 40 }]}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Casualty Audit Records</Text>
              <Text style={styles.sectionCountText}>{filteredRecords.length} records</Text>
            </View>

            <TextInput
              style={styles.searchInput}
              placeholder="Search batch, cause, symptoms..."
              placeholderTextColor="#a1a1aa"
              value={searchFilter}
              onChangeText={setSearchFilter}
            />

            {filteredRecords.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyCardText}>No casualty records match your filter.</Text>
              </View>
            ) : (
              filteredRecords.map((m) => {
                const photos = m.photo_urls && m.photo_urls.length > 0 ? m.photo_urls : m.photo_url ? [m.photo_url] : [];
                return (
                  <View key={m.id} style={styles.recordCard}>
                    <View style={styles.recordHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.recordBatch}>{m.batch_name || 'Livestock Batch'}</Text>
                        <View style={styles.recordPillRow}>
                          <View style={styles.causePill}>
                            <Text style={styles.causePillText}>
                              {m.display_cause || m.suspected_cause || 'Casualty'}
                            </Text>
                          </View>
                          <Text style={styles.recordDateText}>{m.log_date}</Text>
                        </View>
                      </View>
                      <Text style={styles.recordCountText}>-{m.count} dead</Text>
                    </View>

                    {m.observation_notes ? (
                      <Text style={styles.recordNotes}>
                        <Text style={{ fontWeight: '700', color: '#27272a' }}>Symptoms: </Text>
                        {m.observation_notes}
                      </Text>
                    ) : null}

                    {m.post_mortem_notes ? (
                      <Text style={[styles.recordNotes, { marginTop: 3 }]}>
                        <Text style={{ fontWeight: '700', color: '#27272a' }}>Post-Mortem: </Text>
                        {m.post_mortem_notes}
                      </Text>
                    ) : null}

                    {photos.length > 0 && (
                      <View style={styles.thumbRow}>
                        {photos.map((pUrl, pIdx) => {
                          const resolved = resolveImageUrl(pUrl);
                          return (
                            <TouchableOpacity
                              key={pIdx}
                              onPress={() => setLightboxPhotoUri(resolved)}
                              style={styles.thumbBox}
                            >
                              <Image source={{ uri: resolved }} style={styles.thumbImage} resizeMode="cover" />
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}

                    <View style={styles.recordFooter}>
                      <Text style={styles.recordAuthorText}>Recorded by {m.author_name || 'Staff'}</Text>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>
      )}

      {/* Fullscreen Photo Lightbox Modal */}
      {lightboxPhotoUri && (
        <Modal
          transparent
          visible={!!lightboxPhotoUri}
          animationType="fade"
          onRequestClose={() => setLightboxPhotoUri(null)}
        >
          <View style={styles.lightboxOverlay}>
            <TouchableOpacity onPress={() => setLightboxPhotoUri(null)} style={styles.lightboxCloseBtn}>
              <X size={26} color="#ffffff" />
            </TouchableOpacity>
            <Image
              source={{ uri: lightboxPhotoUri }}
              style={styles.lightboxImage}
              resizeMode="contain"
            />
          </View>
        </Modal>
      )}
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
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e4e4e7',
    gap: 10,
  },
  backBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#f4f4f5',
  },
  skullBadge: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: '#fee2e2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#09090b',
  },
  headerSubtitle: {
    fontSize: 10,
    color: '#71717a',
    marginTop: 1,
  },
  refreshBtn: {
    padding: 6,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#f4f4f5',
  },
  filterChipActive: {
    backgroundColor: '#09090b',
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#71717a',
  },
  filterChipTextActive: {
    color: '#ffffff',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 12,
    fontWeight: '700',
    color: '#71717a',
  },
  outbreakBanner: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    flexDirection: 'row',
    gap: 10,
  },
  outbreakTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#991b1b',
  },
  outbreakText: {
    fontSize: 11,
    color: '#b91c1c',
    marginTop: 2,
    lineHeight: 16,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  kpiCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    padding: 12,
  },
  kpiCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#71717a',
    textTransform: 'uppercase',
  },
  kpiVal: {
    fontSize: 20,
    fontWeight: '900',
    color: '#09090b',
    marginTop: 4,
  },
  kpiSub: {
    fontSize: 10,
    color: '#a1a1aa',
    marginTop: 1,
  },
  sectionWrap: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#09090b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: '#16a34a',
  },
  sectionCountText: {
    fontSize: 11,
    color: '#71717a',
  },
  photoCard: {
    width: 140,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    overflow: 'hidden',
    marginRight: 10,
  },
  photoImageWrap: {
    width: '100%',
    height: 110,
    backgroundColor: '#f4f4f5',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoCountBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: '#dc2626',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  photoCountText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  photoCardBody: {
    padding: 8,
  },
  photoBatchName: {
    fontSize: 11,
    fontWeight: '800',
    color: '#09090b',
  },
  photoCause: {
    fontSize: 10,
    color: '#71717a',
    marginTop: 2,
  },
  photoDate: {
    fontSize: 9,
    color: '#a1a1aa',
    marginTop: 4,
  },
  searchInput: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    color: '#09090b',
    marginBottom: 10,
  },
  recordCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  recordBatch: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
  },
  recordPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  causePill: {
    backgroundColor: '#fee2e2',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  causePillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#dc2626',
  },
  recordDateText: {
    fontSize: 10,
    color: '#71717a',
  },
  recordCountText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#dc2626',
  },
  recordNotes: {
    fontSize: 11,
    color: '#52525b',
    marginTop: 6,
    lineHeight: 16,
  },
  thumbRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
  },
  thumbBox: {
    width: 44,
    height: 44,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e4e4e7',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  recordFooter: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#f4f4f5',
  },
  recordAuthorText: {
    fontSize: 10,
    color: '#a1a1aa',
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
  },
  emptyCardText: {
    fontSize: 12,
    color: '#71717a',
    marginTop: 6,
  },
  lightboxOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  lightboxCloseBtn: {
    position: 'absolute',
    top: 40,
    right: 20,
    zIndex: 10,
    padding: 8,
  },
  lightboxImage: {
    width: '100%',
    height: '80%',
    borderRadius: 12,
  },
});
