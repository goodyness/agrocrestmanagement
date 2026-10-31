import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
  Alert,
} from 'react-native';
import { Mail, Lock, Eye, EyeOff, Building2, ArrowRight, AlertTriangle, Globe } from 'lucide-react-native';
import {
  loginUser,
  saveAuthSession,
  loadAuthSession,
  loadOfflineProfile,
  getApiBaseUrl,
  setApiBaseUrl,
  AuthProfile,
} from '../../api/auth';

interface LoginScreenProps {
  onLoginSuccess: (profile: AuthProfile) => void;
  onNavigateToRegister: () => void;
  onNavigateToForgotPassword: () => void;
  onNavigateToVerifyOtp: (email: string) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLoginSuccess,
  onNavigateToRegister,
  onNavigateToForgotPassword,
  onNavigateToVerifyOtp,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverUrl, setServerUrl] = useState(getApiBaseUrl());
  const [showServerModal, setShowServerModal] = useState(false);
  const [customUrlInput, setCustomUrlInput] = useState(getApiBaseUrl());

  useEffect(() => {
    setServerUrl(getApiBaseUrl());
    setCustomUrlInput(getApiBaseUrl());
  }, []);

  const [suspensionInfo, setSuspensionInfo] = useState<{
    reason: string;
    duration_type?: string;
    duration_value?: number;
    suspended_until?: string | null;
    is_indefinite?: boolean;
  } | null>(null);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('Please provide email and password.');
      return;
    }

    setError(null);
    setSuspensionInfo(null);
    setLoading(true);

    try {
      const res = await loginUser(email.trim().toLowerCase(), password);

      if (res.suspended) {
        setSuspensionInfo({
          reason: res.suspension_reason || 'No specific reason provided.',
          duration_type: res.duration_type,
          duration_value: res.duration_value,
          suspended_until: res.suspended_until,
          is_indefinite: res.is_indefinite,
        });
        return;
      }

      if (res.unverified) {
        onNavigateToVerifyOtp(res.email || email.trim().toLowerCase());
        return;
      }

      if (res.data) {
        await saveAuthSession(res.data);
        onLoginSuccess(res.data);
      }
    } catch (err: any) {
      const errMsg = (err.message || '').toLowerCase();
      const isNetworkError =
        errMsg.includes('network request failed') ||
        errMsg.includes('timed out') ||
        errMsg.includes('unable to reach server') ||
        errMsg.includes('internet connection') ||
        errMsg.includes('failed to fetch') ||
        errMsg.includes('offline') ||
        errMsg.includes('could not connect') ||
        err.name === 'AbortError';

      if (isNetworkError) {
        const cached = (await loadAuthSession()) || (await loadOfflineProfile());
        if (cached && cached.email.toLowerCase() === email.trim().toLowerCase()) {
          Alert.alert(
            'Offline Mode',
            `No internet connection. Restoring offline session for ${cached.full_name || cached.email}. Data will sync when you reconnect.`,
            [
              {
                text: 'Continue Offline',
                onPress: async () => {
                  await saveAuthSession(cached);
                  onLoginSuccess(cached);
                },
              },
            ]
          );
        } else if (cached) {
          setError(`Offline — saved session on this device is for "${cached.email}". Enter that email to use offline.`);
        } else {
          setError('No internet connection and no saved session found. Please connect to the internet to sign in for the first time.');
        }
      } else {
        setError(err.message || 'Login failed');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.iconContainer}>
              <Building2 size={28} color="#ffffff" />
            </View>
            <Text style={styles.title}>Sign In</Text>
            <Text style={styles.subtitle}>
              Access your farm operations and field logs
            </Text>
          </View>

          {/* Suspension Alert Message */}
          {suspensionInfo && (
            <View style={styles.suspensionBox}>
              <View style={styles.suspensionHeader}>
                <AlertTriangle size={16} color="#ffffff" />
                <Text style={styles.suspensionTitle}>Staff Account Suspended</Text>
              </View>
              <Text style={styles.suspensionDesc}>
                Your field operations login has been suspended by farm administration.
              </Text>
              <View style={styles.suspensionReasonCard}>
                <Text style={styles.suspensionReasonLabel}>REASON</Text>
                <Text style={styles.suspensionReasonText}>{suspensionInfo.reason}</Text>
              </View>
              <Text style={styles.suspensionDuration}>
                Duration:{' '}
                {suspensionInfo.is_indefinite
                  ? 'Indefinite (Subject to review by administration)'
                  : `${suspensionInfo.duration_value} ${suspensionInfo.duration_type} ${
                      suspensionInfo.suspended_until
                        ? `(Expires ${new Date(suspensionInfo.suspended_until).toLocaleDateString()})`
                        : ''
                    }`}
              </Text>
            </View>
          )}

          {/* Error Message */}
          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Form */}
          <View style={styles.form}>
            <Text style={styles.label}>Email Address</Text>
            <View style={styles.inputContainer}>
              <Mail size={18} color="#71717a" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="your.email@farm.ng"
                placeholderTextColor="#a1a1aa"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            <View style={styles.labelRow}>
              <Text style={styles.label}>Password</Text>
              <TouchableOpacity onPress={onNavigateToForgotPassword}>
                <Text style={styles.forgotText}>Forgot password?</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.inputContainer}>
              <Lock size={18} color="#71717a" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢"
                placeholderTextColor="#a1a1aa"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeButton}
              >
                {showPassword ? (
                  <EyeOff size={18} color="#71717a" />
                ) : (
                  <Eye size={18} color="#71717a" />
                )}
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <View style={styles.buttonContent}>
                  <Text style={styles.buttonText}>Sign In</Text>
                  <ArrowRight size={18} color="#ffffff" />
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Switch to Register */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>Don't have an account? </Text>
            <TouchableOpacity onPress={onNavigateToRegister}>
              <Text style={styles.footerLink}>Create Farm Account</Text>
            </TouchableOpacity>
          </View>

          {/* Server Connection Bar */}
          <View style={styles.serverBar}>
            <View style={styles.serverBarLeft}>
              <Globe size={13} color="#71717a" />
              <Text style={styles.serverBarUrl} numberOfLines={1}>{serverUrl}</Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                setCustomUrlInput(serverUrl);
                setShowServerModal(true);
              }}
              style={styles.serverBarBtn}
            >
              <Text style={styles.serverBarBtnText}>Change</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Server Config Modal */}
      <Modal visible={showServerModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Backend Server Connection</Text>
            <Text style={styles.modalDesc}>
              Enter your backend API URL (e.g. public tunnel or local network IP).
            </Text>
            <TextInput
              style={styles.modalInput}
              value={customUrlInput}
              onChangeText={setCustomUrlInput}
              placeholder="https://bride-gumming-degree.ngrok-free.dev"
              placeholderTextColor="#a1a1aa"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setShowServerModal(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={async () => {
                  if (customUrlInput.trim()) {
                    await setApiBaseUrl(customUrlInput.trim());
                    setServerUrl(getApiBaseUrl());
                  }
                  setShowServerModal(false);
                }}
              >
                <Text style={styles.modalSaveText}>Save & Apply</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fafafa',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e4e4e7',
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  iconContainer: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: '#09090b',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: '#09090b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 13,
    color: '#71717a',
    marginTop: 4,
    textAlign: 'center',
  },
  errorBox: {
    backgroundColor: '#f4f4f5',
    borderWidth: 1,
    borderColor: '#d4d4d8',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    color: '#18181b',
    fontSize: 13,
    fontWeight: '600',
  },
  form: {
    gap: 12,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#3f3f46',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  forgotText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#71717a',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#d4d4d8',
    borderRadius: 12,
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    height: 48,
    marginBottom: 8,
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#09090b',
  },
  eyeButton: {
    padding: 6,
  },
  button: {
    backgroundColor: '#09090b',
    height: 50,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    backgroundColor: '#a1a1aa',
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  footerText: {
    fontSize: 13,
    color: '#71717a',
  },
  footerLink: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
    textDecorationLine: 'underline',
  },
  suspensionBox: {
    backgroundColor: '#09090b',
    padding: 16,
    borderRadius: 14,
    marginBottom: 16,
  },
  suspensionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  suspensionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  suspensionDesc: {
    fontSize: 12,
    color: '#a1a1aa',
    lineHeight: 18,
    marginBottom: 10,
  },
  suspensionReasonCard: {
    backgroundColor: '#18181b',
    padding: 10,
    borderRadius: 8,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  suspensionReasonLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#71717a',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  suspensionReasonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ffffff',
  },
  suspensionDuration: {
    fontSize: 11,
    color: '#a1a1aa',
    fontWeight: '500',
  },
  serverBar: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#f4f4f5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  serverBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    marginRight: 8,
  },
  serverBarUrl: {
    fontSize: 11,
    color: '#71717a',
    fontWeight: '500',
    flex: 1,
  },
  serverBarBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#f4f4f5',
    borderWidth: 1,
    borderColor: '#e4e4e7',
  },
  serverBarBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#09090b',
    textTransform: 'uppercase',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e4e4e7',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#09090b',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  modalDesc: {
    fontSize: 12,
    color: '#71717a',
    lineHeight: 17,
    marginBottom: 16,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#d4d4d8',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#09090b',
    backgroundColor: '#fafafa',
    marginBottom: 18,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d4d4d8',
  },
  modalCancelText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#71717a',
  },
  modalSaveBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#09090b',
  },
  modalSaveText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
});

