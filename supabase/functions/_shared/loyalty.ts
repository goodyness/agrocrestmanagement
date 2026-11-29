import { sendSmtp } from './smtp.ts';

export const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c),
  );

export const fmtCurrency = (n: number) =>
  `NGN ${Number(n || 0).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function todayLagosDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

export function diffDays(dateA: string, dateB: string): number {
  const a = Date.parse(`${dateA}T00:00:00Z`);
  const b = Date.parse(`${dateB}T00:00:00Z`);
  return Math.round((a - b) / 86_400_000);
}

export function normalizeEmail(email: string | null | undefined): string {
  return String(email ?? '').trim().toLowerCase();
}

export function normalizePhoneDigits(phone: string | null | undefined): string {
  const digits = String(phone ?? '').replace(/\D/g, '');
  if (digits.startsWith('234') && digits.length === 13) return `0${digits.slice(3)}`;
  return digits;
}

export function phoneVariants(phone: string): string[] {
  const trimmed = phone.trim();
  const digits = normalizePhoneDigits(trimmed);
  const out = new Set<string>();
  if (trimmed) out.add(trimmed);
  if (digits) {
    out.add(digits);
    if (digits.startsWith('0') && digits.length === 11) {
      out.add(`+234${digits.slice(1)}`);
      out.add(`234${digits.slice(1)}`);
    }
  }
  return Array.from(out);
}

export function safeOrigin(req: Request): string {
  const origin = req.headers.get('origin') || req.headers.get('referer') || '';
  try {
    if (origin) return new URL(origin).origin;
  } catch {
    // ignore malformed header
  }
  return Deno.env.get('PUBLIC_APP_URL') || 'https://agrocrest.lovable.app';
}

// deno-lint-ignore no-explicit-any
export async function checkRateLimit(db: any, key: string, maxAttempts: number, windowSeconds: number): Promise<boolean> {
  const now = new Date();
  const { data: existing } = await db
    .from('loyalty_auth_rate_limits')
    .select('attempts, window_start')
    .eq('key', key)
    .maybeSingle();

  if (!existing) {
    await db.from('loyalty_auth_rate_limits').upsert({
      key,
      attempts: 1,
      window_start: now.toISOString(),
    });
    return true;
  }

  const elapsedSec = (now.getTime() - new Date(existing.window_start).getTime()) / 1000;
  if (elapsedSec > windowSeconds) {
    await db.from('loyalty_auth_rate_limits').upsert({
      key,
      attempts: 1,
      window_start: now.toISOString(),
    });
    return true;
  }

  if (existing.attempts >= maxAttempts) {
    return false;
  }

  await db
    .from('loyalty_auth_rate_limits')
    .update({ attempts: existing.attempts + 1 })
    .eq('key', key);
  return true;
}

function loyaltyLayout(title: string, badge: string, bodyHtml: string): string {
  return `<!doctype html><html><body style="margin:0;background:#f7faf8;font-family:Arial,Helvetica,sans-serif;color:#172b20">
  <div style="max-width:620px;margin:0 auto;padding:24px 16px">
    <div style="background:#173e2a;border-radius:12px 12px 0 0;padding:24px;color:#ffffff">
      <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;opacity:.85">AgroCrest Farm · Rewards</div>
      <div style="font-size:22px;font-weight:bold;margin-top:6px">${esc(title)}</div>
      <div style="display:inline-block;margin-top:10px;background:rgba(255,255,255,0.16);padding:4px 10px;border-radius:999px;font-size:12px">${esc(badge)}</div>
    </div>
    <div style="background:#ffffff;border:1px solid #dce5df;border-top:0;border-radius:0 0 12px 12px;padding:24px">
      ${bodyHtml}
      <p style="font-size:12px;color:#5b7064;margin-top:26px;border-top:1px solid #e6eee9;padding-top:14px">
        This is an automated message from AgroCrest Farm Rewards. Show your Customer QR code on every farm purchase or gift pickup.
      </p>
    </div>
  </div></body></html>`;
}

export interface LoyaltyTier {
  id: string;
  tier_order: number;
  target_count: number;
  reward_name: string;
  reward_description: string | null;
}

export async function sendWelcomeEmail(
  to: string,
  customerName: string,
  tiers: LoyaltyTier[],
  maxGapDays: number,
  portalUrl: string,
) {
  const tierRows = tiers
    .map(
      (t) =>
        `<tr><td style="padding:8px 10px;border-bottom:1px solid #e6eee9"><b>${t.target_count} purchases</b></td><td style="padding:8px 10px;border-bottom:1px solid #e6eee9">${esc(t.reward_name)}</td></tr>`,
    )
    .join('');

  const html = loyaltyLayout(
    'Welcome to AgroCrest Rewards!',
    'Loyalty Member',
    `<p style="font-size:15px;line-height:1.6;margin-top:0">Hello <b>${esc(customerName)}</b>,</p>
    <p style="font-size:15px;line-height:1.6">Your AgroCrest Rewards account is now active. Every time you buy from AgroCrest Farm, show your digital Customer QR code to staff so your purchase is added to your Loyalty Book.</p>
    <div style="background:#f1f6f3;border-radius:10px;padding:16px;margin:16px 0">
      <div style="font-weight:bold;margin-bottom:6px">How it works</div>
      <ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.7">
        <li>Any qualifying AgroCrest farm purchase counts (up to 2 stamps per day).</li>
        <li>Your streak keeps growing across months — reach milestones to unlock farm gifts.</li>
        <li>Buy at least once every <b>${maxGapDays} day(s)</b> to keep your streak active.</li>
      </ul>
    </div>
    ${tierRows ? `<p style="font-weight:bold;margin-bottom:6px">Current reward milestones:</p><table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px">${tierRows}</table>` : ''}
    <p style="margin:20px 0"><a href="${esc(portalUrl)}" style="background:#173e2a;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">Open My Loyalty Book & QR</a></p>`,
  );

  const text = `Welcome to AgroCrest Rewards, ${customerName}! Show your Customer QR on every farm purchase (max 2 stamps/day) and buy within ${maxGapDays} days to keep your streak active. Open your Loyalty Book: ${portalUrl}`;
  await sendSmtp(to, 'Welcome to AgroCrest Rewards — Your Loyalty Book is ready', html, text);
}

export async function sendPurchaseProgressEmail(params: {
  to: string;
  customerName: string;
  productName: string;
  quantity: number;
  unit: string;
  totalAmount: number;
  newCount: number;
  cycleNumber: number;
  stampAwarded: boolean;
  dailyLimitReached: boolean;
  maxStampsPerDay: number;
  maxGapDays: number;
  nextTier: LoyaltyTier | null;
  unlockedRewards: { reward_name: string; target_count: number }[];
  portalUrl: string;
}) {
  const {
    to,
    customerName,
    productName,
    quantity,
    unit,
    totalAmount,
    newCount,
    stampAwarded,
    dailyLimitReached,
    maxStampsPerDay,
    maxGapDays,
    nextTier,
    unlockedRewards,
    portalUrl,
  } = params;

  const remaining = nextTier ? Math.max(0, nextTier.target_count - newCount) : 0;
  const unlockBanner = unlockedRewards.length
    ? `<div style="background:#e7f6ec;border:1px solid #9bd4af;border-radius:10px;padding:16px;margin:16px 0">
        <div style="font-size:16px;font-weight:bold;color:#14532d">🎉 New Gift Unlocked!</div>
        <ul style="margin:8px 0 0;padding-left:18px;font-size:14px">
          ${unlockedRewards.map((r) => `<li><b>${esc(r.reward_name)}</b> (reached ${r.target_count} purchases)</li>`).join('')}
        </ul>
        <p style="margin:8px 0 0;font-size:13px;color:#166534">Show your Customer QR at AgroCrest Farm to collect your gift.</p>
      </div>`
    : '';

  const limitNote = dailyLimitReached
    ? `<p style="background:#fef3c7;border:1px solid #f59e0b;border-radius:8px;padding:12px;font-size:13px;color:#92400e">Your sale was recorded! Note: the daily loyalty stamp limit (${maxStampsPerDay} per day) was already reached today, so your streak timer was refreshed without adding an extra stamp.</p>`
    : '';

  const progressBox = nextTier
    ? `<div style="background:#f1f6f3;border-radius:10px;padding:16px;margin:16px 0">
        <div style="font-size:13px;color:#5b7064;text-transform:uppercase">Current Progress</div>
        <div style="font-size:28px;font-weight:bold;color:#173e2a;margin:4px 0">${newCount} / ${nextTier.target_count}</div>
        <div style="font-size:14px">Next gift: <b>${esc(nextTier.reward_name)}</b> — ${remaining === 0 ? 'Unlocked!' : `${remaining} more qualifying purchase${remaining === 1 ? '' : 's'} to unlock`}</div>
      </div>`
    : `<div style="background:#f1f6f3;border-radius:10px;padding:16px;margin:16px 0">
        <div style="font-size:13px;color:#5b7064;text-transform:uppercase">Current Progress</div>
        <div style="font-size:28px;font-weight:bold;color:#173e2a;margin:4px 0">${newCount} stamps</div>
        <div style="font-size:14px">You have reached all active milestones in this cycle!</div>
      </div>`;

  const subject = unlockedRewards.length
    ? `🎉 Gift unlocked: ${unlockedRewards[0].reward_name} · AgroCrest Rewards`
    : `Purchase recorded (${newCount}${nextTier ? `/${nextTier.target_count}` : ''}) · AgroCrest Rewards`;

  const html = loyaltyLayout(
    stampAwarded ? 'Purchase stamped on your Loyalty Book' : 'Purchase recorded on your account',
    `Streak active · ${maxGapDays}-day window`,
    `<p style="font-size:15px;line-height:1.6;margin-top:0">Hello <b>${esc(customerName)}</b>,</p>
    <p style="font-size:15px;line-height:1.6">Thank you for your purchase: <b>${quantity} ${esc(unit)} of ${esc(productName)}</b> (${fmtCurrency(totalAmount)}).</p>
    ${limitNote}
    ${unlockBanner}
    ${progressBox}
    <p style="font-size:13px;color:#5b7064">Keep your streak going by making your next purchase within <b>${maxGapDays} day(s)</b>.</p>
    <p style="margin:20px 0"><a href="${esc(portalUrl)}" style="background:#173e2a;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">View My Loyalty Book</a></p>`,
  );

  const text = `Hello ${customerName}, your purchase of ${quantity} ${unit} of ${productName} (${fmtCurrency(totalAmount)}) was recorded. Current progress: ${newCount}${nextTier ? `/${nextTier.target_count} (${nextTier.reward_name})` : ' stamps'}. View your Loyalty Book: ${portalUrl}`;
  await sendSmtp(to, subject, html, text);
}

export async function sendStreakWarningEmail(params: {
  to: string;
  customerName: string;
  currentCount: number;
  daysLeft: number;
  nextTier: LoyaltyTier | null;
  portalUrl: string;
}) {
  const { to, customerName, currentCount, daysLeft, nextTier, portalUrl } = params;
  const urgency = daysLeft <= 0 ? 'Today is your last day' : `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`;
  const nextInfo = nextTier
    ? `You are at <b>${currentCount} / ${nextTier.target_count}</b> toward <b>${esc(nextTier.reward_name)}</b>.`
    : `You currently have <b>${currentCount} qualifying purchase(s)</b> on your active streak.`;

  const html = loyaltyLayout(
    'Your AgroCrest streak is about to expire!',
    urgency,
    `<p style="font-size:15px;line-height:1.6;margin-top:0">Hello <b>${esc(customerName)}</b>,</p>
    <p style="font-size:15px;line-height:1.6">${nextInfo}</p>
    <div style="background:#fef3c7;border:1px solid #f59e0b;border-radius:10px;padding:16px;margin:16px 0">
      <div style="font-weight:bold;color:#92400e">⏰ ${esc(urgency)} to keep your streak alive!</div>
      <p style="margin:6px 0 0;font-size:14px;color:#78350f">Visit AgroCrest Farm or place an order and scan your Customer QR before your streak resets.</p>
    </div>
    <p style="margin:20px 0"><a href="${esc(portalUrl)}" style="background:#173e2a;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">Open My Customer QR</a></p>`,
  );

  const text = `Hello ${customerName}, ${urgency} to keep your AgroCrest Rewards streak (${currentCount} stamps) alive! Open your QR: ${portalUrl}`;
  await sendSmtp(to, `⏰ ${urgency} — Keep your AgroCrest Rewards streak alive`, html, text);
}
