import { Platform } from 'react-native';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
  'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT - Abuja', 'Gombe',
  'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos',
  'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto',
  'Taraba', 'Yobe', 'Zamfara'
];

let cachedApiBaseUrl: string | null = null;

export async function initApiBaseUrl(): Promise<string> {
  try {
    const saved = await AsyncStorage.getItem('@farmops_api_base_url');
    if (saved && saved.trim()) {
      const trimmed = saved.trim().replace(/\/+$/, '');
      if (trimmed.includes('exp.direct')) {
        await AsyncStorage.removeItem('@farmops_api_base_url');
        cachedApiBaseUrl = null;
        return getApiBaseUrl();
      }
      cachedApiBaseUrl = trimmed;
      return cachedApiBaseUrl;
    }
  } catch {}
  return getApiBaseUrl();
}

export async function setApiBaseUrl(url: string): Promise<void> {
  cachedApiBaseUrl = url.trim().replace(/\/+$/, '');
  try {
    await AsyncStorage.setItem('@farmops_api_base_url', cachedApiBaseUrl);
  } catch {}
}

export const PUBLIC_BACKEND_URL = 'https://bride-gumming-degree.ngrok-free.dev';

export function getApiBaseUrl(): string {
  if (cachedApiBaseUrl) {
    return cachedApiBaseUrl;
  }
  if (Platform.OS === 'web') {
    return 'http://localhost:8000';
  }
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any)?.expoGoConfig?.debuggerHost ||
    (Constants as any)?.manifest?.debuggerHost ||
    (Constants as any)?.manifest2?.extra?.expoGo?.debuggerHost ||
    Constants.experienceUrl?.replace(/^exp:\/\//, '');

  // If Expo is running in tunnel mode (exp.direct or ngrok) or on cellular data, use our public backend tunnel
  if (hostUri && (hostUri.includes('exp.direct') || hostUri.includes('ngrok'))) {
    return PUBLIC_BACKEND_URL;
  }

  if (hostUri) {
    const ip = hostUri.split(':')[0];
    if (ip && ip !== 'localhost' && ip !== '127.0.0.1') {
      return `http://${ip}:8000`;
    }
  }
  // Default to public backend tunnel for seamless connectivity over cellular data or different networks
  return PUBLIC_BACKEND_URL;
}

export async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs: number = 8000
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'ngrok-skip-browser-warning': 'true',
        ...(options.headers || {}),
      },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return response;
  } catch (err: any) {
    clearTimeout(timeoutId);
    const msg = (err.message || '').toLowerCase();
    if (err.name === 'AbortError') {
      const serverHost = url.replace(/^(https?:\/\/[^\/]+).*/, '$1');
      throw new Error(`Connection timed out (${timeoutMs / 1000}s). Server at ${serverHost} did not respond. Check Wi-Fi or server IP.`);
    }
    if (
      msg.includes('network request failed') ||
      msg.includes('failed to fetch') ||
      msg.includes('internet connection') ||
      msg.includes('offline') ||
      msg.includes('could not connect')
    ) {
      const serverHost = url.replace(/^(https?:\/\/[^\/]+).*/, '$1');
      throw new Error(`Unable to reach server at ${serverHost}. Check your Wi-Fi or internet connection.`);
    }
    throw err;
  }
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  phone: string;
  farm_name: string;
  farm_state: string;
  farm_address: string;
  branch_count?: number;
  password: string;
}

export interface AuthProfile {
  access_token: string;
  token_type: string;
  user_id: string;
  email: string;
  full_name: string;
  role: string;
  is_verified: boolean;
  redirect_path: string;
  organization_id?: string;
  farm_id?: string;
  phone?: string;
  farm_name?: string;
}

export async function registerUser(payload: RegisterPayload) {
  const url = `${getApiBaseUrl()}/api/v1/auth/register`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || 'Registration failed');
  }
  return data;
}

export async function verifyOtp(email: string, otp_code: string): Promise<AuthProfile> {
  const url = `${getApiBaseUrl()}/api/v1/auth/verify-otp`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp_code }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || 'Invalid or expired OTP');
  }
  return data;
}

export async function resendOtp(email: string) {
  const url = `${getApiBaseUrl()}/api/v1/auth/resend-otp`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || 'Failed to resend code');
  }
  return data;
}

export interface MobileLoginResult {
  data?: AuthProfile;
  unverified?: boolean;
  suspended?: boolean;
  email?: string;
  message?: string;
  suspension_reason?: string;
  duration_type?: string;
  duration_value?: number;
  suspended_until?: string | null;
  is_indefinite?: boolean;
}

export async function loginUser(email: string, password: string): Promise<MobileLoginResult> {
  const url = `${getApiBaseUrl()}/api/v1/auth/login`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();

  if (res.status === 403 && data.code === 'UNVERIFIED') {
    return { unverified: true, email: data.email, message: data.detail };
  }

  if (res.status === 403 && data.code === 'ACCOUNT_SUSPENDED') {
    return {
      suspended: true,
      email: data.email,
      message: data.detail,
      suspension_reason: data.reason,
      duration_type: data.duration_type,
      duration_value: data.duration_value,
      suspended_until: data.suspended_until,
      is_indefinite: data.is_indefinite,
    };
  }

  if (!res.ok) {
    throw new Error(data.detail || 'Invalid credentials');
  }
  return { data };
}

export async function forgotPassword(email: string) {
  const url = `${getApiBaseUrl()}/api/v1/auth/forgot-password`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || 'Request failed');
  }
  return data;
}

export async function verifyResetCode(email: string, otp_code: string) {
  const url = `${getApiBaseUrl()}/api/v1/auth/verify-reset-code`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp_code }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || 'Invalid or expired recovery code');
  }
  return data;
}

export async function resetPassword(email: string, otp_code: string, new_password: string) {
  const url = `${getApiBaseUrl()}/api/v1/auth/reset-password`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp_code, new_password }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || 'Password reset failed');
  }
  return data;
}

export async function clearTenantCachedData() {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const keysToRemove = allKeys.filter((k) =>
      k.startsWith('@cached_') ||
      k.startsWith('@offline_') ||
      k.startsWith('@offline_pending_')
    );
    if (keysToRemove.length > 0) {
      await AsyncStorage.multiRemove(keysToRemove);
      console.log(`[AUTH] Purged ${keysToRemove.length} tenant cache keys from AsyncStorage.`);
    }
  } catch (err) {
    console.warn('[AUTH] Error clearing tenant cached data:', err);
  }
}

export async function resetLocalDatabase() {
  try {
    const { database } = require('../database');
    await database.write(async () => {
      await database.unsafeResetDatabase();
    });
    console.log('[AUTH] WatermelonDB local database safely reset for new tenant.');
  } catch (err) {
    console.warn('[AUTH] Failed to reset WatermelonDB:', err);
  }
}

export async function saveAuthSession(profile: AuthProfile) {
  const previousOrgId = await AsyncStorage.getItem('@last_active_org_id');
  const previousUserId = await AsyncStorage.getItem('@last_active_user_id');

  // Multi-tenant isolation: If user or org changed, purge all previous tenant cache and reset database!
  if (
    (previousOrgId && profile.organization_id && previousOrgId !== profile.organization_id) ||
    (previousUserId && profile.user_id && previousUserId !== profile.user_id)
  ) {
    console.log(`[AUTH] Switched tenant/user (${previousOrgId} -> ${profile.organization_id}). Purging local cache.`);
    await clearTenantCachedData();
    await resetLocalDatabase();
  }

  await AsyncStorage.setItem('auth_token', profile.access_token);
  await AsyncStorage.setItem('user_profile', JSON.stringify(profile));
  // Preserve offline device profile so offline re-entry works even if user logged out
  await AsyncStorage.setItem('@last_offline_profile', JSON.stringify(profile));
  if (profile.organization_id) {
    await AsyncStorage.setItem('@last_active_org_id', profile.organization_id);
  }
  if (profile.user_id) {
    await AsyncStorage.setItem('@last_active_user_id', profile.user_id);
  }
}

export async function loadAuthSession(): Promise<AuthProfile | null> {
  const token = await AsyncStorage.getItem('auth_token');
  const raw = await AsyncStorage.getItem('user_profile');
  if (!token || !raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function loadOfflineProfile(): Promise<AuthProfile | null> {
  try {
    const raw = await AsyncStorage.getItem('@last_offline_profile');
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function clearAuthSession() {
  await AsyncStorage.removeItem('auth_token');
  await AsyncStorage.removeItem('user_profile');
}

export interface FarmBranch {
  id: string;
  organization_id: string;
  name: string;
  state?: string;
  location?: string;
  address?: string;
  is_active: boolean;
  workers_count: number;
  active_flocks_count: number;
  created_at: string;
}

export interface BranchCreatePayload {
  name: string;
  state: string;
  location?: string;
  address?: string;
}

export type WorkerResponse = EnrolledWorker;

export interface EnrolledWorker {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  role: string;
  branch_id?: string;
  branch_name?: string;
  is_active: boolean;
  must_change_password: boolean;
  is_suspended?: boolean;
  suspension_reason?: string | null;
  suspension_duration_type?: string | null;
  suspension_duration_value?: number | null;
  suspended_until?: string | null;
  suspended_at?: string | null;
  created_at: string;
}

export interface WorkerSuspendPayload {
  reason: string;
  duration_type: 'days' | 'weeks' | 'months' | 'indefinite';
  duration_value?: number;
}

export interface UpdateProfilePayload {
  full_name?: string;
  phone?: string;
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
  confirm_password: string;
}

export interface WorkerEnrollPayload {
  full_name: string;
  email: string;
  phone?: string;
  branch_id: string;
  password: string;
}

export interface FarmSetupStatus {
  expected_branches: number;
  current_branches_count: number;
  is_setup_complete: boolean;
  pending_branches_count: number;
}

export async function getFarmSetupStatus(token: string): Promise<FarmSetupStatus> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/setup-status`;
  const res = await fetchWithTimeout(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to fetch setup status');
  return data;
}

export async function getFarmBranches(token: string): Promise<FarmBranch[]> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/branches`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      await AsyncStorage.setItem('@cached_branches', JSON.stringify(data));
      return data;
    }
  } catch (err) {
    console.warn('[OFFLINE] getFarmBranches offline, loading cache:', err);
  }

  const cached = await AsyncStorage.getItem('@cached_branches');
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {}
  }
  return [];
}

