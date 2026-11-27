import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { sendSmtp } from '../_shared/smtp.ts';
import { authenticateCronRequest } from '../_shared/cron-auth.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

function reportWindowStart(reportMonth: string): Date {
  const [y, m] = reportMonth.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0, 0, 0, 0, 0));
}

function requiredReportMonth(onboardedAt: string, now: Date): string | null {
  const onboardMs = Date.parse(onboardedAt);
  if (!Number.isFinite(onboardMs)) return null;
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const d = now.getUTCDate();
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  if (d === lastDay) {
    const start = Date.UTC(y, m, d, 0, 0, 0, 0);
    return onboardMs < start ? `${y}-${String(m + 1).padStart(2, '0')}` : null;
  }
  const prevLast = new Date(Date.UTC(y, m, 0, 0, 0, 0, 0));
  if (onboardMs < prevLast.getTime()) {
    return `${prevLast.getUTCFullYear()}-${String(prevLast.getUTCMonth() + 1).padStart(2, '0')}`;
  }
  return null;
}

function formatMonthLabel(reportMonth: string): string {
  const [y, m] = reportMonth.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function emailFrame(title: string, badge: string, bodyHtml: string) {
  return `<!doctype html><html><body style="margin:0;background:#f4f7f5;font-family:Arial,Helvetica,sans-serif;color:#1d2b22">
  <div style="max-width:600px;margin:0 auto;padding:24px 16px">
    <div style="background:#1f5130;border-radius:12px 12px 0 0;padding:24px;color:#ffffff">
      <div style="font-size:12px;letter-spacing:1.8px;text-transform:uppercase;opacity:.85">Agrocrest Farm · ${esc(badge)}</div>
      <h1 style="font-size:22px;margin:8px 0 0;line-height:1.3">${esc(title)}</h1>
    </div>
    <div style="background:#ffffff;border:1px solid #dce7df;border-top:0;border-radius:0 0 12px 12px;padding:24px;line-height:1.6;font-size:15px">
      ${bodyHtml}
      <p style="font-size:12px;color:#657a6b;margin-top:28px;border-top:1px solid #e3ebe5;padding-top:14px">
        This is an automated message from Agrocrest Farm.
      </p>
    </div>
  </div></body></html>`;
}

function buildManagerReminderEmail(managerName: string, reportMonth: string, isTest: boolean) {
  const monthLabel = formatMonthLabel(reportMonth);
  const deadline = new Date(reportWindowStart(reportMonth).getTime() + 5 * DAY_MS).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const subject = `${isTest ? '[TEST] ' : ''}Monthly Report Due — ${monthLabel} | Agrocrest Farm`;
  const html = emailFrame(
    `Your ${monthLabel} report is due`,
    'Monthly Manager Report',
    `<p style="margin-top:0">Hello <b>${esc(managerName)}</b>,</p>
    <p>It is the end of <b>${esc(monthLabel)}</b>. Please sign in to your Agrocrest Farm Manager dashboard to submit your monthly report.</p>
    <div style="background:#f4f8f5;border:1px solid #dce7df;border-radius:8px;padding:16px;margin:16px 0">
      <p style="margin:0 0 8px;font-weight:bold;color:#1f5130">What you can include in your report:</p>
      <ul style="margin:0;padding-left:20px">
        <li>Written summary of farm activities, observations, and challenges</li>
        <li>Photos taken on the farm</li>
        <li>A recorded or uploaded voice note for the admin</li>
      </ul>
    </div>
    <p style="background:#fff8e6;border-left:4px solid #d97706;padding:12px 14px;border-radius:4px;font-size:14px">
      <b>Important:</b> Submitting this report is mandatory. Your dashboard will prompt you until it is submitted, and access is automatically paused if not completed within <b>5 days</b> (by ${esc(deadline)}).
    </p>
    <p style="margin:22px 0"><a href="https://agrocrestfarm.app/dashboard/manager/reports" style="display:inline-block;background:#1f5130;color:#ffffff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">Submit Monthly Report</a></p>`
  );
  const text = `Hello ${managerName}, your Agrocrest Farm monthly report for ${monthLabel} is now due. Please sign in at https://agrocrestfarm.app/dashboard/manager/reports to submit your written summary, photos, and voice note. Access is automatically paused if not submitted within 5 days (by ${deadline}).`;
  return { subject, html, text };
}

function buildAdminAutoPauseEmail(managerName: string, managerEmail: string, reportMonth: string, isTest: boolean) {
  const monthLabel = formatMonthLabel(reportMonth);
  const subject = `${isTest ? '[TEST] ' : ''}Manager Access Paused: ${managerName} (${monthLabel} Report Missing)`;
  const html = emailFrame(
    'Farm Manager Access Automatically Paused',
    'Admin Alert',
    `<p style="margin-top:0">Hello Admin,</p>
    <p><b>${esc(managerName)}</b> (${esc(managerEmail)}) did not submit their mandatory <b>${esc(monthLabel)}</b> monthly report within the 5-day grace window.</p>
    <table style="width:100%;border-collapse:collapse;background:#fdf2f2;border:1px solid #f5c2c7;border-radius:8px;margin:16px 0;font-size:14px">
      <tr><td style="padding:10px 14px;color:#657a6b">Manager</td><td style="padding:10px 14px;font-weight:bold">${esc(managerName)}</td></tr>
      <tr><td style="padding:10px 14px;color:#657a6b">Email</td><td style="padding:10px 14px">${esc(managerEmail)}</td></tr>
      <tr><td style="padding:10px 14px;color:#657a6b">Missing report</td><td style="padding:10px 14px">${esc(monthLabel)}</td></tr>
      <tr><td style="padding:10px 14px;color:#657a6b">Status</td><td style="padding:10px 14px;color:#b91c1c;font-weight:bold">Paused automatically</td></tr>
    </table>
    <p>You can review their details and resume their access anytime under <b>People → Farm Managers</b>.</p>
    <p style="margin:22px 0"><a href="https://agrocrestfarm.app/dashboard" style="display:inline-block;background:#1f5130;color:#ffffff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">Open Farm Managers</a></p>`
  );
  const text = `Farm manager ${managerName} (${managerEmail}) did not submit their ${monthLabel} monthly report within 5 days. Their access has been automatically paused. Review or resume access under People -> Farm Managers at https://agrocrestfarm.app/dashboard.`;
  return { subject, html, text };
}

const testSchema = z.object({
  action: z.literal('test_email'),
  template: z.enum(['monthly_reminder', 'auto_pause_admin']),
  to: z.string().trim().email().max(254).optional(),
  managerName: z.string().trim().min(1).max(120).optional(),
  reportMonth: z.string().regex(MONTH_RE).optional(),
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) return json({ error: 'Service unavailable' }, 503);
    const db = createClient(url, key, { auth: { persistSession: false } });

    const rawBody = await req.json().catch(() => ({}));
    const action = typeof rawBody?.action === 'string' ? rawBody.action : 'run_scheduled';

    const verifyAdmin = async () => {
      const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      if (!token) return null;
      const { data: auth, error } = await db.auth.getUser(token);
      if (error || !auth.user) return null;
      const { data: role } = await db
        .from('user_roles')
        .select('role')
        .eq('user_id', auth.user.id)
        .eq('role', 'admin')
        .maybeSingle();
      return role ? auth.user : null;
    };

    if (action === 'test_email') {
      const adminUser = await verifyAdmin();
      if (!adminUser) return json({ error: 'Admin access required' }, 403);
      const parsed = testSchema.safeParse(rawBody);
      if (!parsed.success) return json({ error: 'Enter a valid recipient email and template choice' }, 400);

      const now = new Date();
      const defaultMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
      const reportMonth = parsed.data.reportMonth || defaultMonth;
      const managerName = parsed.data.managerName || 'Sample Farm Manager';
      const recipient =
        parsed.data.to || adminUser.email || Deno.env.get('GMAIL_RECEIVER') || Deno.env.get('GMAIL_USER') || '';
      if (!recipient) return json({ error: 'Provide a recipient email address' }, 400);

      const mail =
        parsed.data.template === 'monthly_reminder'
          ? buildManagerReminderEmail(managerName, reportMonth, true)
          : buildAdminAutoPauseEmail(managerName, 'manager@agrocrestfarm.app', reportMonth, true);

      await sendSmtp(recipient, mail.subject, mail.html, mail.text);
      return json({ success: true, sent_to: recipient, subject: mail.subject });
    }

    // Scheduled or manual admin run
    const cronErr = authenticateCronRequest(req);
    if (cronErr !== null) {
      const adminUser = await verifyAdmin();
      if (!adminUser) return cronErr;
    }

    const now = new Date();
    const { data: managers, error: mgrErr } = await db
      .from('farm_managers')
      .select('profile_id, onboarded_at, active, resumed_at, profiles!farm_managers_profile_id_fkey(name, email)')
      .eq('active', true);
    if (mgrErr) throw mgrErr;

    const adminRecipients = new Set<string>();
    const envAdmin = Deno.env.get('GMAIL_RECEIVER') || Deno.env.get('GMAIL_USER');
    if (envAdmin) adminRecipients.add(envAdmin.toLowerCase());
    const { data: adminRoles } = await db.from('user_roles').select('user_id').eq('role', 'admin');
    if (adminRoles?.length) {
      const { data: adminProfiles } = await db
        .from('profiles')
        .select('email')
        .in('id', adminRoles.map((r: { user_id: string }) => r.user_id));
      for (const p of adminProfiles || []) {
        if (p.email) adminRecipients.add(String(p.email).toLowerCase());
      }
    }

    let remindersSent = 0;
    let autoPaused = 0;

    for (const m of managers || []) {
      const dueMonth = requiredReportMonth(m.onboarded_at, now);
      if (!dueMonth) continue;

      const { data: existingReport } = await db
        .from('farm_manager_reports')
        .select('id')
        .eq('manager_id', m.profile_id)
        .eq('report_month', dueMonth)
        .maybeSingle();
      if (existingReport) continue;

      const profile = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
      const managerName = profile?.name || 'Farm Manager';
      const managerEmail = profile?.email ? String(profile.email).trim() : '';

      const { data: reminder } = await db
        .from('farm_manager_report_reminders')
        .select('*')
        .eq('manager_id', m.profile_id)
        .eq('report_month', dueMonth)
        .maybeSingle();

      if (!reminder?.reminder_sent_at && managerEmail) {
        try {
          const mail = buildManagerReminderEmail(managerName, dueMonth, false);
          await sendSmtp(managerEmail, mail.subject, mail.html, mail.text);
          remindersSent += 1;
          await db.from('farm_manager_report_reminders').upsert({
            manager_id: m.profile_id,
            report_month: dueMonth,
            reminder_sent_at: now.toISOString(),
          });
        } catch (err) {
          console.warn('Manager monthly reminder failed', m.profile_id, err);
        }
      }

      const startMs = reportWindowStart(dueMonth).getTime();
      const resumeMs = m.resumed_at ? Date.parse(m.resumed_at) : Number.NaN;
      const effectiveStart = Number.isFinite(resumeMs) && resumeMs > startMs ? resumeMs : startMs;
      const deadlineMs = effectiveStart + 5 * DAY_MS;

      if (now.getTime() >= deadlineMs) {
        const monthLabel = formatMonthLabel(dueMonth);
        await db
          .from('farm_managers')
          .update({
            active: false,
            paused_at: now.toISOString(),
            pause_reason: `Monthly report for ${monthLabel} was not submitted within 5 days`,
            auto_paused_for_month: dueMonth,
          })
          .eq('profile_id', m.profile_id);
        autoPaused += 1;

        if (adminRecipients.size > 0) {
          const alertMail = buildAdminAutoPauseEmail(managerName, managerEmail || 'No email', dueMonth, false);
          for (const adminEmail of adminRecipients) {
            try {
              await sendSmtp(adminEmail, alertMail.subject, alertMail.html, alertMail.text);
            } catch (err) {
              console.warn('Admin auto-pause alert failed', adminEmail, err);
            }
          }
        }

        await db.from('farm_manager_report_reminders').upsert({
          manager_id: m.profile_id,
          report_month: dueMonth,
          reminder_sent_at: reminder?.reminder_sent_at || now.toISOString(),
          auto_paused_at: now.toISOString(),
          admin_notified_at: now.toISOString(),
        });
      }
    }

    return json({ success: true, checked: (managers || []).length, reminders_sent: remindersSent, auto_paused: autoPaused });
  } catch (e) {
    console.error('manager-monthly-report error:', e);
    return json({ error: e instanceof Error ? e.message : 'Unable to process monthly report check' }, 500);
  }
});