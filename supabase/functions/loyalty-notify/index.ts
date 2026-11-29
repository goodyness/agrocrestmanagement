import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { authenticateUser } from '../_shared/auth.ts';
import {
  normalizeEmail,
  safeOrigin,
  sendPurchaseProgressEmail,
  sendWelcomeEmail,
  type LoyaltyTier,
} from '../_shared/loyalty.ts';

const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const payloadSchema = z.discriminatedUnion('event', [
  z.object({
    event: z.literal('purchase'),
    customer_id: z.string().uuid(),
    sale_id: z.string().uuid(),
    stamp_awarded: z.boolean(),
    daily_limit_reached: z.boolean().optional().default(false),
    new_count: z.number().int().min(0),
    cycle_number: z.number().int().min(1),
    newly_unlocked_rewards: z
      .array(z.object({ reward_name: z.string(), target_count: z.number().int() }))
      .optional()
      .default([]),
  }),
  z.object({
    event: z.literal('welcome'),
    customer_id: z.string().uuid(),
  }),
]);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return respond({ error: 'POST required' }, 405);

  try {
    const auth = await authenticateUser(req);
    if (!auth) return respond({ error: 'Sign in required' }, 401);

    const { user, roles, db } = auth;
    const isStaff = roles.includes('admin') || roles.includes('worker');
    if (!isStaff) {
      const { data: perm } = await db
        .from('loyalty_staff_permissions')
        .select('can_record_sales')
        .eq('user_id', user.id)
        .maybeSingle();
      if (!perm?.can_record_sales) {
        return respond({ error: 'Forbidden' }, 403);
      }
    }

    const parsed = payloadSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return respond({ error: 'Invalid notification payload' }, 400);

    const { data: customer } = await db
      .from('customers')
      .select('id, name, email, is_active')
      .eq('id', parsed.data.customer_id)
      .maybeSingle();

    if (!customer || !customer.is_active) return respond({ error: 'Customer not found' }, 404);

    const cleanEmail = normalizeEmail(customer.email);
    if (!cleanEmail || !z.string().email().safeParse(cleanEmail).success) {
      return respond({ sent: false, reason: 'no_valid_email' });
    }

    const [{ data: settings }, { data: tiers }] = await Promise.all([
      db.from('loyalty_settings').select('max_gap_days, max_stamps_per_day').maybeSingle(),
      db
        .from('loyalty_tiers')
        .select('id, tier_order, target_count, reward_name, reward_description')
        .eq('is_active', true)
        .order('tier_order', { ascending: true }),
    ]);

    const portalUrl = `${safeOrigin(req)}/rewards`;
    const activeTiers = (tiers || []) as LoyaltyTier[];
    const maxGapDays = Number(settings?.max_gap_days ?? 5);
    const maxStampsPerDay = Number(settings?.max_stamps_per_day ?? 2);

    if (parsed.data.event === 'welcome') {
      await sendWelcomeEmail(cleanEmail, customer.name, activeTiers, maxGapDays, portalUrl);
      return respond({ sent: true });
    }

    const { data: sale } = await db
      .from('sales_records')
      .select('id, product_name, quantity, unit, total_amount')
      .eq('id', parsed.data.sale_id)
      .maybeSingle();

    if (!sale) return respond({ error: 'Sale not found' }, 404);

    const nextTier =
      activeTiers.find((t) => t.target_count > parsed.data.new_count) ?? null;

    await sendPurchaseProgressEmail({
      to: cleanEmail,
      customerName: customer.name,
      productName: sale.product_name,
      quantity: Number(sale.quantity),
      unit: sale.unit,
      totalAmount: Number(sale.total_amount),
      newCount: parsed.data.new_count,
      cycleNumber: parsed.data.cycle_number,
      stampAwarded: parsed.data.stamp_awarded,
      dailyLimitReached: parsed.data.daily_limit_reached,
      maxStampsPerDay,
      maxGapDays,
      nextTier,
      unlockedRewards: parsed.data.newly_unlocked_rewards,
      portalUrl,
    });

    return respond({ sent: true });
  } catch (err) {
    console.error('loyalty-notify error:', err);
    return respond({ sent: false, error: 'Failed to send loyalty notification' }, 502);
  }
});