export async function createFarmBranch(payload: BranchCreatePayload, token: string): Promise<FarmBranch> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/branches`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to create branch');
  return data;
}

export async function getEnrolledWorkers(token: string): Promise<EnrolledWorker[]> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/workers`;
  const res = await fetchWithTimeout(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to fetch workers');
  return data;
}

export async function enrollWorker(payload: WorkerEnrollPayload, token: string): Promise<EnrolledWorker> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/workers`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to enroll worker');
  return data;
}

export async function suspendWorker(
  workerId: string,
  payload: WorkerSuspendPayload,
  token: string
): Promise<EnrolledWorker> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/workers/${workerId}/suspend`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to suspend worker');
  return data;
}

export async function unsuspendWorker(workerId: string, token: string): Promise<EnrolledWorker> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/workers/${workerId}/unsuspend`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to lift suspension');
  return data;
}

export async function toggleWorkerStatus(workerId: string, token: string) {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/workers/${workerId}/toggle`;
  const res = await fetchWithTimeout(url, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to toggle status');
  return data;
}

export async function updateUserProfile(payload: UpdateProfilePayload, token: string) {
  const url = `${getApiBaseUrl()}/api/v1/auth/profile`;
  const res = await fetchWithTimeout(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to update profile');
  return data;
}

export async function changeUserPassword(payload: ChangePasswordPayload, token: string) {
  const url = `${getApiBaseUrl()}/api/v1/auth/change-password`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to change password');
  return data;
}

// ============================================================================
// BATCHES & CARE SCHEDULE MOBILE API
// ============================================================================

export interface BatchItem {
  id: string;
  name?: string;
  organization_id: string;
  farm_id: string;
  branch_id?: string;
  farm_name?: string;
  house_id?: string;
  batch_name: string;
  species: string;
  species_type: string;
  flock_type: string;
  breed?: string;
  stage?: string;
  source?: string;
  cost_per_unit?: number;
  total_cost?: number;
  initial_age_weeks: number;
  initial_age_days: number;
  current_age_weeks: number;
  current_age_days: number;
  start_date: string;
  initial_count: number;
  current_count: number;
  current_birds?: number;
  status: string;
  notes?: string;
  created_at: string;
}

export interface CreateBatchPayload {
  batch_name: string;
  farm_id: string;
  house_id?: string;
  species: string;
  species_type: string;
  breed?: string;
  stage?: string;
  source?: string;
  initial_count: number;
  cost_per_unit?: number;
  total_cost?: number;
  age_type: string;
  initial_age_weeks?: number;
  initial_age_days?: number;
  start_date?: string;
  target_feed_per_bird_grams?: number;
  mortality_threshold_pct?: number;
  notes?: string;
}

export interface ScheduleItem {
  id: string;
  template_id?: string;
  week_number: number;
  day_number?: number;
  due_date?: string;
  care_type: string;
  title: string;
  description?: string;
  product_name?: string;
  dosage?: string;
  administration_method?: string;
  is_critical: boolean;
  is_custom: boolean;
  status: 'due_this_week' | 'upcoming' | 'past_due' | 'completed';
  administered_date?: string;
  administered_by_name?: string;
  care_log_id?: string;
}

export interface BatchScheduleGrouped {
  flock_id: string;
  batch_name: string;
  species: string;
  species_type?: string;
  current_age_weeks: number;
  current_age_days: number;
  due_this_week: ScheduleItem[];
  upcoming: ScheduleItem[];
  past_schedule: ScheduleItem[];
  completed: ScheduleItem[];
  total_tasks: number;
  completed_tasks: number;
}

export interface CareLogItem {
  id: string;
  flock_id: string;
  template_id?: string;
  care_type: string;
  title: string;
  administered_date: string;
  product_name?: string;
  dosage?: string;
  cost?: number;
  notes?: string;
  administered_by_id?: string;
  administered_by_name?: string;
  course_id?: string;
  course_start_date?: string;
  course_end_date?: string;
  course_day_number?: number;
  course_total_days?: number;
  created_at: string;
  is_offline?: boolean;
}

export interface CreateCareLogPayload {
  template_id?: string;
  care_type: string;
  title: string;
  administered_date?: string;
  start_date?: string;
  end_date?: string;
  duration_days?: number;
  product_name?: string;
  dosage?: string;
  route?: string;
  cost?: number;
  notes?: string;
}

export interface CustomScheduleItemPayload {
  week_number: number;
  day_number?: number;
  care_type: string;
  title: string;
  description?: string;
  product_name?: string;
  dosage?: string;
  administration_method?: string;
  is_critical?: boolean;
}

export interface BatchMetrics {
  flock_id: string;
  batch_name: string;
  initial_count: number;
  current_count: number;
  current_birds?: number;
  total_mortality: number;
  mortality_pct: number;
  cost_per_unit?: number;
  acquisition_cost?: number;
  care_cost: number;
  total_investment: number;
  current_age_weeks: number;
  current_age_days: number;
  status: string;
}

export async function getBatches(
  token: string,
  params?: { farm_id?: string; species?: string; status?: string }
): Promise<BatchItem[]> {
  const query = new URLSearchParams();
  if (params?.farm_id) query.append('farm_id', params.farm_id);
  if (params?.species) query.append('species', params.species);
  if (params?.status) query.append('status', params.status);

  const qs = query.toString() ? `?${query.toString()}` : '';
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/batches${qs}`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      await AsyncStorage.setItem('@cached_batches', JSON.stringify(data));
      return data;
    }
  } catch (err) {
    console.warn('[OFFLINE] getBatches offline, loading cache:', err);
  }

  const cached = await AsyncStorage.getItem('@cached_batches');
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {}
  }
  return [];
}

export async function getBatchDetail(token: string, flockId: string): Promise<BatchItem> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/batches/${flockId}`;
  const res = await fetchWithTimeout(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to fetch batch details');
  return data;
}

export async function createBatch(payload: CreateBatchPayload, token: string): Promise<BatchItem> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/batches`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to create batch');
  return data;
}

export async function getBatchSchedule(flockId: string, token: string): Promise<BatchScheduleGrouped> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/batches/${flockId}/schedule`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Failed to load schedule');
    await AsyncStorage.setItem(`@cached_batch_schedule_${flockId}`, JSON.stringify(data));
    return data;
  } catch (err: any) {
    console.warn(`[CARE] Offline fallback for batch schedule ${flockId}:`, err?.message || err);
    const cached = await AsyncStorage.getItem(`@cached_batch_schedule_${flockId}`);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch {}
    }
    return {
      flock_id: flockId,
      batch_name: 'Batch',
      species: 'chicken',
      current_age_weeks: 1,
      current_age_days: 7,
      due_this_week: [],
      upcoming: [],
      past_schedule: [],
      completed: [],
      total_tasks: 0,
      completed_tasks: 0,
    };
  }
}

export async function addCustomScheduleItems(
  flockId: string,
  payload: CustomScheduleItemPayload | CustomScheduleItemPayload[],
  token: string
): Promise<ScheduleItem[]> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/batches/${flockId}/schedule/custom`;
  try {
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Failed to add custom routine method');
    return data;
  } catch (err: any) {
    console.warn('[CARE] Network error adding custom routine method, saving locally:', err?.message || err);
    const items = Array.isArray(payload) ? payload : [payload];
    const createdItems: ScheduleItem[] = items.map((it, idx) => ({
      id: `offline_sched_${Date.now()}_${idx}`,
      flock_id: flockId,
      week_number: it.week_number,
      day_number: it.day_number || 1,
      care_type: it.care_type,
      title: it.title,
      description: it.description,
      product_name: it.product_name,
      dosage: it.dosage,
      administration_method: it.administration_method,
      is_critical: it.is_critical || false,
      is_custom: true,
      status: 'upcoming' as const,
    }));

    try {
      const cached = await AsyncStorage.getItem(`@cached_batch_schedule_${flockId}`);
      if (cached) {
        const sched: BatchScheduleGrouped = JSON.parse(cached);
        sched.upcoming.push(...createdItems);
        sched.total_tasks += createdItems.length;
        await AsyncStorage.setItem(`@cached_batch_schedule_${flockId}`, JSON.stringify(sched));
      }
    } catch {}

    return createdItems;
  }
}

export async function logBatchCare(
  flockId: string,
  payload: CreateCareLogPayload,
  token: string
): Promise<CareLogItem> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/batches/${flockId}/care-logs`;
  try {
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Failed to record care log');

    try {
      const cachedRaw = await AsyncStorage.getItem(`@cached_batch_care_logs_${flockId}`);
      const list = cachedRaw ? JSON.parse(cachedRaw) : [];
      await AsyncStorage.setItem(`@cached_batch_care_logs_${flockId}`, JSON.stringify([data, ...list]));
    } catch {}

    return data;
  } catch (err: any) {
    console.warn(`[CARE] Offline fallback for logBatchCare (${flockId}):`, err?.message || err);
    const offlineItem: CareLogItem = {
      id: `offline_care_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      flock_id: flockId,
      template_id: payload.template_id,
      care_type: payload.care_type,
      title: payload.title,
      administered_date: payload.administered_date || payload.start_date || new Date().toISOString().slice(0, 10),
      product_name: payload.product_name,
      dosage: payload.dosage,
      cost: payload.cost || 0,
      notes: payload.notes,
      created_at: new Date().toISOString(),
      is_offline: true,
    };

    try {
      const qRaw = await AsyncStorage.getItem('@offline_pending_care_logs');
      const q: Array<{ flockId: string; payload: CreateCareLogPayload; item: CareLogItem }> = qRaw ? JSON.parse(qRaw) : [];
      q.push({ flockId, payload, item: offlineItem });
      await AsyncStorage.setItem('@offline_pending_care_logs', JSON.stringify(q));

      const cachedRaw = await AsyncStorage.getItem(`@cached_batch_care_logs_${flockId}`);
      const list = cachedRaw ? JSON.parse(cachedRaw) : [];
      await AsyncStorage.setItem(`@cached_batch_care_logs_${flockId}`, JSON.stringify([offlineItem, ...list]));
    } catch (saveErr) {
      console.warn('[CARE] Could not write offline care log to storage:', saveErr);
    }

    return offlineItem;
  }
}

export async function getBatchCareLogs(flockId: string, token: string): Promise<CareLogItem[]> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/batches/${flockId}/care-logs`;
  let serverLogs: CareLogItem[] = [];
  try {
    const res = await fetchWithTimeout(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok && Array.isArray(data)) {
      serverLogs = data;
      await AsyncStorage.setItem(`@cached_batch_care_logs_${flockId}`, JSON.stringify(data));
    }
  } catch (err: any) {
    console.warn(`[CARE] Offline fallback for care logs ${flockId}:`, err?.message || err);
    const cached = await AsyncStorage.getItem(`@cached_batch_care_logs_${flockId}`);
    if (cached) {
      try {
        serverLogs = JSON.parse(cached);
      } catch {}
    }
  }

  try {
    const pendingRaw = await AsyncStorage.getItem('@offline_pending_care_logs');
    if (pendingRaw) {
      const pending: Array<{ flockId: string; item: CareLogItem }> = JSON.parse(pendingRaw);
      const flockPending = pending.filter((p) => p.flockId === flockId).map((p) => p.item);
      return [...flockPending, ...serverLogs.filter((s) => !flockPending.some((p) => p.id === s.id))];
    }
  } catch {}

  return serverLogs;
}

export async function syncOfflineCareLogs(token: string): Promise<number> {
  try {
    const qRaw = await AsyncStorage.getItem('@offline_pending_care_logs');
    if (!qRaw) return 0;
    const q: Array<{ flockId: string; payload: CreateCareLogPayload; item: CareLogItem }> = JSON.parse(qRaw);
    if (!Array.isArray(q) || q.length === 0) return 0;

    console.log(`[CARE SYNC] Found ${q.length} pending offline care logs to flush...`);
    const remaining: typeof q = [];
    let syncedCount = 0;

    for (const entry of q) {
      try {
        const url = `${getApiBaseUrl()}/api/v1/farmadmin/batches/${entry.flockId}/care-logs`;
        const res = await fetchWithTimeout(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(entry.payload),
        });
        if (res.ok) {
          syncedCount++;
        } else {
          remaining.push(entry);
        }
      } catch {
        remaining.push(entry);
      }
    }

    if (syncedCount > 0) {
      console.log(`[CARE SYNC] Successfully synced ${syncedCount} offline care logs.`);
      await AsyncStorage.setItem('@offline_pending_care_logs', JSON.stringify(remaining));
    }

    return syncedCount;
  } catch (err) {
    console.warn('[CARE SYNC] Error during offline care logs flush:', err);
    return 0;
  }
}

