import { createClient, type SupabaseClient, type User } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { authenticateCronRequest } from './cron-auth.ts';

export type AppRole = 'admin' | 'worker' | 'partner' | 'farm_manager';

export function getServiceClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('Service configuration unavailable');
  return createClient(url, key, { auth: { persistSession: false } });
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.get('authorization') || req.headers.get('Authorization') || '';
  const match = /^Bearer\s+([^\s,]+)$/i.exec(header.trim());
  return match?.[1] ?? null;
}

export async function authenticateUser(
  req: Request,
  existingDb?: SupabaseClient,
): Promise<{ user: User; roles: AppRole[]; db: SupabaseClient } | null> {
  const db = existingDb ?? getServiceClient();
  const token = extractBearerToken(req);
  if (!token) return null;

  const { data, error } = await db.auth.getUser(token);
  if (error || !data?.user) return null;

  const { data: roleRows } = await db
    .from('user_roles')
    .select('role')
    .eq('user_id', data.user.id);

  const roles = (roleRows || []).map((r: { role: string }) => r.role as AppRole);
  return { user: data.user, roles, db };
}

export async function requireRoles(
  req: Request,
  allowedRoles: AppRole[],
  corsHeaders: Record<string, string>,
): Promise<{ user: User; roles: AppRole[]; db: SupabaseClient } | Response> {
  const auth = await authenticateUser(req);
  if (!auth) {
    return new Response(JSON.stringify({ error: 'Authentication required' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  if (!allowedRoles.some((r) => auth.roles.includes(r))) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), {
      status: 403,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  return auth;
}

export async function requireAdminOrCron(
  req: Request,
  corsHeaders: Record<string, string>,
): Promise<{ isCron: boolean; user: User | null; roles: AppRole[]; db: SupabaseClient } | Response> {
  const cronError = authenticateCronRequest(req);
  if (cronError === null) {
    return { isCron: true, user: null, roles: [], db: getServiceClient() };
  }

  const authOrRes = await requireRoles(req, ['admin'], corsHeaders);
  if (authOrRes instanceof Response) return authOrRes;
  return { isCron: false, ...authOrRes };
}