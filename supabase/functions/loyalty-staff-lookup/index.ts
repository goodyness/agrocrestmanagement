import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { authenticateUser } from '../_shared/auth.ts';
import { diffDays, normalizePhoneDigits, phoneVariants, todayLagosDate } from '../_shared/loyalty.ts';

const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const requestSchema = z.object({
  qr_token: z.string().trim().min(4).max(200).optional(),
  customer_id: z.string().uuid().optional(),
  query: z.string().trim().min(2).max(120).optional(),
});

function extractQrToken(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      const url = new URL(trimmed);
      return url.searchParams.get('qr') || url.searchParams.get('token') || trimmed;
    } catch {
      return trimmed;
    }
  }
  if (trimmed.toUpperCase().startsWith('AC-LOY:')) {
    return trimmed.slice(7).trim();
  }
  return trimmed;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return respond({ error: 'POST required' }, 405);

  try {
    const auth = await authenticateUser(req);
    if (!auth) return respond({ error: 'Sign in required' }, 401);

    const { user, roles, db } = auth;
    const isAdmin = roles.includes('admin');
    const isWorker = roles.includes('worker');
    const isPartner = roles.includes('partner');
    const isManager = roles.includes('farm_manager');

    const { data: perm } = await db
      .from('loyalty_staff_permissions')
      .select('can_record_sales, can_redeem_rewards')
      .eq('user_id', user.id)
      .maybeSingle();

    let managerBlocked = false;
    if (isManager && !isAdmin) {
      const { data: mgr } = await db
        .from('farm_managers')
        .select('active')
        .eq('profile_id', user.id)
        .maybeSingle();
      if (!mgr?.active) managerBlocked = true;
    }

    const canRecordSales =
      isAdmin ||
      isWorker ||
      (!managerBlocked && Boolean(perm?.can_record_sales) && (isPartner || isManager));
    const canRedeemRewards =
      isAdmin ||
      (!managerBlocked && Boolean(perm?.can_redeem_rewards) && (isPartner || isManager));

    if (!canRecordSales && !canRedeemRewards) {
      return respond({ error: 'You do not have permission to scan or manage loyalty cards' }, 403);
    }

    const body = await req.json().catch(() => null);
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) return respond({ error: 'Provide a QR token, customer ID, or search query' }, 400);

    const { qr_token, customer_id, query } = parsed.data;
    if (!qr_token && !customer_id && !query) {
      return respond({ error: 'Provide a QR token, customer ID, or search query' }, 400);
    }

    // Search mode (admin/worker only, so partners/managers scan via QR)
    if (query && !qr_token && !customer_id) {
      if (!isAdmin && !isWorker) {
        return respond({ error: 'Scan the customer QR code to look up a customer' }, 403);
      }

      const variants = phoneVariants(query);
      const digits = normalizePhoneDigits(query);
      let dbQuery = db
        .from('customers')
        .select('id, name, phone, email, customer_type, branch_id, is_active')
        .eq('is_active', true)
        .limit(12);

      if (variants.length && digits.length >= 4) {
        dbQuery = dbQuery.or(`name.ilike.%${query}%,email.ilike.%${query}%,phone.ilike.%${query}%`);
      } else {
        dbQuery = dbQuery.or(`name.ilike.%${query}%,email.ilike.%${query}%`);
      }

      const { data: matches } = await dbQuery;
      return respond({ matches: matches || [] });
    }

    // Resolve customer via qr_token or customer_id
    let resolvedCustomerId = customer_id ?? null;
    if (qr_token) {
      const cleanToken = extractQrToken(qr_token);
      const { data: acc } = await db
        .from('loyalty_accounts')
        .select('customer_id')
        .eq('qr_token', cleanToken)
        .maybeSingle();

      if (!acc) {
        return respond({ error: 'Customer QR code not recognized' }, 404);
      }
      resolvedCustomerId = acc.customer_id;
    }

    if (!resolvedCustomerId) return respond({ error: 'Customer not found' }, 404);

    const { data: customer } = await db
      .from('customers')
      .select('id, name, phone, email, customer_type, branch_id, is_active')
      .eq('id', resolvedCustomerId)
      .maybeSingle();

    if (!customer || !customer.is_active) {
      return respond({ error: 'Customer profile is missing or inactive' }, 404);
    }

    if (!String(customer.phone ?? '').trim() && !String(customer.email ?? '').trim()) {
      return respond({ error: 'Customer needs a phone number or email before using AgroCrest Rewards' }, 400);
    }

    await db
      .from('loyalty_accounts')
      .upsert({ customer_id: customer.id }, { onConflict: 'customer_id', ignoreDuplicates: true });

    const [{ data: account }, { data: settings }, { data: tiers }, { data: rewards }] = await Promise.all([
      db.from('loyalty_accounts').select('*').eq('customer_id', customer.id).single(),
      db.from('loyalty_settings').select('is_active, max_gap_days, warning_days_before, max_stamps_per_day').maybeSingle(),
      db
        .from('loyalty_tiers')
        .select('id, tier_order, target_count, reward_name, reward_description, is_active')
        .eq('is_active', true)
        .order('tier_order', { ascending: true }),
      db
        .from('loyalty_rewards')
        .select('id, tier_id, cycle_number, reward_name, target_count, status, unlocked_at, delivered_at')
        .eq('customer_id', customer.id)
        .order('unlocked_at', { ascending: false })
        .limit(30),
    ]);

    const today = todayLagosDate();
    const maxGap = Number(settings?.max_gap_days ?? 5);
    const maxDaily = Number(settings?.max_stamps_per_day ?? 2);

    const { count: todayStampCount } = await db
      .from('loyalty_stamps')
      .select('id', { count: 'exact', head: true })
      .eq('customer_id', customer.id)
      .eq('sale_date', today)
      .is('voided_at', null);

    let effectiveStatus = account.status as 'active' | 'broken';
    let daysRemaining: number | null = null;
    if (account.status === 'active' && account.last_purchase_date && account.current_count > 0) {
      const gap = diffDays(today, account.last_purchase_date);
      if (gap > maxGap) {
        effectiveStatus = 'broken';
        daysRemaining = 0;
      } else {
        daysRemaining = Math.max(0, maxGap - gap);
      }
    }

    // Batches selectable when recording a sale
    let allowedBatches: { id: string; species: string; species_type: string | null; branch_id: string | null }[] = [];
    if (canRecordSales) {
      if (isPartner && !isAdmin) {
        const { data: pb } = await db
          .from('partner_batches')
          .select('batch_id, livestock_batches!inner(id, species, species_type, branch_id, is_active, availability_status)')
          .eq('partner_id', user.id);
        allowedBatches = (pb || [])
          // deno-lint-ignore no-explicit-any
          .map((row: any) => row.livestock_batches)
          // deno-lint-ignore no-explicit-any
          .filter((b: any) => b && b.is_active && b.availability_status === 'available');
      } else {
        let batchQuery = db
          .from('livestock_batches')
          .select('id, species, species_type, branch_id')
          .eq('is_active', true)
          .eq('availability_status', 'available')
          .order('date_acquired', { ascending: false });

        if (isManager && !isAdmin) {
          const { data: hidden } = await db
            .from('farm_manager_hidden_batches')
            .select('batch_id')
            .eq('manager_id', user.id);
          const hiddenIds = new Set((hidden || []).map((h: { batch_id: string }) => h.batch_id));
          const { data: allB } = await batchQuery;
          allowedBatches = (allB || []).filter((b: { id: string }) => !hiddenIds.has(b.id));
        } else {
          const { data: allB } = await batchQuery;
          allowedBatches = allB || [];
        }
      }
    }

    const activeTiers = tiers || [];
    const nextTier =
      effectiveStatus === 'broken'
        ? activeTiers[0] ?? null
        : activeTiers.find((t: { target_count: number }) => t.target_count > account.current_count) ?? null;

    return respond({
      customer: {
        id: customer.id,
        name: customer.name,
        phone: isAdmin || isWorker ? customer.phone : null,
        email: isAdmin || isWorker ? customer.email : null,
        customer_type: customer.customer_type,
        branch_id: customer.branch_id,
      },
      account: {
        id: account.id,
        qr_token: account.qr_token,
        cycle_number: account.cycle_number,
        current_count: account.current_count,
        status: account.status,
        effective_status: effectiveStatus,
        count_before_break: account.count_before_break,
        last_purchase_date: account.last_purchase_date,
        days_remaining: daysRemaining,
        today_stamps: todayStampCount ?? 0,
        daily_cap: maxDaily,
      },
      settings,
      tiers: activeTiers,
      next_tier: nextTier,
      rewards: rewards || [],
      permissions: {
        is_admin: isAdmin,
        is_partner_only: isPartner && !isAdmin && !isWorker,
        can_record_sales: canRecordSales,
        can_redeem_rewards: canRedeemRewards,
        allowed_batches: allowedBatches,
      },
    });
  } catch (err) {
    console.error('loyalty-staff-lookup error:', err);
    return respond({ error: 'Lookup failed' }, 500);
  }
});