export interface MortalityRecordPayload {
  count: number;
  suspected_cause?: string;
  custom_cause?: string;
  known_reason?: string;
  observation_notes?: string;
  post_mortem_notes?: string;
  photo_url?: string;
  photo_urls?: string[];
  photo_hashes?: string[];
  notes?: string;
  log_date?: string;
}

export interface MortalityItem {
  id: string;
  flock_id: string;
  batch_name?: string;
  count: number;
  suspected_cause?: string;
  custom_cause?: string;
  known_reason?: string;
  display_cause: string;
  observation_notes?: string;
  post_mortem_notes?: string;
  photo_url?: string;
  photo_urls?: string[];
  photo_hashes?: string[];
  notes?: string;
  log_date: string;
  created_at?: string;
  author_name?: string;
}

export interface MortalityAnalyticsData {
  health_score: number;
  health_status: string;
  outbreak_detected: boolean;
  outbreak_message?: string;
  period_days: number;
  period_mortality: number;
  mortality_rate: number;
  total_current_livestock: number;
  total_categories: number;
  leading_cause: string;
  leading_cause_count: number;
  leading_cause_pct: number;
  riskiest_age_window: string;
  recent_records: MortalityItem[];
}

export async function uploadMortalityPhotoMobile(
  uri: string,
  token: string
): Promise<{ hash: string; url: string; filename: string }> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/mortality/upload-photo`;
  const formData = new FormData();
  const filename = uri.split('/').pop() || 'mortality_evidence.jpg';
  
  formData.append('file', {
    uri: Platform.OS === 'ios' ? uri.replace('file://', '') : uri,
    name: filename,
    type: 'image/jpeg',
  } as any);

  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      // Note: do not set Content-Type header so fetch adds boundary automatically
    },
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to upload photo evidence');
  return data;
}

export function resolveImageUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('file://')) {
    return url;
  }
  const base = getApiBaseUrl();
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

export async function getMortalityUploadSetting(
  token: string
): Promise<{ allow_mortality_file_upload: boolean }> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/settings/mortality-upload`;
  const res = await fetchWithTimeout(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to fetch mortality upload setting');
  return data;
}

export async function updateMortalityUploadSetting(
  allow: boolean,
  token: string
): Promise<{ status: string; allow_mortality_file_upload: boolean }> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/settings/mortality-upload`;
  const res = await fetchWithTimeout(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ allow_mortality_file_upload: allow }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to update mortality upload setting');
  return data;
}

export async function recordBatchMortality(
  flockId: string,
  payload: MortalityRecordPayload,
  token: string
) {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/batches/${flockId}/mortality`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to record mortality');
  return data;
}

export async function getBatchMortality(flockId: string, token: string): Promise<MortalityItem[]> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/batches/${flockId}/mortality`;
  const res = await fetchWithTimeout(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to fetch mortality records');
  return data;
}

export async function getMortalityAnalytics(
  params: { days?: number; branchId?: string },
  token: string
): Promise<MortalityAnalyticsData> {
  const searchParams = new URLSearchParams();
  if (params.days) searchParams.append('days', params.days.toString());
  if (params.branchId) searchParams.append('branch_id', params.branchId);

  const url = `${getApiBaseUrl()}/api/v1/farmadmin/mortality/analytics?${searchParams.toString()}`;
  const res = await fetchWithTimeout(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to fetch mortality analytics');

  const kpis = data.kpis || {};
  return {
    health_score: data.health_score ?? kpis.health_score ?? 100,
    health_status: data.health_status ?? kpis.health_status ?? 'Optimal',
    outbreak_detected: Boolean(data.outbreak_detected ?? (kpis.outbreak_alerts && kpis.outbreak_alerts.length > 0)),
    outbreak_message: data.outbreak_message ?? kpis.outbreak_alerts?.[0]?.message ?? '',
    period_days: data.period_days ?? params.days ?? 60,
    period_mortality: data.period_mortality ?? kpis.total_deaths ?? 0,
    mortality_rate: data.mortality_rate ?? kpis.mortality_rate_pct ?? 0,
    total_current_livestock: data.total_current_livestock ?? kpis.total_stocked ?? 0,
    total_categories: data.total_categories ?? (data.by_species ? data.by_species.length : 1),
    leading_cause: data.leading_cause ?? kpis.leading_cause?.cause ?? 'None',
    leading_cause_count: data.leading_cause_count ?? kpis.leading_cause?.count ?? 0,
    leading_cause_pct: data.leading_cause_pct ?? kpis.leading_cause?.pct ?? 0,
    riskiest_age_window: data.riskiest_age_window ?? kpis.riskiest_age_window?.age_window ?? 'Brooding (0-2 wks)',
    recent_records: data.recent_records || [],
  };
}

export async function getMortalityRecords(
  params: { days?: number; branchId?: string },
  token: string
): Promise<MortalityItem[]> {
  const searchParams = new URLSearchParams();
  if (params.days) searchParams.append('days', params.days.toString());
  if (params.branchId) searchParams.append('branch_id', params.branchId);

  const url = `${getApiBaseUrl()}/api/v1/farmadmin/mortality/records?${searchParams.toString()}`;
  const res = await fetchWithTimeout(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to fetch mortality records');
  return data;
}

export async function getBatchMetrics(flockId: string, token: string): Promise<BatchMetrics> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/batches/${flockId}/metrics`;
  const res = await fetchWithTimeout(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to fetch batch metrics');
  return data;
}

// -------------------------------------------------------------
// EXPENSES & FEED TRACKING API (WITH OFFLINE-FIRST FALLBACK)
// -------------------------------------------------------------

export interface ExpenseItem {
  id: string;
  branch_id: string;
  branch_name?: string;
  flock_id?: string | null;
  flock_name?: string | null;
  category: string;
  amount: number;
  expense_date: string;
  price_per_unit?: number | null;
  quantity_units?: number | null;
  unit?: string;
  feed_brand?: string | null;
  notes?: string | null;
  description?: string | null;
  author_name?: string;
  created_by_name?: string;
  created_at?: string;
  is_offline?: boolean;
}

export interface ExpensesSummaryData {
  total_expenses: number;
  average_expense: number;
  top_category: { category: string; amount: number };
  total_count: number;
  expenses: ExpenseItem[];
}

