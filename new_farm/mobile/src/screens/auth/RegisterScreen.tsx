import React, { useState } from 'react';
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
  FlatList,
} from 'react-native';
import {
  User,
  Mail,
  Phone,
  Building2,
  MapPin,
  Lock,
  Eye,
  EyeOff,
  ChevronDown,
  ArrowRight,
  ArrowLeft,
  X,
  CheckSquare,
  Square,
  Check,
  ShieldCheck,
} from 'lucide-react-native';
import { registerUser, NIGERIAN_STATES } from '../../api/auth';

interface RegisterScreenProps {
  onRegisterSuccess: (email: string) => void;
  onNavigateToLogin: () => void;
}

export const RegisterScreen: React.FC<RegisterScreenProps> = ({
  onRegisterSuccess,
  onNavigateToLogin,
}) => {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);

  // Step 1: Admin Profile
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  // Step 2: Farm Profile
  const [farmName, setFarmName] = useState('');
  const [farmState, setFarmState] = useState('Ogun');
  const [farmAddress, setFarmAddress] = useState('');
  const [hasMultipleBranches, setHasMultipleBranches] = useState(false);
  const [branchCount, setBranchCount] = useState<number>(2);

  // Step 3: Account Security
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [statePickerVisible, setStatePickerVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validateStep1 = (): boolean => {
    setError(null);
    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return false;
    }
    if (!email.trim() || !email.includes('@') || !email.includes('.')) {
      setError('Please enter a valid email address.');
      return false;
    }
    if (!phone.trim() || phone.trim().length < 7) {
      setError('Please enter a valid phone number (at least 7 digits).');
      return false;
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    setError(null);
    if (!farmName.trim()) {
      setError('Please enter your farm organization name.');
      return false;
    }
    if (!farmState.trim()) {
      setError('Please select your farm state.');
      return false;
    }
    if (!farmAddress.trim()) {
      setError('Please enter your farm location or full address.');
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (currentStep === 1) {
      if (validateStep1()) setCurrentStep(2);
    } else if (currentStep === 2) {
      if (validateStep2()) setCurrentStep(3);
    }
  };

  const handlePrev = () => {
    setError(null);
    if (currentStep === 3) setCurrentStep(2);
    else if (currentStep === 2) setCurrentStep(1);
    else onNavigateToLogin();
  };

  const handleRegister = async () => {
    setError(null);

    if (!password || !confirmPassword) {
      setError('Please create and confirm your password.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      await registerUser({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        farm_name: farmName.trim(),
        farm_state: farmState,
        farm_address: farmAddress.trim(),
        branch_count: hasMultipleBranches ? branchCount : 1,
        password,
      });

      onRegisterSuccess(email.trim().toLowerCase());
    } catch (err: any) {
      // If user is already registered but unverified, navigate them to OTP verification directly
      if (err.message && err.message.toLowerCase().includes('already registered but unverified')) {
        onRegisterSuccess(email.trim().toLowerCase());
        return;
      }
      setError(err.message || 'Registration failed');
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
        automaticallyAdjustKeyboardInsets={true}
      >
        <View style={styles.card}>
          {/* Back button */}
          <TouchableOpacity
            style={styles.backButton}
            onPress={handlePrev}
            activeOpacity={0.7}
          >
            <ArrowLeft size={16} color="#71717a" />
            <Text style={styles.backText}>
              {currentStep === 1 ? 'Back to Sign In' : 'Back to Previous Step'}
            </Text>
          </TouchableOpacity>

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.iconContainer}>
              <Building2 size={26} color="#ffffff" />
            </View>
            <Text style={styles.title}>Farm Registration</Text>
            <Text style={styles.subtitle}>
              Set up your farm organization in 3 simple steps
            </Text>
          </View>

          {/* Step Progress Indicator */}
          <View style={styles.stepIndicatorContainer}>
            {/* Step 1 Pill */}
            <TouchableOpacity
              style={styles.stepItem}
              onPress={() => {
                if (currentStep > 1) setCurrentStep(1);
              }}
              activeOpacity={currentStep > 1 ? 0.7 : 1}
            >
              <View
                style={[
                  styles.stepCircle,
                  currentStep >= 1 && styles.stepCircleActive,
                  currentStep > 1 && styles.stepCircleCompleted,
                ]}
              >
                {currentStep > 1 ? (
                  <Check size={14} color="#ffffff" />
                ) : (
                  <Text style={[styles.stepNumber, currentStep === 1 && styles.stepNumberActive]}>1</Text>
                )}
              </View>
              <Text style={[styles.stepLabel, currentStep === 1 && styles.stepLabelActive]}>Admin</Text>
            </TouchableOpacity>

            {/* Connector 1-2 */}
            <View style={[styles.stepLine, currentStep >= 2 && styles.stepLineActive]} />

            {/* Step 2 Pill */}
            <TouchableOpacity
              style={styles.stepItem}
              onPress={() => {
                if (currentStep === 1 && validateStep1()) setCurrentStep(2);
                else if (currentStep > 2) setCurrentStep(2);
              }}
              activeOpacity={currentStep !== 2 ? 0.7 : 1}
            >
              <View
                style={[
                  styles.stepCircle,
                  currentStep >= 2 && styles.stepCircleActive,
                  currentStep > 2 && styles.stepCircleCompleted,
                ]}
              >
                {currentStep > 2 ? (
                  <Check size={14} color="#ffffff" />
                ) : (
                  <Text style={[styles.stepNumber, currentStep === 2 && styles.stepNumberActive]}>2</Text>
                )}
              </View>
              <Text style={[styles.stepLabel, currentStep === 2 && styles.stepLabelActive]}>Farm</Text>
            </TouchableOpacity>

            {/* Connector 2-3 */}
            <View style={[styles.stepLine, currentStep >= 3 && styles.stepLineActive]} />

            {/* Step 3 Pill */}
            <TouchableOpacity
              style={styles.stepItem}
              onPress={() => {
                if (currentStep === 1 && validateStep1()) {
                  if (validateStep2()) setCurrentStep(3);
                } else if (currentStep === 2 && validateStep2()) {
                  setCurrentStep(3);
                }
              }}
              activeOpacity={currentStep < 3 ? 0.7 : 1}
            >
              <View
                style={[
                  styles.stepCircle,
                  currentStep === 3 && styles.stepCircleActive,
                ]}
              >
                <Text style={[styles.stepNumber, currentStep === 3 && styles.stepNumberActive]}>3</Text>
              </View>
              <Text style={[styles.stepLabel, currentStep === 3 && styles.stepLabelActive]}>Security</Text>
            </TouchableOpacity>
          </View>

          {/* Step Header Notice */}
          <View style={styles.stepHeaderBox}>
            <Text style={styles.stepCategory}>
              Step {currentStep} of 3 &bull;{' '}
              {currentStep === 1
                ? 'Admin Profile'
                : currentStep === 2
                ? 'Farm Organization'
                : 'Account Security'}
            </Text>
            <Text style={styles.stepInstruction}>
              {currentStep === 1
                ? 'Enter your name and contact info as the farm administrator.'
                : currentStep === 2
                ? 'Provide details about your poultry or livestock farm.'
                : 'Create a secure password to protect your operations.'}
            </Text>
          </View>

          {/* Error Banner */}
          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* STEP 1: ADMIN PERSONAL DETAILS */}
          {currentStep === 1 && (
            <View style={styles.form}>
              {/* Full Name */}
              <Text style={styles.label}>Full Name *</Text>
              <View style={styles.inputContainer}>
                <User size={18} color="#71717a" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Adebayo Alabi"
                  placeholderTextColor="#a1a1aa"
                  value={fullName}
                  onChangeText={setFullName}
                  autoCapitalize="words"
                />
              </View>

              {/* Email */}
              <Text style={styles.label}>Email Address *</Text>
              <View style={styles.inputContainer}>
                <Mail size={18} color="#71717a" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="e.g. adebayo@alabi-farms.ng"
                  placeholderTextColor="#a1a1aa"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>

              {/* Phone */}
              <Text style={styles.label}>Phone Number *</Text>
              <View style={styles.inputContainer}>
                <Phone size={18} color="#71717a" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="e.g. 08031234567"
                  placeholderTextColor="#a1a1aa"
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={setPhone}
                />
              </View>

              {/* Continue to Step 2 Button */}
              <TouchableOpacity
                style={styles.button}
                onPress={handleNext}
                activeOpacity={0.8}
              >
                <View style={styles.buttonContent}>
                  <Text style={styles.buttonText}>Next: Farm Setup</Text>
                  <ArrowRight size={18} color="#ffffff" />
                </View>
              </TouchableOpacity>
            </View>
          )}

          {/* STEP 2: FARM DETAILS */}
          {currentStep === 2 && (
            <View style={styles.form}>
              {/* Farm Name */}
              <Text style={styles.label}>Farm Organization Name *</Text>
              <View style={styles.inputContainer}>
                <Building2 size={18} color="#71717a" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Alabi Integrated Farms"
                  placeholderTextColor="#a1a1aa"
                  value={farmName}
                  onChangeText={setFarmName}
                />
              </View>

              {/* Farm State Dropdown */}
              <Text style={styles.label}>Farm State (Nigeria) *</Text>
              <TouchableOpacity
                style={styles.inputContainer}
                onPress={() => setStatePickerVisible(true)}
                activeOpacity={0.7}
              >
                <MapPin size={18} color="#71717a" style={styles.inputIcon} />
                <Text style={styles.pickerText}>{farmState}</Text>
                <ChevronDown size={18} color="#71717a" />
              </TouchableOpacity>

              {/* Farm Address */}
              <Text style={styles.label}>Farm Location / Full Address *</Text>
              <View style={[styles.inputContainer, styles.textAreaContainer]}>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="e.g. KM 12, Abeokuta-Ibadan Expressway, Ogun State"
                  placeholderTextColor="#a1a1aa"
                  multiline
                  numberOfLines={2}
                  value={farmAddress}
                  onChangeText={setFarmAddress}
                />
              </View>

              {/* Multiple Branches Option */}
              <TouchableOpacity
                style={styles.checkboxContainer}
                onPress={() => {
                  const next = !hasMultipleBranches;
                  setHasMultipleBranches(next);
                  if (!next) setBranchCount(1);
                  else if (branchCount < 2) setBranchCount(2);
                }}
                activeOpacity={0.7}
              >
                {hasMultipleBranches ? (
                  <CheckSquare size={20} color="#09090b" />
                ) : (
                  <Square size={20} color="#a1a1aa" />
                )}
                <View style={styles.checkboxTextContainer}>
                  <Text style={styles.checkboxTitle}>
                    My farm has multiple branches / locations
                  </Text>
                  <Text style={styles.checkboxSubtitle}>
                    Check if your farm operates across separate sites or pens.
                  </Text>
                </View>
              </TouchableOpacity>

              {hasMultipleBranches && (
                <View style={styles.branchesSelectorBox}>
                  <Text style={styles.label}>Total Number of Branches (including main site)</Text>
                  <View style={styles.branchCounterRow}>
                    <TouchableOpacity
                      style={styles.counterBtn}
                      onPress={() => setBranchCount(Math.max(2, branchCount - 1))}
                    >
                      <Text style={styles.counterBtnText}>-</Text>
                    </TouchableOpacity>
                    <Text style={styles.branchCountDisplay}>{branchCount}</Text>
                    <TouchableOpacity
                      style={styles.counterBtn}
                      onPress={() => setBranchCount(Math.min(50, branchCount + 1))}
                    >
                      <Text style={styles.counterBtnText}>+</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.branchHint}>
                    Your primary address above will be assigned to your Main Branch. You will configure the remaining {branchCount - 1} branch(es) on your dashboard.
                  </Text>
                </View>
              )}

              {/* Dual Action Buttons */}
              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={handlePrev}
                  activeOpacity={0.8}
                >
                  <ArrowLeft size={16} color="#09090b" />
                  <Text style={styles.secondaryButtonText}>Back</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.button, { flex: 1.6, marginTop: 0 }]}
                  onPress={handleNext}
                  activeOpacity={0.8}
                >
                  <View style={styles.buttonContent}>
                    <Text style={styles.buttonText}>Next: Security</Text>
                    <ArrowRight size={18} color="#ffffff" />
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* STEP 3: SECURITY & FINAL REGISTRATION */}
          {currentStep === 3 && (
            <View style={styles.form}>
              {/* Summary Review Card */}
              <View style={styles.summaryBox}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <ShieldCheck size={16} color="#09090b" />
                  <Text style={styles.summaryTitle}>Registration Summary</Text>
                </View>
                <Text style={styles.summaryText}>{farmName || 'Farm Organization'}</Text>
                <Text style={styles.summarySubText}>
                  {farmState} State &bull; {hasMultipleBranches ? `${branchCount} Branches` : 'Single Branch'}
                </Text>
                <Text style={[styles.summarySubText, { marginTop: 4 }]}>
                  Admin: {fullName} ({email})
                </Text>
              </View>

              {/* Password */}
              <Text style={styles.label}>Password (Min. 6 Characters) *</Text>
              <View style={styles.inputContainer}>
                <Lock size={18} color="#71717a" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="••••••••"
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

              {/* Confirm Password */}
              <Text style={styles.label}>Confirm Password *</Text>
              <View style={styles.inputContainer}>
                <Lock size={18} color="#71717a" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="••••••••"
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

              {/* Dual Action Buttons */}
              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.secondaryButton}
                  onPress={handlePrev}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  <ArrowLeft size={16} color="#09090b" />
                  <Text style={styles.secondaryButtonText}>Back</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.button, { flex: 2, marginTop: 0 }, loading && styles.buttonDisabled]}
                  onPress={handleRegister}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  {loading ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <View style={styles.buttonContent}>
                      <Text style={styles.buttonText}>Complete Registration</Text>
                      <ArrowRight size={18} color="#ffffff" />
                    </View>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>Already registered? </Text>
            <TouchableOpacity onPress={onNavigateToLogin}>
              <Text style={styles.footerLink}>Sign In</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* State Picker Modal */}
      <Modal
        visible={statePickerVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setStatePickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select State</Text>
              <TouchableOpacity onPress={() => setStatePickerVisible(false)}>
                <X size={20} color="#09090b" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={NIGERIAN_STATES}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.stateItem,
                    farmState === item && styles.stateItemSelected,
                  ]}
                  onPress={() => {
                    setFarmState(item);
                    setStatePickerVisible(false);
                  }}
                >
                  <Text
                    style={[
                      styles.stateItemText,
                      farmState === item && styles.stateItemTextSelected,
                    ]}
                  >
                    {item}
                  </Text>
                </TouchableOpacity>
              )}
            />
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
    paddingVertical: 32,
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
    marginBottom: 16,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#09090b',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: '#09090b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 12,
    color: '#71717a',
    marginTop: 4,
    textAlign: 'center',
  },
  stepIndicatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  stepItem: {
    alignItems: 'center',
    width: 60,
  },
  stepCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f4f4f5',
    borderWidth: 1.5,
    borderColor: '#d4d4d8',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  stepCircleActive: {
    backgroundColor: '#09090b',
    borderColor: '#09090b',
  },
  stepCircleCompleted: {
    backgroundColor: '#18181b',
    borderColor: '#18181b',
  },
  stepNumber: {
    fontSize: 13,
    fontWeight: '800',
    color: '#71717a',
  },
  stepNumberActive: {
    color: '#ffffff',
  },
  stepLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#a1a1aa',
    textTransform: 'uppercase',
  },
  stepLabelActive: {
    color: '#09090b',
    fontWeight: '800',
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#e4e4e7',
    marginBottom: 16,
    marginHorizontal: 4,
  },
  stepLineActive: {
    backgroundColor: '#09090b',
  },
  stepHeaderBox: {
    marginBottom: 14,
    backgroundColor: '#f8fafc',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  stepCategory: {
    fontSize: 11,
    fontWeight: '800',
    color: '#09090b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  stepInstruction: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
    lineHeight: 16,
  },
  errorBox: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    color: '#dc2626',
    fontSize: 13,
    fontWeight: '600',
  },
  form: {
    gap: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#3f3f46',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 8,
    marginBottom: 4,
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
  pickerText: {
    flex: 1,
    fontSize: 14,
    color: '#09090b',
    fontWeight: '600',
  },
  textAreaContainer: {
    height: 64,
    alignItems: 'flex-start',
    paddingVertical: 8,
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#09090b',
  },
  textArea: {
    height: 50,
    textAlignVertical: 'top',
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
    marginTop: 16,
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
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  secondaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#d4d4d8',
    backgroundColor: '#ffffff',
  },
  secondaryButtonText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#09090b',
    textTransform: 'uppercase',
  },
  summaryBox: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  summaryTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#09090b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  summaryText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#09090b',
  },
  summarySubText: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '60%',
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#09090b',
  },
  stateItem: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f4f4f5',
  },
  stateItemSelected: {
    backgroundColor: '#f4f4f5',
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  stateItemText: {
    fontSize: 14,
    color: '#3f3f46',
  },
  stateItemTextSelected: {
    fontWeight: '800',
    color: '#09090b',
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#fafafa',
    borderWidth: 1,
    borderColor: '#e4e4e7',
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
  },
  checkboxTextContainer: {
    flex: 1,
  },
  checkboxTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#09090b',
    textTransform: 'uppercase',
  },
  checkboxSubtitle: {
    fontSize: 11,
    color: '#71717a',
    marginTop: 2,
  },
  branchesSelectorBox: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d4d4d8',
    borderRadius: 12,
    padding: 12,
    marginTop: 6,
  },
  branchCounterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginVertical: 8,
  },
  counterBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#09090b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  counterBtnText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  branchCountDisplay: {
    fontSize: 20,
    fontWeight: '900',
    color: '#09090b',
  },
  branchHint: {
    fontSize: 11,
    color: '#71717a',
    lineHeight: 15,
  },
});
