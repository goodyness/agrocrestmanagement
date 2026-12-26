import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { getServiceClient } from '../_shared/auth.ts';
import {
  checkRateLimit,
  diffDays,
  normalizeEmail,
  normalizePhoneDigits,
  phoneVariants,
  safeOrigin,
  sendWelcomeEmail,
  todayLagosDate,
  type LoyaltyTier,
} from '../_shared/loyalty.ts';

const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const ALLOWED_TYPES = ['individual', 'retail', 'wholesale', 'regular'] as const;

const loginSchema = z.object({
  action: z.literal('login'),
  identifier: z.string().trim().min(3, 'Enter your phone number or email').max(150),
});

const registerSchema = z.object({
  action: z.literal('register'),
  name: z.string().trim().min(2, 'Full name is required').max(120),
  phone: z.string().trim().max(40).optional().default(''),
  email: z.string().trim().max(150).optional().default(''),
  address: z.string().trim().max(250).optional().default(''),
  customer_type: z.enum(ALLOWED_TYPES).optional().default('individual'),
});

const maskEmail = (email: string | null) => {
  if (!email) return null;
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  return `${local.slice(0, 2)}***@${domain}`;
};

const maskPhone = (phone: string | null) => {
  if (!phone) return null;
  const clean = phone.trim();
  if (clean.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
};

// deno-lint-ignore no-explicit-any
async function findCustomerByIdentifier(db: any, raw: string, includeInactive = false) {
  const value = raw.trim();
  if (value.includes('@')) {
    const email = normalizeEmail(value);
    let q = db
      .from('customers')
      .select('id, name, phone, email, customer_type, is_active')
      .ilike('email', email)
      .limit(1);
    if (!includeInactive) q = q.eq('is_active', true);
    const { data } = await q.maybeSingle();
    return data;
  }

  const variants = phoneVariants(value);
  if (!variants.length) return null;
  let exactQ = db
    .from('customers')
    .select('id, name, phone, email, customer_type, is_active')
    .in('phone', variants)
    .limit(1);
  if (!includeInactive) exactQ = exactQ.eq('is_active', true);
  const { data: exact } = await exactQ.maybeSingle();
  if (exact) return exact;

  const digits = normalizePhoneDigits(value);
  if (digits.length < 7) return null;
  const tail = digits.slice(-7);
  let candQ = db
    .from('customers')
    .select('id, name, phone, email, customer_type, is_active')
    .ilike('phone', `%${tail}%`)
    .limit(15);
  if (!includeInactive) candQ = candQ.eq('is_active', true);
  const { data: candidates } = await candQ;

  return (
    (candidates || []).find(
      (c: { phone: string | null }) => normalizePhoneDigits(c.phone) === digits,
    ) ?? null
  );
}

// deno-lint-ignore no-explicit-any
async function buildLoyaltyPayload(db: any, customer: { id: string; name: string; phone: string | null; email: string | null; customer_type: string }) {
  await db
    .from('loyalty_accounts')
    .upsert({ customer_id: customer.id }, { onConflict: 'customer_id', ignoreDuplicates: true });

  const [{ data: account }, { data: settings }, { data: tiers }, { data: stamps }, { data: rewards }] =
    await Promise.all([
      db.from('loyalty_accounts').select('*').eq('customer_id', customer.id).single(),
      db
        .from('loyalty_settings')
        .select('is_active, max_gap_days, warning_days_before, max_stamps_per_day')
        .maybeSingle(),
      db
        .from('loyalty_tiers')
        .select('id, tier_order, target_count, reward_name, reward_description, is_active')
        .eq('is_active', true)
        .order('tier_order', { ascending: true }),
      db
        .from('loyalty_stamps')
        .select('id, cycle_number, slot_number, sale_date, product_name, quantity, unit, total_amount, created_at')
        .eq('customer_id', customer.id)
        .is('voided_at', null)
        .order('cycle_number', { ascending: false })
        .order('slot_number', { ascending: true })
        .limit(200),
      db
        .from('loyalty_rewards')
        .select('id, tier_id, cycle_number, reward_name, target_count, status, unlocked_at, delivered_at')
        .eq('customer_id', customer.id)
        .order('unlocked_at', { ascending: false })
        .limit(50),
    ]);

  const maxGap = Number(settings?.max_gap_days ?? 5);
  const today = todayLagosDate();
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

  return {
    customer: {
      name: customer.name,
      customer_type: customer.customer_type,
      has_email: Boolean(customer.email && z.string().email().safeParse(customer.email).success),
      email_masked: maskEmail(customer.email),
      phone_masked: maskPhone(customer.phone),
    },
    account: {
      id: account.id,
      qr_token: account.qr_token,
      cycle_number: account.cycle_number,
      current_count: effectiveStatus === 'broken' && account.status === 'active' ? account.current_count : account.current_count,
      status: account.status,
      effective_status: effectiveStatus,
      count_before_break:
        effectiveStatus === 'broken'
          ? (account.count_before_break ?? account.current_count)
          : account.count_before_break,
      last_purchase_at: account.last_purchase_at,
      last_purchase_date: account.last_purchase_date,
      days_remaining: daysRemaining,
      broken_at: account.broken_at,
    },
    settings: settings ?? {
      is_active: true,
      max_gap_days: 5,
      warning_days_before: 1,
      max_stamps_per_day: 2,
    },
    tiers: tiers || [],
    stamps: stamps || [],
    rewards: rewards || [],
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return respond({ error: 'POST required' }, 405);

  try {
    const db = getServiceClient();
    const rawBody = await req.json().catch(() => null);
    const ip =
      (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
      req.headers.get('cf-connecting-ip') ||
      'unknown';

    if (!rawBody || typeof rawBody !== 'object') {
      return respond({ error: 'Invalid request payload' }, 400);
    }

    if (rawBody.action === 'login') {
      const parsed = loginSchema.safeParse(rawBody);
      if (!parsed.success) {
        return respond({ error: parsed.error.issues[0]?.message || 'Enter phone or email' }, 400);
      }

      const ok = await checkRateLimit(db, `login:${ip}`, 25, 900);
      if (!ok) {
        return respond({ error: 'Too many sign-in attempts. Please wait a few minutes.' }, 429);
      }

      const customer = await findCustomerByIdentifier(db, parsed.data.identifier);
      if (!customer) {
        return respond(
          { error: 'No active customer profile matches that phone number or email. You can create one below.' },
          404,
        );
      }

      if (!String(customer.phone ?? '').trim() && !String(customer.email ?? '').trim()) {
        return respond(
          { error: 'Profile is missing a phone number or email. Ask AgroCrest staff to update it.' },
          400,
        );
      }

      const payload = await buildLoyaltyPayload(db, customer);
      return respond(payload);
    }

    if (rawBody.action === 'register') {
      const parsed = registerSchema.safeParse(rawBody);
      if (!parsed.success) {
        return respond({ error: parsed.error.issues[0]?.message || 'Check your registration details' }, 400);
      }

      const { name, phone, email, address, customer_type } = parsed.data;
      const cleanEmail = email ? normalizeEmail(email) : '';
      const cleanPhone = phone.trim();

      if (!cleanPhone && !cleanEmail) {
        return respond({ error: 'Provide at least a phone number or email address' }, 400);
      }

      if (cleanEmail && !z.string().email().safeParse(cleanEmail).success) {
        return respond({ error: 'Enter a valid email address' }, 400);
      }

      if (cleanPhone && normalizePhoneDigits(cleanPhone).length < 7) {
        return respond({ error: 'Enter a valid phone number' }, 400);
      }

      const ok = await checkRateLimit(db, `register:${ip}`, 10, 3600);
      if (!ok) {
        return respond({ error: 'Too many registration attempts from this network. Please try later.' }, 429);
      }

      if (cleanEmail) {
        const existingByEmail = await findCustomerByIdentifier(db, cleanEmail, true);
        if (existingByEmail) {
          return respond(
            { error: 'An account with this email already exists. Switch to Sign In or use another email.' },
            409,
          );
        }

        const { data: existingProfile } = await db
          .from('profiles')
          .select('id')
          .ilike('email', cleanEmail)
          .limit(1)
          .maybeSingle();

        if (existingProfile) {
          return respond(
            { error: 'This email is already registered on another farm account. Please use a different email.' },
            409,
          );
        }
      }

      if (cleanPhone) {
        const existingByPhone = await findCustomerByIdentifier(db, cleanPhone, true);
        if (existingByPhone) {
          return respond(
            { error: 'An account with this phone number already exists. Switch to Sign In to open your Loyalty Book.' },
            409,
          );
        }
      }

      const { data: created, error: insertError } = await db
        .from('customers')
        .insert({
          name: name.trim(),
          phone: cleanPhone || null,
          email: cleanEmail || null,
          address: address.trim() || null,
          customer_type,
          is_active: true,
          credit_limit: 0,
          payment_terms_days: 0,
        })
        .select('id, name, phone, email, customer_type')
        .single();

      if (insertError || !created) {
        if (insertError?.code === '23505') {
          return respond(
            { error: 'This phone number or email is already registered to a customer.' },
            409,
          );
        }
        console.error('Customer registration failed:', insertError);
        return respond({ error: 'Could not create customer account. Please try again.' }, 500);
      }

      const payload = await buildLoyaltyPayload(db, created);

      if (cleanEmail) {
        try {
          const portalUrl = `${safeOrigin(req)}/rewards`;
          await sendWelcomeEmail(
            cleanEmail,
            created.name,
            (payload.tiers || []) as LoyaltyTier[],
            Number(payload.settings?.max_gap_days ?? 5),
            portalUrl,
          );
        } catch (mailErr) {
          console.error('Welcome email failed:', mailErr);
        }
      }

      return respond({ ...payload, welcome_sent: Boolean(cleanEmail) }, 201);
    }

    return respond({ error: 'Unsupported action' }, 400);
  } catch (err) {
    console.error('loyalty-customer-auth error:', err);
    return respond({ error: 'Unable to process request right now' }, 500);
  }
});