export async function getExpenses(
  params: { branchId?: string; flockId?: string; category?: string; startDate?: string; endDate?: string },
  token: string
): Promise<ExpensesSummaryData> {
  const searchParams = new URLSearchParams();
  if (params.branchId) searchParams.append('branch_id', params.branchId);
  if (params.flockId) searchParams.append('flock_id', params.flockId);
  if (params.category && params.category !== 'All Categories') searchParams.append('category', params.category);
  if (params.startDate) searchParams.append('start_date', params.startDate);
  if (params.endDate) searchParams.append('end_date', params.endDate);

  const url = `${getApiBaseUrl()}/api/v1/farmadmin/expenses?${searchParams.toString()}`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const raw = await res.json();
      const kpis = raw.kpis || {};
      const data: ExpensesSummaryData = {
        total_expenses: raw.total_expenses ?? kpis.total_expenses ?? 0,
        average_expense: raw.average_expense ?? kpis.avg_expense ?? 0,
        top_category:
          typeof raw.top_category === 'object' && raw.top_category
            ? raw.top_category
            : { category: raw.top_category || kpis.top_category || 'None', amount: kpis.top_category_amount || 0 },
        total_count: raw.total_count ?? kpis.total_count ?? (raw.expenses ? raw.expenses.length : 0),
        expenses: (raw.expenses || []).map((e: any) => ({
          ...e,
          branch_id: e.farm_id || e.branch_id,
          branch_name: e.farm_name || e.branch_name,
          flock_name: e.batch_name || e.flock_name,
          notes: e.description || e.notes,
        })),
      };
      await AsyncStorage.setItem('@cached_expenses', JSON.stringify(data));
      return data;
    }
  } catch (err) {
    console.warn('[OFFLINE] getExpenses failed or offline, loading cached expenses:', err);
  }

  // Offline fallback
  const cached = await AsyncStorage.getItem('@cached_expenses');
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {}
  }
  return {
    total_expenses: 0,
    average_expense: 0,
    top_category: { category: 'None', amount: 0 },
    total_count: 0,
    expenses: [],
  };
}

export async function createExpense(
  payload: {
    branch_id: string;
    flock_id?: string | null;
    category: string;
    amount?: number;
    expense_date: string;
    price_per_unit?: number;
    quantity_units?: number;
    unit?: string;
    feed_brand?: string;
    notes?: string;
  },
  token: string
): Promise<ExpenseItem> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/expenses`;
  const bodyPayload = {
    ...payload,
    farm_id: payload.branch_id,
    branch_id: payload.branch_id,
    description: payload.notes || `${payload.category} expense`,
    notes: payload.notes,
    feed_name: payload.feed_brand,
  };
  try {
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(bodyPayload),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('[OFFLINE] createExpense failed, queueing offline:', err);
  }

  // Queue offline expense
  const fakeId = `off_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const offlineItem: ExpenseItem = {
    id: fakeId,
    branch_id: payload.branch_id,
    flock_id: payload.flock_id || null,
    category: payload.category,
    amount: payload.amount || (payload.quantity_units && payload.price_per_unit ? payload.quantity_units * payload.price_per_unit : 0),
    expense_date: payload.expense_date,
    price_per_unit: payload.price_per_unit,
    quantity_units: payload.quantity_units,
    unit: payload.unit || 'bags',
    feed_brand: payload.feed_brand,
    notes: payload.notes,
    created_at: new Date().toISOString(),
    is_offline: true,
  };

  try {
    const queueRaw = await AsyncStorage.getItem('@offline_expenses_queue');
    const queue = queueRaw ? JSON.parse(queueRaw) : [];
    queue.push(bodyPayload);
    await AsyncStorage.setItem('@offline_expenses_queue', JSON.stringify(queue));

    // Also update cached expenses list so UI reflects immediately
    const cachedRaw = await AsyncStorage.getItem('@cached_expenses');
    if (cachedRaw) {
      const cached: ExpensesSummaryData = JSON.parse(cachedRaw);
      cached.expenses.unshift(offlineItem);
      cached.total_count += 1;
      cached.total_expenses += offlineItem.amount;
      await AsyncStorage.setItem('@cached_expenses', JSON.stringify(cached));
    }
  } catch {}

  return offlineItem;
}

export async function deleteExpense(expenseId: string, token: string): Promise<void> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/expenses/${expenseId}`;
  const res = await fetchWithTimeout(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || 'Failed to delete expense');
  }
}

export interface FeedPurchasePayload {
  branch_id: string;
  flock_id: string;
  feed_brand: string;
  unit_price: number;
  quantity: number;
  unit?: string;
  purchase_date: string;
  notes?: string;
}

export interface FeedingHistoryItem {
  id: string;
  log_date: string;
  display_date: string;
  flock_id: string;
  batch_name: string;
  farm_name: string;
  species: string;
  current_birds: number;
  age_weeks: number;
  feed_name: string;
  feed_kg: number;
  bags_used: number;
  price_per_bag: number;
  feed_cost: number;
  actual_g_per_bird: number;
  target_g_per_bird: number;
  variance_pct: number;
  status: 'optimal' | 'underfed' | 'severe_underfed' | 'overfed';
  status_label: string;
  status_color: string;
  clinical_advice: string;
  crates_count: number;
  eggs_count: number;
  lay_rate_pct: number | null;
  fcr: number | null;
  source: 'manual_log' | 'configured_rate' | 'flock_target';
  notes?: string;
}

export interface FeedingSummary {
  total_days: number;
  total_kg_fed: number;
  total_bags_fed: number;
  total_feed_cost: number;
  avg_daily_kg: number;
  avg_g_per_bird: number;
  avg_target_g: number;
  compliance_rate_pct: number;
  optimal_days: number;
  underfed_days: number;
  overfed_days: number;
}

export interface FeedTrackingData {
  total_bags_purchased: number;
  total_feed_spent: number;
  active_batches_count: number;
  feeding_history?: FeedingHistoryItem[];
  feeding_summary?: FeedingSummary;
  runout_alerts: Array<{
    flock_id: string;
    flock_name: string;
    branch_name: string;
    daily_consumption_kg: number;
    estimated_stock_kg: number;
    estimated_days_remaining: number;
    status: 'critical' | 'warning' | 'ok';
    message: string;
  }>;
  batches_status: Array<{
    flock_id: string;
    flock_name: string;
    branch_name: string;
    species: string;
    current_birds: number;
    daily_feed_kg: number;
    price_per_bag: number;
    rate_effective_since: string | null;
    total_feed_spent: number;
    last_purchase_date: string | null;
    last_purchase_bags: number | null;
    estimated_days_remaining: number;
  }>;
  recent_feed_expenses: ExpenseItem[];
}

export async function getFeedTracking(
  params: { branchId?: string },
  token: string
): Promise<FeedTrackingData> {
  const searchParams = new URLSearchParams();
  if (params.branchId) {
    searchParams.append('farm_id', params.branchId);
    searchParams.append('branch_id', params.branchId);
  }

  const url = `${getApiBaseUrl()}/api/v1/farmadmin/feed/tracking?${searchParams.toString()}`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const raw = await res.json();
      const kpis = raw.kpis || {};
      const purchases = raw.recent_feed_expenses || raw.purchases || [];
      const alerts = raw.runout_alerts || raw.low_stock_alerts || [];
      const batches = raw.batches_status || raw.batch_breakdowns || [];

      const data: FeedTrackingData = {
        total_bags_purchased: Number(raw.total_bags_purchased ?? kpis.total_bags_purchased ?? 0) || 0,
        total_feed_spent: Number(raw.total_feed_spent ?? kpis.total_purchase_cost ?? 0) || 0,
        active_batches_count: Number(raw.active_batches_count ?? batches.length ?? 0) || 0,
        runout_alerts: alerts.map((a: any) => ({
          flock_id: a.flock_id,
          flock_name: a.flock_name || a.batch_name || 'Batch',
          branch_name: a.branch_name || 'Main Branch',
          daily_consumption_kg: Number(a.daily_consumption_kg ?? a.daily_rate_kg ?? 0) || 0,
          estimated_stock_kg: Number(a.estimated_stock_kg ?? a.remaining_kg ?? 0) || 0,
          estimated_days_remaining: Number(a.estimated_days_remaining ?? a.days_remaining ?? 0) || 0,
          status: a.status || a.severity || 'ok',
          message: a.message || '',
        })),
        batches_status: batches.map((b: any) => ({
          flock_id: b.flock_id,
          flock_name: b.flock_name || b.batch_name || 'Batch',
          branch_name: b.branch_name || 'Main Branch',
          species: b.species || 'Layers',
          current_birds: Number(b.current_birds ?? b.current_count ?? 0) || 0,
          daily_feed_kg: Number(b.daily_feed_kg ?? b.daily_rate_kg ?? 0) || 0,
          price_per_bag: Number(b.price_per_bag || 0) || 0,
          rate_effective_since: b.rate_effective_since || null,
          total_feed_spent: Number(b.total_feed_spent || 0) || 0,
          last_purchase_date: b.last_purchase_date || null,
          last_purchase_bags: b.last_purchase_bags ? Number(b.last_purchase_bags) : null,
          estimated_days_remaining: Number(b.estimated_days_remaining ?? b.days_remaining ?? 0) || 0,
        })),
        feeding_history: raw.feeding_history || [],
        feeding_summary: raw.feeding_summary,
        recent_feed_expenses: purchases.map((p: any) => ({
          id: p.id,
          branch_id: p.farm_id || p.branch_id || '',
          branch_name: p.farm_name || p.branch_name || 'Main',
          flock_id: p.flock_id,
          flock_name: p.flock_name || p.batch_name || 'Batch',
          category: 'Feed Purchase',
          amount: Number(p.amount ?? p.total_amount ?? p.total_cost ?? 0) || 0,
          expense_date: p.expense_date || p.purchase_date || p.date,
          price_per_unit: Number(p.price_per_unit ?? p.unit_price ?? 0) || 0,
          quantity_units: Number(p.quantity_units ?? p.quantity ?? 0) || 0,
          unit: p.unit || 'bags',
          feed_brand: p.feed_brand || p.feed_name || 'Feed',
          notes: p.notes || p.description || '',
          created_by_name: p.created_by_name || p.author_name || p.created_by || 'Admin',
          created_at: p.created_at || p.date,
        })),
      };
      await AsyncStorage.setItem('@cached_feed_tracking', JSON.stringify(data));
      return data;
    }
  } catch (err) {
    console.warn('[OFFLINE] getFeedTracking offline or failed:', err);
  }

  const cached = await AsyncStorage.getItem('@cached_feed_tracking');
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {}
  }

  return {
    total_bags_purchased: 0,
    total_feed_spent: 0,
    active_batches_count: 0,
    runout_alerts: [],
    batches_status: [],
    recent_feed_expenses: [],
  };
}

export async function recordFeedPurchase(
  payload: FeedPurchasePayload,
  token: string
): Promise<ExpenseItem> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/feed/purchases`;
  const bodyPayload = {
    ...payload,
    farm_id: payload.branch_id,
    branch_id: payload.branch_id,
    feed_name: payload.feed_brand,
    feed_brand: payload.feed_brand,
  };
  try {
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(bodyPayload),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('[OFFLINE] recordFeedPurchase failed, queuing offline:', err);
  }

  // Offline fallback
  return await createExpense(
    {
      branch_id: payload.branch_id,
      flock_id: payload.flock_id,
      category: 'Feed Purchase',
      price_per_unit: payload.unit_price,
      quantity_units: payload.quantity,
      unit: payload.unit || 'bags',
      feed_brand: payload.feed_brand,
      expense_date: payload.purchase_date,
      notes: payload.notes,
    },
    token
  );
}

