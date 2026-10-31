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
} from 'react-native';
import {
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react-native';
import { verifyResetCode, resetPassword, resendOtp } from '../../api/auth';

interface ResetPasswordScreenProps {
  email: string;
  onResetSuccess: () => void;
  onNavigateToLogin: () => void;
}

export const ResetPasswordScreen: React.FC<ResetPasswordScreenProps> = ({
  email,
  onResetSuccess,
  onNavigateToLogin,
}) => {
  const [otpCode, setOtpCode] = useState('');
  const [isCodeVerified, setIsCodeVerified] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [cooldown, setCooldown] = useState(60);

  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [cooldown]);

  // Step 1: Verify the 6-digit code
  const handleVerifyCode = async () => {
    setError(null);
    setInfoMsg(null);

    const cleanCode = otpCode.trim();
    if (cleanCode.length !== 6) {
      setError('Please enter the complete 6-digit recovery code.');
      return;
    }

    setLoading(true);
    try {
      await verifyResetCode(email, cleanCode);
      setIsCodeVerified(true);
      setInfoMsg('Code verified. You can now set your new password.');
    } catch (err: any) {
      setError(err.message || 'Invalid or expired recovery code');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Set the new password
  const handleUpdatePassword = async () => {
    setError(null);

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      await resetPassword(email, otpCode.trim(), newPassword);
      setSuccess(true);
      setTimeout(() => {
        onResetSuccess();
      }, 1800);
    } catch (err: any) {
      setError(err.message || 'Password update failed');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setError(null);
    setResending(true);
    setInfoMsg(null);

    try {
      await resendOtp(email);
      setInfoMsg('A fresh recovery code has been sent.');
      setCooldown(60);
    } catch (err: any) {
      setError(err.message || 'Failed to resend code');
    } finally {
      setResending(false);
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
          <TouchableOpacity
            style={styles.backButton}
            onPress={onNavigateToLogin}
          >
            <ArrowLeft size={16} color="#71717a" />
            <Text style={styles.backText}>Back to Sign In</Text>
          </TouchableOpacity>

          <View style={styles.header}>
            <View style={styles.iconContainer}>
              {isCodeVerified ? (
                <ShieldCheck size={28} color="#ffffff" />
              ) : (
                <KeyRound size={28} color="#ffffff" />
              )}
            </View>
            <Text style={styles.title}>
              {isCodeVerified ? 'Set New Password' : 'Verify Recovery Code'}
            </Text>
            <Text style={styles.subtitle}>
              {isCodeVerified
                ? 'Create a new secure password for:'
                : 'Enter recovery code sent to:'}
            </Text>
            <Text style={styles.emailHighlight}>{email}</Text>
          </View>

          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {infoMsg && !error && !success && (
            <View style={styles.infoBox}>
              <CheckCircle2 size={16} color="#09090b" />
              <Text style={styles.infoText}>{infoMsg}</Text>
            </View>
          )}

          {success && (
            <View style={styles.successBox}>
              <CheckCircle2 size={16} color="#15803d" />
              <Text style={styles.successText}>Password reset successfully! Redirecting...</Text>
            </View>
          )}

          {/* STEP 1: Enter & Verify Code First */}
          {!isCodeVerified ? (
            <View style={styles.form}>
              <Text style={styles.label}>6-Digit Recovery Code</Text>
              <View style={styles.inputContainer}>
                <KeyRound size={18} color="#71717a" style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, styles.otpInput]}
                  placeholder="123456"
                  placeholderTextColor="#a1a1aa"
                  keyboardType="number-pad"
                  maxLength={6}
                  value={otpCode}
                  onChangeText={(val) => setOtpCode(val.replace(/\D/g, ''))}
                />
              </View>

              <TouchableOpacity
                style={[
                  styles.button,
                  (loading || otpCode.trim().length !== 6) && styles.buttonDisabled,
                ]}
                onPress={handleVerifyCode}
                disabled={loading || otpCode.trim().length !== 6}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <View style={styles.buttonContent}>
                    <Text style={styles.buttonText}>Verify Code</Text>
                    <ArrowRight size={18} color="#ffffff" />
                  </View>
                )}
              </TouchableOpacity>

              <View style={styles.resendContainer}>
                {cooldown > 0 ? (
                  <Text style={styles.cooldownText}>
                    Resend code in <Text style={styles.boldText}>{cooldown}s</Text>
                  </Text>
                ) : (
                  <TouchableOpacity
                    onPress={handleResend}
                    disabled={resending}
                    style={styles.resendButton}
                  >
                    {resending ? (
                      <ActivityIndicator size="small" color="#09090b" />
                    ) : (
                      <>
                        <RefreshCw size={14} color="#09090b" />
                        <Text style={styles.resendText}>Resend Recovery Code</Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ) : (
            /* STEP 2: Show New Password fields after code verification */
            <View style={styles.form}>
              {/* New Password */}
              <Text style={styles.label}>New Password</Text>
              <View style={styles.inputContainer}>
                <Lock size={18} color="#71717a" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="At least 6 characters"
                  placeholderTextColor="#a1a1aa"
                  secureTextEntry={!showPassword}
                  value={newPassword}
                  onChangeText={setNewPassword}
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

              {/* Confirm Password */}
              <Text style={styles.label}>Confirm New Password</Text>
              <View style={styles.inputContainer}>
                <Lock size={18} color="#71717a" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Repeat new password"
                  placeholderTextColor="#a1a1aa"
                  secureTextEntry={!showConfirmPassword}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                />
                <TouchableOpacity
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  style={styles.eyeButton}
                >
                  {showConfirmPassword ? (
                    <EyeOff size={18} color="#71717a" />
                  ) : (
                    <Eye size={18} color="#71717a" />
                  )}
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.button, (loading || success) && styles.buttonDisabled]}
                onPress={handleUpdatePassword}
                disabled={loading || success}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <View style={styles.buttonContent}>
                    <Text style={styles.buttonText}>Update Password</Text>
                    <ArrowRight size={18} color="#ffffff" />
                  </View>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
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
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
  },
  backText: {
    fontSize: 13,
    color: '#71717a',
    fontWeight: '600',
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
  },
  emailHighlight: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
    marginTop: 2,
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
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f4f4f5',
    borderWidth: 1,
    borderColor: '#d4d4d8',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  infoText: {
    color: '#18181b',
    fontSize: 13,
    fontWeight: '600',
  },
  successBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  successText: {
    color: '#166534',
    fontSize: 13,
    fontWeight: '600',
  },
  form: {
    gap: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#3f3f46',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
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
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#09090b',
  },
  otpInput: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 8,
    textAlign: 'center',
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
  resendContainer: {
    alignItems: 'center',
    marginTop: 12,
  },
  cooldownText: {
    fontSize: 13,
    color: '#71717a',
  },
  boldText: {
    fontWeight: '800',
    color: '#09090b',
  },
  resendButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  resendText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
    textDecorationLine: 'underline',
  },
});
