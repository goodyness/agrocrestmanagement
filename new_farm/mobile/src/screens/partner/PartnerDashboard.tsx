import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { Users, LogOut, Building, ShieldCheck, Clock } from 'lucide-react-native';
import { AuthProfile } from '../../api/auth';

interface PartnerDashboardProps {
  profile: AuthProfile;
  onLogout: () => void;
}

export const PartnerDashboard: React.FC<PartnerDashboardProps> = ({ profile, onLogout }) => {
  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.avatar}>
            <Users size={20} color="#7e22ce" />
          </View>
          <View>
            <Text style={styles.title}>Partner Portal</Text>
            <Text style={styles.subTitle}>Welcome, {profile.full_name}</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
          <LogOut size={16} color="#dc2626" />
          <Text style={styles.logoutBtnText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Placeholder Status Banner */}
        <View style={styles.banner}>
          <ShieldCheck size={24} color="#7e22ce" />
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle}>Verified Farm Partner</Text>
            <Text style={styles.bannerSub}>
              You are connected to your assigned farm batches. Real-time commercial equity reports
              and dividend summaries will appear here once production reconciliation completes.
            </Text>
          </View>
        </View>

        {/* Profile Card */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>Account Details</Text>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Email</Text>
            <Text style={styles.detailVal}>{profile.email}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Role</Text>
            <Text style={[styles.detailVal, { color: '#7e22ce', fontWeight: '800' }]}>Partner</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Status</Text>
            <Text style={[styles.detailVal, { color: '#16a34a', fontWeight: '800' }]}>Active</Text>
          </View>
        </View>

        {/* Stale / Coming Soon Section */}
        <View style={styles.comingSoonBox}>
          <Clock size={20} color="#71717a" />
          <Text style={styles.comingSoonTitle}>Batch Analytics In Development</Text>
          <Text style={styles.comingSoonSub}>
            Assigned batch mortality trends, egg output, and profit-sharing breakdowns are being
            prepared by your farm administrator.
          </Text>
        </View>
      </ScrollView>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#f3e8ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: '#09090b',
  },
  subTitle: {
    fontSize: 12,
    color: '#71717a',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#fee2e2',
  },
  logoutBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#dc2626',
  },
  content: {
    padding: 16,
    gap: 16,
  },
  banner: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderRadius: 14,
    backgroundColor: '#f3e8ff',
    borderWidth: 1,
    borderColor: '#e9d5ff',
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#581c87',
  },
  bannerSub: {
    fontSize: 12,
    color: '#6b21a8',
    marginTop: 2,
    lineHeight: 18,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardSectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  detailLabel: {
    fontSize: 12,
    color: '#64748b',
  },
  detailVal: {
    fontSize: 12,
    fontWeight: '600',
    color: '#09090b',
  },
  comingSoonBox: {
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 6,
  },
  comingSoonTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
    marginTop: 4,
  },
  comingSoonSub: {
    fontSize: 12,
    color: '#71717a',
    textAlign: 'center',
    lineHeight: 18,
  },
});