export interface BatchFeedProfitData {
  all_time_profit: number;
  days_tracked: number;
  start_date: string;
  end_date: string;
  total_egg_revenue: number;
  total_feed_cost: number;
  total_other_expenses: number;
  profit_today: number;
  avg_profit_day: number;
  avg_profit_week: number;
  avg_profit_month: number;
  available_stock_bags?: number;
  available_stock_kg?: number;
  days_remaining?: number;
  bag_size_kg?: number;
  total_feed_purchased_kg?: number;
  total_feed_consumed_kg?: number;
  target_feed_per_bird_grams?: number | null;
  feeding_history?: FeedingHistoryItem[];
  feeding_summary?: FeedingSummary;
  current_bird_weight_grams?: number | null;
  expected_bird_weight_grams?: number | null;
  active_rate: {
    id: string;
    rate_date: string;
    feed_per_day_kg: number;
    bag_size_kg: number;
    price_per_bag: number;
    bird_weight_grams?: number | null;
    notes?: string | null;
  } | null;
  rates_history: Array<{
    id: string;
    rate_date: string;
    feed_per_day_kg: number;
    bag_size_kg: number;
    price_per_bag: number;
    bird_weight_grams?: number | null;
    notes?: string | null;
    birds_at_record?: number | null;
  }>;
  daily_profit_30d: Array<{
    date: string;
    egg_revenue: number;
    feed_cost: number;
    other_expenses: number;
    net_profit: number;
  }>;
  feeding_intelligence: {
    actual_g_per_bird_day: number;
    expected_g_per_bird_day: number;
    fcr: number;
    status: string;
    bullets: string[];
    current_weight_g?: number | null;
    expected_weight_g?: number | null;
  };
  weekly_profit: Array<{
    week_start: string;
    eggs: number;
    egg_revenue: number;
    feed_kg: number;
    feed_cost: number;
    other_exp: number;
    fcr: number;
    net: number;
  }>;
  stock_runout: {
    estimated_stock_kg: number;
    daily_consumption_kg: number;
    estimated_days_remaining: number;
    status: string;
    alert: boolean;
    message: string;
    missed_days_prompt?: boolean;
  };
}

export async function getBatchFeedProfit(flockId: string, token: string): Promise<BatchFeedProfitData> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/batches/${flockId}/feed-profit`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const raw = await res.json();
      const intel = raw.intelligence || {};
      const rates = raw.rates_history || [];
      const currentRate = raw.current_rate || (rates.length > 0 ? rates[0] : null);

      const data: BatchFeedProfitData = {
        all_time_profit: raw.totals?.all_time_net_profit ?? 0,
        days_tracked: raw.totals?.days_tracked ?? 0,
        start_date: raw.daily_records?.[0]?.date ?? new Date().toISOString().split('T')[0],
        end_date: new Date().toISOString().split('T')[0],
        total_egg_revenue: raw.totals?.total_egg_revenue ?? 0,
        total_feed_cost: raw.totals?.total_feed_cost ?? 0,
        total_other_expenses: raw.totals?.total_other_expenses ?? 0,
        profit_today: raw.totals?.profit_today ?? 0,
        avg_profit_day: raw.totals?.avg_profit_per_day ?? 0,
        avg_profit_week: raw.totals?.avg_profit_per_week ?? 0,
        avg_profit_month: raw.totals?.avg_profit_per_month ?? 0,
        available_stock_bags: Number(raw.available_stock_bags ?? 0),
        available_stock_kg: Number(raw.available_stock_kg ?? 0),
        days_remaining: Number(raw.days_remaining ?? 0),
        bag_size_kg: Number(raw.bag_size_kg ?? currentRate?.bag_size_kg ?? 25),
        total_feed_purchased_kg: Number(raw.total_feed_purchased_kg ?? 0),
        total_feed_consumed_kg: Number(raw.total_feed_consumed_kg ?? 0),
        target_feed_per_bird_grams: raw.target_feed_per_bird_grams ?? null,
        feeding_history: raw.feeding_history || [],
        feeding_summary: raw.feeding_summary,
        current_bird_weight_grams: raw.current_bird_weight_grams ?? null,
        expected_bird_weight_grams: raw.expected_bird_weight_grams ?? null,
        active_rate: currentRate,
        rates_history: rates,
        daily_profit_30d: raw.daily_records || [],
        feeding_intelligence: {
          actual_g_per_bird_day: intel.actual_g ?? 0,
          expected_g_per_bird_day: intel.expected_g ?? 115,
          fcr: intel.fcr ?? 0,
          status: intel.status || 'optimal',
          bullets: intel.advice || ['Configure daily feed intake rate to begin live intelligence.'],
          current_weight_g: intel.current_weight_g ?? raw.current_bird_weight_grams ?? null,
          expected_weight_g: intel.expected_weight_g ?? raw.expected_bird_weight_grams ?? null,
        },
        weekly_profit: raw.weekly_records || [],
        stock_runout: {
          estimated_stock_kg: Number(raw.available_stock_kg ?? 0),
          daily_consumption_kg: Number(currentRate?.feed_per_day_kg ?? 0),
          estimated_days_remaining: Number(raw.days_remaining ?? 0),
          status: raw.days_remaining <= 1 ? 'critical' : raw.days_remaining <= 3 ? 'warning' : 'ok',
          alert: raw.days_remaining <= 3,
          message: raw.days_remaining <= 3 ? `Only ${raw.available_stock_bags ?? 0} bags left (~${raw.days_remaining ?? 0} days remaining).` : '',
        },
      };

      await AsyncStorage.setItem(`@cached_feed_profit_${flockId}`, JSON.stringify(data));
      return data;
    }
  } catch (err) {
    console.warn('[OFFLINE] getBatchFeedProfit offline:', err);
  }

  const cached = await AsyncStorage.getItem(`@cached_feed_profit_${flockId}`);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {}
  }

  return {
    all_time_profit: 0,
    days_tracked: 0,
    start_date: new Date().toISOString().split('T')[0],
    end_date: new Date().toISOString().split('T')[0],
    total_egg_revenue: 0,
    total_feed_cost: 0,
    total_other_expenses: 0,
    profit_today: 0,
    avg_profit_day: 0,
    avg_profit_week: 0,
    avg_profit_month: 0,
    available_stock_bags: 0,
    available_stock_kg: 0,
    days_remaining: 0,
    bag_size_kg: 25,
    active_rate: null,
    rates_history: [],
    daily_profit_30d: [],
    feeding_intelligence: {
      actual_g_per_bird_day: 0,
      expected_g_per_bird_day: 115,
      fcr: 0,
      status: 'No data',
      bullets: ['Configure daily feed intake rate to begin live intelligence.'],
    },
    weekly_profit: [],
    stock_runout: {
      estimated_stock_kg: 0,
      daily_consumption_kg: 0,
      estimated_days_remaining: 0,
      status: 'ok',
      alert: false,
      message: '',
    },
  };
}

export async function saveBatchFeedRate(
  flockId: string,
  payload: {
    rate_date: string;
    feed_per_day_kg: number;
    price_per_bag: number;
    bag_size_kg?: number;
    bird_weight_grams?: number;
    target_feed_per_bird_grams?: number;
    notes?: string;
  },
  token: string
): Promise<any> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/batches/${flockId}/feed-rate`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to save daily feed rate');
  return data;
}

export async function deleteBatchFeedRate(flockId: string, rateId: string, token: string): Promise<void> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/batches/${flockId}/feed-rate/${rateId}`;
  const res = await fetchWithTimeout(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || 'Failed to delete feed rate');
  }
}

export async function getFeedHistory(
  params: { branchId?: string; flockId?: string; days?: number },
  token: string
): Promise<{ history: FeedingHistoryItem[]; summary: FeedingSummary }> {
  const searchParams = new URLSearchParams();
  if (params.branchId) searchParams.append('branch_id', params.branchId);
  if (params.flockId) searchParams.append('flock_id', params.flockId);
  if (params.days) searchParams.append('days', params.days.toString());

  const url = `${getApiBaseUrl()}/api/v1/farmadmin/feed/history?${searchParams.toString()}`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      await AsyncStorage.setItem(
        `@cached_feed_history_${params.flockId || 'all'}`,
        JSON.stringify(data)
      );
      return data;
    }
  } catch (err) {
    console.warn('[OFFLINE] getFeedHistory offline:', err);
  }

  const cached = await AsyncStorage.getItem(`@cached_feed_history_${params.flockId || 'all'}`);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {}
  }

  return {
    history: [],
    summary: {
      total_days: 0,
      total_kg_fed: 0,
      total_bags_fed: 0,
      total_feed_cost: 0,
      avg_daily_kg: 0,
      avg_g_per_bird: 0,
      avg_target_g: 0,
      compliance_rate_pct: 100,
      optimal_days: 0,
      underfed_days: 0,
      overfed_days: 0,
    },
  };
}

export async function recordFeedLog(
  payload: {
    flock_id: string;
    log_date: string;
    bags_used: number;
    kg_used?: number;
    feed_name?: string;
    notes?: string;
  },
  token: string
): Promise<any> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/feed/history`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to record feed intake log');
  return data;
}

// ==========================================
// EGG PRODUCTION INTERFACES & API (MOBILE)
// ==========================================

