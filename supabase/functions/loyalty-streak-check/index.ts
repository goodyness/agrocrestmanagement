import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { requireAdminOrCron } from '../_shared/auth.ts';
import {
  diffDays,
  normalizeEmail,
  safeOrigin,
  sendStreakWarningEmail,
  todayLagosDate,
  type LoyaltyTier,
} from '../_shared/loyalty.ts';

const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const auth = await requireAdminOrCron(req, corsHeaders);
  if (auth instanceof Response) return auth;
  const { db, user } = auth;

  try {
    const [{ data: settings }, { data: tiers }, { data: accounts }] = await Promise.all([
      db.from('loyalty_settings').select('is_active, max_gap_days, warning_days_before').maybeSingle(),
      db
        .from('loyalty_tiers')
        .select('id, tier_order, target_count, reward_name, reward_description')
        .eq('is_active', true)
        .order('tier_order', { ascending: true }),
      db
        .from('loyalty_accounts')
        .select('id, customer_id, current_count, status, last_purchase_date, last_warning_sent_for_date, customers!inner(id, name, email, is_active)')
        .eq('status', 'active')
        .gt('current_count', 0)
        .not('last_purchase_date', 'is', null),
    ]);

    if (!settings?.is_active) {
      return respond({ skipped: true, reason: 'Loyalty program is paused' });
    }

    const today = todayLagosDate();
    const maxGap = Number(settings.max_gap_days ?? 5);
    const warnBefore = Number(settings.warning_days_before ?? 1);
    const warnAtGap = Math.max(1, maxGap - warnBefore);
    const activeTiers = (tiers || []) as LoyaltyTier[];
    const portalUrl = `${safeOrigin(req)}/rewards`;

    let brokenCount = 0;
    let warnedCount = 0;
    let failedEmails = 0;

    // deno-lint-ignore no-explicit-any
    for (const acc of (accounts || []) as any[]) {
      const cust = acc.customers;
      if (!cust?.is_active || !acc.last_purchase_date) continue;

      const gap = diffDays(today, acc.last_purchase_date);

      if (gap > maxGap) {
        const { error: breakErr } = await db
          .from('loyalty_accounts')
          .update({
            status: 'broken',
            count_before_break: acc.current_count,
            broken_at: new Date().toISOString(),
          })
          .eq('id', acc.id)
          .eq('status', 'active');

        if (!breakErr) {
          brokenCount += 1;
          await db.from('loyalty_audit_logs').insert({
            account_id: acc.id,
            customer_id: acc.customer_id,
            action: 'streak_broken',
            actor_id: user?.id ?? null,
            details: {
              count: acc.current_count,
              last_purchase_date: acc.last_purchase_date,
              gap_days: gap,
              source: user ? 'manual_check' : 'cron',
            },
          });
        }
        continue;
      }

      if (gap >= warnAtGap && acc.last_warning_sent_for_date !== acc.last_purchase_date) {
        const cleanEmail = normalizeEmail(cust.email);
        if (!cleanEmail || !z.string().email().safeParse(cleanEmail).success) continue;

        const daysLeft = Math.max(0, maxGap - gap);
        const nextTier = activeTiers.find((t) => t.target_count > acc.current_count) ?? null;

        try {
          await sendStreakWarningEmail({
            to: cleanEmail,
            customerName: cust.name,
            currentCount: acc.current_count,
            daysLeft,
            nextTier,
            portalUrl,
          });

          await db
            .from('loyalty_accounts')
            .update({ last_warning_sent_for_date: acc.last_purchase_date })
            .eq('id', acc.id);

          await db.from('loyalty_audit_logs').insert({
            account_id: acc.id,
            customer_id: acc.customer_id,
            action: 'streak_warning_sent',
            actor_id: user?.id ?? null,
            details: {
              days_left: daysLeft,
              last_purchase_date: acc.last_purchase_date,
              current_count: acc.current_count,
            },
          });

          warnedCount += 1;
        } catch (err) {
          failedEmails += 1;
          console.error('Streak warning email failed for', acc.customer_id, err);
        }
      }
    }

    return respond({
      checked: (accounts || []).length,
      broken_count: brokenCount,
      warned_count: warnedCount,
      failed_emails: failedEmails,
      date: today,
    });
  } catch (err) {
    console.error('loyalty-streak-check error:', err);
    return respond({ error: 'Streak check failed' }, 500);
  }
});
