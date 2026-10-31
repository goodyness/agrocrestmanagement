import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View, Text, ActivityIndicator, LogBox, Platform } from 'react-native';

LogBox.ignoreLogs([
  'fetch failed',
  'The Internet connection appears to be offline',
  'Network request failed',
  'Operating in offline mode',
  'WatermelonDB SQLite Adapter Error',
  'Possible Unhandled Promise Rejection',
  'You are trying to sync a collection named',
]);
import { SafeAreaProvider, SafeAreaView, initialWindowMetrics } from 'react-native-safe-area-context';
import { networkSyncManager } from './src/sync/networkStatus';
import { WorkerDashboard } from './src/screens/worker/WorkerDashboard';
import { FarmAdminDashboard } from './src/screens/admin/FarmAdminDashboard';
import { PartnerDashboard } from './src/screens/partner/PartnerDashboard';
import { LoginScreen } from './src/screens/auth/LoginScreen';
import { RegisterScreen } from './src/screens/auth/RegisterScreen';
import { VerifyOtpScreen } from './src/screens/auth/VerifyOtpScreen';
import { ForgotPasswordScreen } from './src/screens/auth/ForgotPasswordScreen';
import { ResetPasswordScreen } from './src/screens/auth/ResetPasswordScreen';
import {
  loadAuthSession,
  clearAuthSession,
  getApiBaseUrl,
  initApiBaseUrl,
  AuthProfile,
} from './src/api/auth';

type AuthScreenState = 'login' | 'register' | 'verify_otp' | 'forgot_password' | 'reset_password';

export default function App() {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<AuthProfile | null>(null);
  const [authScreen, setAuthScreen] = useState<AuthScreenState>('login');
  const [targetEmail, setTargetEmail] = useState('');

  useEffect(() => {
    async function initSession() {
      try {
        await initApiBaseUrl();
        const savedSession = await loadAuthSession();
        if (savedSession && savedSession.is_verified) {
          setProfile(savedSession);
          networkSyncManager.init(savedSession.access_token, getApiBaseUrl());
          // Bug 1.5 fix: expired JWT during background sync triggers re-login
          networkSyncManager.setOnAuthExpired(() => {
            clearAuthSession();
            setProfile(null);
            setAuthScreen('login');
          });
        }
      } catch (err) {
        console.warn('Session restore warning:', err);
      } finally {
        setReady(true);
      }
    }
    initSession();
  }, []);

  const handleAuthSuccess = (userProfile: AuthProfile) => {
    setProfile(userProfile);
    networkSyncManager.init(userProfile.access_token, getApiBaseUrl());
    // Bug 1.5 fix: if JWT expires mid-session, automatically log the user out
    networkSyncManager.setOnAuthExpired(() => handleLogout());
  };

  const handleLogout = async () => {
    await clearAuthSession();
    setProfile(null);
    setAuthScreen('login');
  };

  const renderContent = () => {
    if (!ready) {
      return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#09090b" />
          <Text style={styles.loadingText}>Initializing Farm Operations...</Text>
        </View>
      );
    }

    // If user is authenticated and verified, render dashboard
    if (profile) {
      const isFarmAdmin = ['farm_owner', 'farm_admin', 'farm_supervisor'].includes(profile.role);
      return (
        <View style={styles.container}>
          <StatusBar style="dark" />
          {isFarmAdmin ? (
            <FarmAdminDashboard profile={profile} onLogout={handleLogout} />
          ) : profile.role === 'partner' ? (
            <SafeAreaView style={styles.container} edges={['top']}>
              <PartnerDashboard profile={profile} onLogout={handleLogout} />
            </SafeAreaView>
          ) : (
            <WorkerDashboard
              profile={profile}
              workerName={profile.full_name}
              organizationId={profile.organization_id || ''}
              farmId={profile.farm_id || ''}
              token={profile.access_token}
              onLogout={handleLogout}
            />
          )}
        </View>
      );
    }

    // Otherwise, render requested Auth screen
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="dark" />
        {authScreen === 'login' && (
          <LoginScreen
            onLoginSuccess={handleAuthSuccess}
            onNavigateToRegister={() => setAuthScreen('register')}
            onNavigateToForgotPassword={() => setAuthScreen('forgot_password')}
            onNavigateToVerifyOtp={(email) => {
              setTargetEmail(email);
              setAuthScreen('verify_otp');
            }}
          />
        )}

        {authScreen === 'register' && (
          <RegisterScreen
            onRegisterSuccess={(email) => {
              setTargetEmail(email);
              setAuthScreen('verify_otp');
            }}
            onNavigateToLogin={() => setAuthScreen('login')}
          />
        )}

        {authScreen === 'verify_otp' && (
          <VerifyOtpScreen
            email={targetEmail}
            onVerificationSuccess={handleAuthSuccess}
            onNavigateToLogin={() => setAuthScreen('login')}
          />
        )}

        {authScreen === 'forgot_password' && (
          <ForgotPasswordScreen
            onNavigateToReset={(email) => {
              setTargetEmail(email);
              setAuthScreen('reset_password');
            }}
            onNavigateToLogin={() => setAuthScreen('login')}
          />
        )}

        {authScreen === 'reset_password' && (
          <ResetPasswordScreen
            email={targetEmail}
            onResetSuccess={() => setAuthScreen('login')}
            onNavigateToLogin={() => setAuthScreen('login')}
          />
        )}
      </SafeAreaView>
    );
  };

  const fallbackMetrics = initialWindowMetrics || {
    frame: { x: 0, y: 0, width: 390, height: 844 },
    insets: {
      top: Platform.OS === 'android' ? 24 : 44,
      bottom: Platform.OS === 'android' ? 24 : 34,
      left: 0,
      right: 0,
    },
  };

  return (
    <SafeAreaProvider initialMetrics={fallbackMetrics}>
      {renderContent()}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fafafa',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#71717a',
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