export interface EggProductionItem {
  id: string;
  farm_id: string;
  farm_name?: string;
  flock_id: string;
  flock_name?: string;
  log_date: string;
  crates_count: number;
  single_eggs_count: number;
  cracked_eggs: number;
  crack_reason?: string | null;
  good_eggs: number;
  total_eggs: number;
  lay_rate_pct?: number | null;
  price_per_crate?: number | null;
  egg_value?: number | null;
  notes?: string | null;
  author_name?: string;
  created_at: string;
  is_offline?: boolean;
}

export interface GlobalProductionData {
  summary: {
    total_crates_today: number;
    total_pieces_today: number;
    total_cracked_today: number;
    total_eggs_today: number;
    total_eggs_collected: number;
    total_crates_collected: number;
    total_cracked_collected: number;
    total_valuation: number;
    overall_lay_rate_pct: number;
    active_layers_count: number;
    total_records_count: number;
  };
  records: EggProductionItem[];
}

export interface BatchProductionAnalytics {
  flock: {
    id: string;
    batch_name: string;
    branch_id: string;
    branch_name: string;
    species: string;
    species_type: string;
    current_count: number;
    initial_count: number;
    price_per_crate: number;
  };
  stats: {
    birds_count: number;
    total_eggs: number;
    total_crates: number;
    total_pieces: number;
    total_cracked: number;
    total_good: number;
    total_valuation: number;
    avg_daily_eggs: number;
    overall_avg_lay_rate: number;
    current_lay_rate: number;
    last7_avg: number;
    prev7_avg: number;
    change_pct: number;
    decline_alert: boolean;
    low_rate_alert: boolean;
    records_count: number;
  };
  daily_chart: Array<{
    date: string;
    label: string;
    total_eggs: number;
    crates: number;
    pieces: number;
    cracked: number;
    good: number;
    lay_rate: number;
    target: number;
  }>;
  weekly_chart: Array<{
    week_start: string;
    label: string;
    total_eggs: number;
    crates: number;
    avg_per_day: number;
    lay_rate: number;
  }>;
  ledger: EggProductionItem[];
}

export async function getGlobalProduction(
  params: { branch_id?: string; flock_id?: string; start_date?: string; end_date?: string } = {},
  token: string
): Promise<GlobalProductionData> {
  const q = new URLSearchParams();
  if (params.branch_id) q.set('branch_id', params.branch_id);
  if (params.flock_id) q.set('flock_id', params.flock_id);
  if (params.start_date) q.set('start_date', params.start_date);
  if (params.end_date) q.set('end_date', params.end_date);

  const url = `${getApiBaseUrl()}/api/v1/farmadmin/production?${q.toString()}`;
  const res = await fetchWithTimeout(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to fetch egg production');
  await AsyncStorage.setItem('@cached_global_production', JSON.stringify(data));
  return data;
}

export async function recordEggProduction(
  payload: {
    farm_id: string;
    flock_id: string;
    log_date: string;
    crates: number;
    pieces: number;
    cracked_pieces: number;
    crack_reason?: string;
    notes?: string;
  },
  token: string
): Promise<EggProductionItem> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/production`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to record egg production');
  return data;
}

export async function getBatchProductionAnalytics(
  flockId: string,
  token: string
): Promise<BatchProductionAnalytics> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/batches/${flockId}/production`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Failed to fetch batch production analytics');
    await AsyncStorage.setItem(`@cached_batch_production_${flockId}`, JSON.stringify(data));
    return data;
  } catch (err) {
    console.warn(`[Production] Offline fallback for batch ${flockId}:`, err);
    const cached = await AsyncStorage.getItem(`@cached_batch_production_${flockId}`);
    if (cached) return JSON.parse(cached);
    return {
      flock: {
        id: flockId,
        batch_name: 'Batch',
        branch_id: '',
        branch_name: 'Branch',
        species: 'chicken',
        species_type: 'layer',
        current_count: 0,
        initial_count: 0,
        price_per_crate: 0,
      },
      stats: {
        birds_count: 0,
        total_eggs: 0,
        total_crates: 0,
        total_pieces: 0,
        total_cracked: 0,
        total_good: 0,
        total_valuation: 0,
        avg_daily_eggs: 0,
        overall_avg_lay_rate: 0,
        current_lay_rate: 0,
        last7_avg: 0,
        prev7_avg: 0,
        change_pct: 0,
        decline_alert: false,
        low_rate_alert: false,
        records_count: 0,
      },
      daily_chart: [],
      weekly_chart: [],
      ledger: [],
    };
  }
}

export async function updateBatchEggPrice(
  flockId: string,
  pricePerCrate: number,
  token: string
): Promise<any> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/batches/${flockId}/egg-price`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ price_per_crate: pricePerCrate }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to update crate price');
  return data;
}

export interface BulkEggProductionDayItem {
  log_date: string;
  crates: number;
  pieces: number;
  cracked_pieces: number;
  crack_reason?: string;
  notes?: string;
}

export interface BulkEggProductionRequest {
  farm_id?: string;
  branch_id?: string;
  flock_id: string;
  entries: BulkEggProductionDayItem[];
}

export interface BulkEggProductionResponse {
  status: string;
  message: string;
  saved_count: number;
  total_crates: number;
  total_pieces: number;
  total_eggs: number;
  total_good: number;
  total_cracked: number;
  total_valuation: number;
  records: EggProductionItem[];
}

export interface MissingProductionDatesResponse {
  flock_id: string;
  batch_name: string;
  branch_id: string;
  price_per_crate: number | null;
  checked_days: number;
  missing_count: number;
  missing_dates: string[];
}

export async function recordBulkEggProduction(
  payload: BulkEggProductionRequest,
  token: string
): Promise<BulkEggProductionResponse> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/production/bulk`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to record bulk production');
  return data;
}

export async function getMissingEggProductionDates(
  flockId: string,
  token: string,
  days = 7
): Promise<MissingProductionDatesResponse> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/batches/${flockId}/missing-production-dates?days=${days}`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('[OFFLINE] getMissingEggProductionDates offline:', err);
  }

  // Fallback: past 3 days as unrecorded
  const today = new Date();
  const missing: string[] = [];
  for (let i = 1; i <= Math.min(days, 3); i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    missing.push(d.toISOString().split('T')[0]);
  }
  return {
    flock_id: flockId,
    batch_name: 'Batch',
    branch_id: '',
    price_per_crate: null,
    checked_days: days,
    missing_count: missing.length,
    missing_dates: missing,
  };
}




// ---------------------------------------------------------------------------
// PEOPLE & DIRECTORY MANAGEMENT (Workers, Customers, Suppliers, Partners, Supervisors)
// ---------------------------------------------------------------------------

export interface CustomerItem {
  id: string;
  organization_id: string;
  name: string;
  phone?: string;
  email?: string;
  customer_type: string;
  address?: string;
  credit_limit: number;
  outstanding_balance: number;
  created_at?: string;
}

export interface SupplierItem {
  id: string;
  organization_id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  supply_types: string[];
  contact_person?: string;
  notes?: string;
  created_at?: string;
}

export interface PersonUserItem {
  id: string;
  organization_id: string;
  farm_id?: string;
  branch_name?: string;
  email: string;
  phone?: string;
  full_name: string;
  role: string;
  is_active: boolean;
  created_at?: string;
}

export interface PeopleOverviewData {
  counts: {
    workers: number;
    customers: number;
    suppliers: number;
    partners: number;
    supervisors: number;
    total: number;
  };
  workers: WorkerResponse[];
  customers: CustomerItem[];
  suppliers: SupplierItem[];
  partners: PersonUserItem[];
  supervisors: PersonUserItem[];
}

export async function getPeopleOverview(token: string): Promise<PeopleOverviewData> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/people/overview`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      await AsyncStorage.setItem('@cached_people_overview', JSON.stringify(data));
      await AsyncStorage.setItem('@cached_customers', JSON.stringify(data.customers || []));
      await AsyncStorage.setItem('@cached_suppliers', JSON.stringify(data.suppliers || []));
      await AsyncStorage.setItem('@cached_partners', JSON.stringify(data.partners || []));
      await AsyncStorage.setItem('@cached_supervisors', JSON.stringify(data.supervisors || []));
      return data;
    }
  } catch (err) {
    console.warn('[OFFLINE] getPeopleOverview failed or offline:', err);
  }

  // Fallback to cache
  const cached = await AsyncStorage.getItem('@cached_people_overview');
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {}
  }

  return {
    counts: { workers: 0, customers: 0, suppliers: 0, partners: 0, supervisors: 0, total: 0 },
    workers: [],
    customers: [],
    suppliers: [],
    partners: [],
    supervisors: [],
  };
}

// Customers
export async function getCustomers(
  token: string,
  search?: string,
  customerType?: string
): Promise<CustomerItem[]> {
  const params = new URLSearchParams();
  if (search) params.append('search', search);
  if (customerType && customerType !== 'All') params.append('customer_type', customerType);

  const url = `${getApiBaseUrl()}/api/v1/farmadmin/people/customers?${params.toString()}`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const list = await res.json();
      await AsyncStorage.setItem('@cached_customers', JSON.stringify(list));
      return list;
    }
  } catch (err) {
    console.warn('[OFFLINE] getCustomers failed:', err);
  }

  const cached = await AsyncStorage.getItem('@cached_customers');
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {}
  }
  return [];
}

export async function createCustomer(
  payload: {
    name: string;
    phone?: string;
    email?: string;
    customer_type?: string;
    address?: string;
    credit_limit?: number;
  },
  token: string
): Promise<CustomerItem> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/people/customers`;
  try {
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const created = await res.json();
      // append to cache
      const cached = await AsyncStorage.getItem('@cached_customers');
      const list: CustomerItem[] = cached ? JSON.parse(cached) : [];
      list.unshift(created);
      await AsyncStorage.setItem('@cached_customers', JSON.stringify(list));
      return created;
    }
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to create customer');
  } catch (err: any) {
    // Offline optimistic creation
    const offlineItem: CustomerItem = {
      id: `cust_offline_${Date.now()}`,
      organization_id: 'local_org',
      name: payload.name,
      phone: payload.phone,
      email: payload.email,
      customer_type: payload.customer_type || 'regular',
      address: payload.address,
      credit_limit: payload.credit_limit || 0,
      outstanding_balance: 0,
      created_at: new Date().toISOString(),
    };
    const cached = await AsyncStorage.getItem('@cached_customers');
    const list: CustomerItem[] = cached ? JSON.parse(cached) : [];
    list.unshift(offlineItem);
    await AsyncStorage.setItem('@cached_customers', JSON.stringify(list));
    return offlineItem;
  }
}

export async function updateCustomer(
  customerId: string,
  payload: Partial<CustomerItem>,
  token: string
): Promise<CustomerItem> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/people/customers/${customerId}`;
  const res = await fetchWithTimeout(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (res.ok) {
    const updated = await res.json();
    const cached = await AsyncStorage.getItem('@cached_customers');
    if (cached) {
      try {
        const list: CustomerItem[] = JSON.parse(cached);
        const next = list.map((c) => (c.id === customerId ? updated : c));
        await AsyncStorage.setItem('@cached_customers', JSON.stringify(next));
      } catch {}
    }
    return updated;
  }
  const errData = await res.json().catch(() => ({}));
  throw new Error(errData.detail || 'Failed to update customer');
}

// Suppliers
export async function getSuppliers(token: string, search?: string): Promise<SupplierItem[]> {
  const params = new URLSearchParams();
  if (search) params.append('search', search);

  const url = `${getApiBaseUrl()}/api/v1/farmadmin/people/suppliers?${params.toString()}`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const list = await res.json();
      await AsyncStorage.setItem('@cached_suppliers', JSON.stringify(list));
      return list;
    }
  } catch (err) {
    console.warn('[OFFLINE] getSuppliers failed:', err);
  }

  const cached = await AsyncStorage.getItem('@cached_suppliers');
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {}
  }
  return [];
}

export async function createSupplier(
  payload: {
    name: string;
    phone: string;
    email?: string;
    address?: string;
    supply_types: string[] | string;
    contact_person?: string;
    notes?: string;
  },
  token: string
): Promise<SupplierItem> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/people/suppliers`;
  try {
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const created = await res.json();
      const cached = await AsyncStorage.getItem('@cached_suppliers');
      const list: SupplierItem[] = cached ? JSON.parse(cached) : [];
      list.unshift(created);
      await AsyncStorage.setItem('@cached_suppliers', JSON.stringify(list));
      return created;
    }
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to create supplier');
  } catch (err: any) {
    const types = Array.isArray(payload.supply_types) ? payload.supply_types : [payload.supply_types];
    const offlineItem: SupplierItem = {
      id: `supp_offline_${Date.now()}`,
      organization_id: 'local_org',
      name: payload.name,
      phone: payload.phone,
      email: payload.email,
      address: payload.address,
      supply_types: types,
      contact_person: payload.contact_person,
      notes: payload.notes,
      created_at: new Date().toISOString(),
    };
    const cached = await AsyncStorage.getItem('@cached_suppliers');
    const list: SupplierItem[] = cached ? JSON.parse(cached) : [];
    list.unshift(offlineItem);
    await AsyncStorage.setItem('@cached_suppliers', JSON.stringify(list));
    return offlineItem;
  }
}

export async function updateSupplier(
  supplierId: string,
  payload: Partial<SupplierItem>,
  token: string
): Promise<SupplierItem> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/people/suppliers/${supplierId}`;
  const res = await fetchWithTimeout(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (res.ok) {
    const updated = await res.json();
    const cached = await AsyncStorage.getItem('@cached_suppliers');
    if (cached) {
      try {
        const list: SupplierItem[] = JSON.parse(cached);
        const next = list.map((s) => (s.id === supplierId ? updated : s));
        await AsyncStorage.setItem('@cached_suppliers', JSON.stringify(next));
      } catch {}
    }
    return updated;
  }
  const errData = await res.json().catch(() => ({}));
  throw new Error(errData.detail || 'Failed to update supplier');
}

// Partners
export async function getPartners(token: string): Promise<PersonUserItem[]> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/people/partners`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const list = await res.json();
      await AsyncStorage.setItem('@cached_partners', JSON.stringify(list));
      return list;
    }
  } catch (err) {
    console.warn('[OFFLINE] getPartners failed:', err);
  }
  const cached = await AsyncStorage.getItem('@cached_partners');
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {}
  }
  return [];
}

export async function enrollPartner(
  payload: {
    full_name: string;
    email: string;
    phone?: string;
    password: string;
    branch_id?: string;
  },
  token: string
): Promise<PersonUserItem> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/people/partners`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ ...payload, role: 'partner' }),
  });
  if (res.ok) {
    const created = await res.json();
    const cached = await AsyncStorage.getItem('@cached_partners');
    const list: PersonUserItem[] = cached ? JSON.parse(cached) : [];
    list.unshift(created);
    await AsyncStorage.setItem('@cached_partners', JSON.stringify(list));
    return created;
  }
  const errData = await res.json().catch(() => ({}));
  throw new Error(errData.detail || 'Failed to enroll partner');
}

export async function updatePartner(
  partnerId: string,
  payload: { full_name?: string; phone?: string; branch_id?: string; is_active?: boolean },
  token: string
): Promise<PersonUserItem> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/people/partners/${partnerId}`;
  const res = await fetchWithTimeout(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (res.ok) {
    return await res.json();
  }
  const errData = await res.json().catch(() => ({}));
  throw new Error(errData.detail || 'Failed to update partner');
}

// Supervisors
export async function getSupervisors(token: string): Promise<PersonUserItem[]> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/people/supervisors`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const list = await res.json();
      await AsyncStorage.setItem('@cached_supervisors', JSON.stringify(list));
      return list;
    }
  } catch (err) {
    console.warn('[OFFLINE] getSupervisors failed:', err);
  }
  const cached = await AsyncStorage.getItem('@cached_supervisors');
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {}
  }
  return [];
}

export async function enrollSupervisor(
  payload: {
    full_name: string;
    email: string;
    phone?: string;
    password: string;
    branch_id?: string;
  },
  token: string
): Promise<PersonUserItem> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/people/supervisors`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ ...payload, role: 'farm_supervisor' }),
  });
  if (res.ok) {
    const created = await res.json();
    const cached = await AsyncStorage.getItem('@cached_supervisors');
    const list: PersonUserItem[] = cached ? JSON.parse(cached) : [];
    list.unshift(created);
    await AsyncStorage.setItem('@cached_supervisors', JSON.stringify(list));
    return created;
  }
  const errData = await res.json().catch(() => ({}));
  throw new Error(errData.detail || 'Failed to enroll supervisor');
}

export async function updateSupervisor(
  supervisorId: string,
  payload: { full_name?: string; phone?: string; branch_id?: string; is_active?: boolean },
  token: string
): Promise<PersonUserItem> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/people/supervisors/${supervisorId}`;
  const res = await fetchWithTimeout(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (res.ok) {
    return await res.json();
  }
  const errData = await res.json().catch(() => ({}));
  throw new Error(errData.detail || 'Failed to update supervisor');
}

export async function updateWorkerProfile(
  workerId: string,
  payload: { full_name?: string; phone?: string; branch_id?: string; is_active?: boolean },
  token: string
): Promise<WorkerResponse> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/workers/${workerId}`;
  const res = await fetchWithTimeout(url, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (res.ok) {
    return await res.json();
  }
  const errData = await res.json().catch(() => ({}));
  throw new Error(errData.detail || 'Failed to update worker profile');
}


export async function deleteCustomer(customerId: string, token: string): Promise<void> {
  try {
    const cached = await AsyncStorage.getItem('@cached_customers');
    if (cached) {
      const list = JSON.parse(cached).filter((c: any) => c.id !== customerId);
      await AsyncStorage.setItem('@cached_customers', JSON.stringify(list));
    }
  } catch {}

  const url = `${getApiBaseUrl()}/api/v1/farmadmin/people/customers/${customerId}`;
  const res = await fetchWithTimeout(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to delete customer');
  }
}

export async function deleteSupplier(supplierId: string, token: string): Promise<void> {
  try {
    const cached = await AsyncStorage.getItem('@cached_suppliers');
    if (cached) {
      const list = JSON.parse(cached).filter((s: any) => s.id !== supplierId);
      await AsyncStorage.setItem('@cached_suppliers', JSON.stringify(list));
    }
  } catch {}

  const url = `${getApiBaseUrl()}/api/v1/farmadmin/people/suppliers/${supplierId}`;
  const res = await fetchWithTimeout(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to delete supplier');
  }
}

export async function deletePartner(partnerId: string, token: string): Promise<void> {
  try {
    const cached = await AsyncStorage.getItem('@cached_partners');
    if (cached) {
      const list = JSON.parse(cached).filter((p: any) => p.id !== partnerId);
      await AsyncStorage.setItem('@cached_partners', JSON.stringify(list));
    }
  } catch {}

  const url = `${getApiBaseUrl()}/api/v1/farmadmin/people/partners/${partnerId}`;
  const res = await fetchWithTimeout(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to delete partner');
  }
}

export async function deleteSupervisor(supervisorId: string, token: string): Promise<void> {
  try {
    const cached = await AsyncStorage.getItem('@cached_supervisors');
    if (cached) {
      const list = JSON.parse(cached).filter((s: any) => s.id !== supervisorId);
      await AsyncStorage.setItem('@cached_supervisors', JSON.stringify(list));
    }
  } catch {}

  const url = `${getApiBaseUrl()}/api/v1/farmadmin/people/supervisors/${supervisorId}`;
  const res = await fetchWithTimeout(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to delete supervisor');
  }
}

// -------------------------------------------------------------
// TASK & ROUTINE ENGINE API
// -------------------------------------------------------------
export type TaskPriority = 'low' | 'normal' | 'high' | 'urgent';
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'blocked' | 'cancelled';
export type TaskTargetType = 'individual' | 'branch' | 'all_branches';

export interface TaskItem {
  id: string;
  organization_id: string;
  farm_id?: string | null;
  farm_name?: string | null;
  house_id?: string | null;
  flock_id?: string | null;
  target_type: TaskTargetType;
  task_type: string;
  title: string;
  instructions?: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  due_date?: string | null;
  completed_at?: string | null;
  last_completed_at?: string | null;
  blocked_reason?: string | null;
  is_recurring: boolean;
  recurrence_interval_days?: number | null;
  assigned_to_id?: string | null;
  assigned_to_name?: string | null;
  created_by_id?: string | null;
  completed_by_id?: string | null;
  completed_by_name?: string | null;
  completion_notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskCreatePayload {
  target_type: TaskTargetType;
  task_type?: string;
  title: string;
  instructions?: string;
  priority?: TaskPriority;
  due_date?: string;
  farm_id?: string;
  assigned_to_id?: string;
  flock_id?: string;
  house_id?: string;
  is_recurring?: boolean;
  recurrence_interval_days?: number;
}

export async function getWorkerTasks(token: string): Promise<TaskItem[]> {
  const url = `${getApiBaseUrl()}/api/v1/operations/tasks/my-tasks`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Failed to fetch assigned tasks');
    }
    const data: TaskItem[] = await res.json();
    await AsyncStorage.setItem('@cached_worker_tasks', JSON.stringify(data)).catch(() => {});
    return data;
  } catch (err) {
    const cached = await AsyncStorage.getItem('@cached_worker_tasks').catch(() => null);
    if (cached) return JSON.parse(cached);
    throw err;
  }
}

export async function completeWorkerTask(
  taskId: string,
  notes: string | undefined,
  token: string
): Promise<TaskItem> {
  const url = `${getApiBaseUrl()}/api/v1/operations/tasks/${taskId}/complete`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ completion_notes: notes }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to complete task');
  return data;
}

export async function toggleWorkerTask(taskId: string, token: string): Promise<TaskItem> {
  const url = `${getApiBaseUrl()}/api/v1/operations/tasks/${taskId}/toggle`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to toggle task');
  return data;
}

export async function getAdminTasks(
  params: {
    farm_id?: string;
    assigned_to_id?: string;
    status?: string;
    task_type?: string;
    is_recurring?: boolean;
  },
  token: string
): Promise<TaskItem[]> {
  const query = new URLSearchParams();
  if (params.farm_id) query.append('farm_id', params.farm_id);
  if (params.assigned_to_id) query.append('assigned_to_id', params.assigned_to_id);
  if (params.status) query.append('status', params.status);
  if (params.task_type) query.append('task_type', params.task_type);
  if (params.is_recurring !== undefined) query.append('is_recurring', String(params.is_recurring));

  const url = `${getApiBaseUrl()}/api/v1/farmadmin/tasks?${query.toString()}`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to fetch tasks');
    }
    const data: TaskItem[] = await res.json();
    await AsyncStorage.setItem('@cached_admin_tasks', JSON.stringify(data)).catch(() => {});
    return data;
  } catch (err) {
    const cached = await AsyncStorage.getItem('@cached_admin_tasks').catch(() => null);
    if (cached) return JSON.parse(cached);
    throw err;
  }
}

export async function createAdminTask(payload: TaskCreatePayload, token: string): Promise<TaskItem> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/tasks`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to create task');
  return data;
}

export async function updateAdminTask(
  taskId: string,
  payload: Partial<TaskCreatePayload> & { status?: string },
  token: string
): Promise<TaskItem> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/tasks/${taskId}`;
  const res = await fetchWithTimeout(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to update task');
  return data;
}

export async function deleteAdminTask(taskId: string, token: string): Promise<void> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/tasks/${taskId}`;
  const res = await fetchWithTimeout(url, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Failed to delete task');
  }
}

// -------------------------------------------------------------------
// Environmental Monitoring & Pen Climate API (Mobile)
// -------------------------------------------------------------------

export interface BranchHouse {
  id: string;
  organization_id: string;
  farm_id: string;
  name: string;
  capacity: number;
  description?: string | null;
  min_temp_celsius?: number;
  max_temp_celsius?: number;
  optimal_humidity_pct?: number;
}

export interface ClimateEvaluation {
  status: 'NORMAL' | 'TOO_HOT' | 'TOO_COLD';
  alert_level: 'safe' | 'warning' | 'danger';
  message: string;
  min_temp: number;
  max_temp: number;
}

export interface EnvironmentLogPayload {
  house_id?: string;
  flock_id?: string;
  farm_id?: string;
  temperature_celsius: number;
  humidity_pct?: number | null;
  reading_time?: string;
  is_manual?: boolean;
  notes?: string | null;
}

export interface EnvironmentLogItem {
  id: string;
  house_id: string;
  house_name: string;
  farm_id: string;
  farm_name: string;
  temperature_celsius: number;
  humidity_pct?: number | null;
  reading_time: string;
  logged_by: string;
  is_manual?: boolean;
  evaluation: ClimateEvaluation;
  notes?: string | null;
}

export interface SpeciesIntelligence {
  species: string;
  status: 'optimal' | 'heat_alert' | 'cold_warning' | 'warning';
  badge: string;
  badge_color: 'emerald' | 'rose' | 'amber';
  title: string;
  impact: string;
  action: string;
  favorable: boolean;
}

export interface Environment30dSummary {
  total_readings: number;
  avg_temperature: number | null;
  min_temperature: number | null;
  max_temperature: number | null;
  avg_humidity: number | null;
  optimal_days_pct: number;
  heat_stress_count: number;
  cold_stress_count: number;
  verdict_level: 'favorable' | 'mild' | 'concerning' | 'neutral';
  verdict_title: string;
  verdict_summary: string;
  min_threshold: number;
  max_threshold: number;
  species_intelligence: SpeciesIntelligence;
}

export interface BatchEnvironmentData {
  flock: {
    id: string;
    batch_name: string;
    species: string;
    species_type: string;
    breed: string | null;
    stage: string | null;
    current_count: number;
    farm_id: string;
    farm_name: string;
    house_id: string | null;
    house_name: string;
  };
  thresholds: {
    min_temp_celsius: number;
    max_temp_celsius: number;
    optimal_humidity_pct: number;
  };
  summary_30d: Environment30dSummary;
  recent_logs: EnvironmentLogItem[];
}

export async function getBranchHouses(branchId: string, token: string): Promise<BranchHouse[]> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/branches/${branchId}/houses`;
  const res = await fetchWithTimeout(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to fetch branch pens');
  return data;
}

export async function createBranchHouse(
  branchId: string,
  payload: { name: string; capacity?: number; description?: string; min_temp_celsius?: number; max_temp_celsius?: number; optimal_humidity_pct?: number },
  token: string
): Promise<BranchHouse> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/branches/${branchId}/houses`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to create housing unit');
  return data;
}

export async function recordEnvironmentLog(payload: EnvironmentLogPayload, token: string): Promise<EnvironmentLogItem> {
  const url = `${getApiBaseUrl()}/api/v1/operations/environment`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to log pen reading');
  return data;
}

export async function getRecentEnvironmentLogs(
  params: { farm_id?: string; house_id?: string; limit?: number } = {},
  token: string
): Promise<EnvironmentLogItem[]> {
  const query = new URLSearchParams();
  if (params.farm_id) query.append('farm_id', params.farm_id);
  if (params.house_id) query.append('house_id', params.house_id);
  if (params.limit) query.append('limit', String(params.limit));

  const url = `${getApiBaseUrl()}/api/v1/operations/environment/recent?${query.toString()}`;
  const res = await fetchWithTimeout(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to fetch environmental readings');
  return data;
}

export async function getHouseThresholds(houseId: string, token: string): Promise<any> {
  const url = `${getApiBaseUrl()}/api/v1/operations/houses/${houseId}/thresholds`;
  const res = await fetchWithTimeout(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to fetch thresholds');
  return data;
}

export async function updateHouseThresholds(
  houseId: string,
  payload: { min_temp_celsius?: number; max_temp_celsius?: number; optimal_humidity_pct?: number },
  token: string
): Promise<any> {
  const url = `${getApiBaseUrl()}/api/v1/operations/houses/${houseId}/thresholds`;
  const res = await fetchWithTimeout(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to update thresholds');
  return data;
}

export async function getEnvironment30dSummary(
  params: { farm_id?: string; house_id?: string; flock_id?: string } = {},
  token: string
): Promise<Environment30dSummary> {
  const query = new URLSearchParams();
  if (params.farm_id) query.append('farm_id', params.farm_id);
  if (params.house_id) query.append('house_id', params.house_id);
  if (params.flock_id) query.append('flock_id', params.flock_id);

  const url = `${getApiBaseUrl()}/api/v1/operations/environment/summary-30d?${query.toString()}`;
  const res = await fetchWithTimeout(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to fetch 30-day climate summary');
  return data;
}

export async function getBatchEnvironmentData(
  flockId: string,
  token: string
): Promise<BatchEnvironmentData> {
  const url = `${getApiBaseUrl()}/api/v1/operations/environment/batch/${flockId}`;
  const res = await fetchWithTimeout(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to fetch batch microclimate data');
  return data;
}

// -------------------------------------------------------------------
// Unified Mortality Configuration API (Mobile)
// -------------------------------------------------------------------

export interface MortalitySettings {
  allow_mortality_file_upload: boolean;
  mortality_alert_enabled: boolean;
  mortality_threshold_count: number;
  mortality_threshold_pct: number;
  mortality_alert_email?: string | null;
  effective_alert_email?: string | null;
}

export async function getMortalitySettings(token: string): Promise<MortalitySettings> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/settings/mortality`;
  const res = await fetchWithTimeout(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to fetch mortality settings');
  return data;
}

export async function updateMortalitySettings(
  payload: Partial<MortalitySettings>,
  token: string
): Promise<MortalitySettings & { message: string }> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/settings/mortality`;
  const res = await fetchWithTimeout(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to update mortality settings');
  return data;
}

export async function testMortalityAlert(
  recipient_email?: string,
  token?: string
): Promise<{ status: string; recipient: string; message: string }> {
  const url = `${getApiBaseUrl()}/api/v1/farmadmin/settings/mortality/test-alert`;
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token || ''}`,
    },
    body: JSON.stringify({ recipient_email }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'Failed to send test alert');
  return data;
}

