import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { sendSmtp } from '../_shared/smtp.ts';
import { authenticateCronRequest } from '../_shared/cron-auth.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const MAX_PDF_BYTES = 10 * 1024 * 1024;

const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

const ngn = (n: unknown) => `&#8358;${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const ngnPlain = (n: unknown) => `NGN ${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

function daysInMonth(reportMonth: string): number {
  const [y, m] = reportMonth.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function prepReminderMonth(onboardedAt: string, now: Date): string | null {
  const onboardMs = Date.parse(onboardedAt);
  if (!Number.isFinite(onboardMs)) return null;
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const d = now.getUTCDate();
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  if (d !== lastDay - 1) return null;
  const prepStart = Date.UTC(y, m, d, 0, 0, 0, 0);
  return onboardMs < prepStart ? `${y}-${String(m + 1).padStart(2, '0')}` : null;
}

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
  const days = daysInMonth(reportMonth);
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
    <p>It is the end of <b>${esc(monthLabel)} (${days} days)</b>. Please submit your monthly report <b>tonight (month-end night)</b> once the day's final crates produced and sales are tallied.</p>
    <div style="background:#f4f8f5;border:1px solid #dce7df;border-radius:8px;padding:16px;margin:16px 0">
      <p style="margin:0 0 8px;font-weight:bold;color:#1f5130">Required report fields:</p>
      <ul style="margin:0;padding-left:20px">
        <li>Number of crates produced up to the end of the day</li>
        <li>Total sales in the last ${days} days (optional breakdown: egg sales by price per crate + separate chicken/other sales matching total sales)</li>
        <li>Total expenses (optional breakdown: Feed, Transportation, Salary, Labour, Miscellaneous matching total expenses)</li>
        <li>Expected profit</li>
        <li>Observations and additional notes</li>
      </ul>
      <p style="margin:12px 0 4px;font-weight:bold;color:#1f5130">Optional attachments:</p>
      <ul style="margin:0;padding-left:20px">
        <li>Up to <b>6 images</b> of your written report pages or farm photos</li>
        <li>A voice recording to explain your report better</li>
      </ul>
    </div>
    <p style="font-size:14px">Once submitted, a neat <b>PDF report</b> will be generated automatically and emailed to both you and the admin.</p>
    <p style="background:#fff8e6;border-left:4px solid #d97706;padding:12px 14px;border-radius:4px;font-size:14px">
      <b>Important:</b> Submitting this report is mandatory. Your dashboard will prompt you until it is submitted, and access is automatically paused if not completed within <b>5 days</b> (by ${esc(deadline)}).
    </p>
    <p style="margin:22px 0"><a href="https://agrocrestfarm.app/dashboard/manager/reports" style="display:inline-block;background:#1f5130;color:#ffffff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">Submit Monthly Report</a></p>`
  );
  const text = `Hello ${managerName}, your Agrocrest Farm monthly report for ${monthLabel} (${days} days) is due tonight (month-end night). Required: crates produced up to end of day, total sales (last ${days} days), total expenses, expected profit, observations, and additional notes. Optional: sales breakdown (egg tiers + chicken/other matching total sales), expense breakdown (feed, transportation, salary, labour, miscellaneous matching total expenses), up to 6 written-page/farm images, and a voice note. Submit at https://agrocrestfarm.app/dashboard/manager/reports. Access pauses if not submitted within 5 days (by ${deadline}).`;
  return { subject, html, text };
}

function buildPrepReminderEmail(managerName: string, reportMonth: string, isTest: boolean) {
  const monthLabel = formatMonthLabel(reportMonth);
  const days = daysInMonth(reportMonth);
  const monthEndDate = reportWindowStart(reportMonth).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const subject = `${isTest ? '[TEST] ' : ''}Prepare Your ${monthLabel} Report — Due Tomorrow Night | Agrocrest Farm`;
  const html = emailFrame(
    `Prepare your ${monthLabel} monthly report`,
    '1-Day Advance Notice',
    `<p style="margin-top:0">Hello <b>${esc(managerName)}</b>,</p>
    <p>Tomorrow (<b>${esc(monthEndDate)}</b>) is the final day of <b>${esc(monthLabel)} (${days} days)</b>. Please begin preparing your report now so you can submit it cleanly on the <b>night of month end</b> once the day's final crates and sales are counted.</p>
    <div style="background:#f4f8f5;border:1px solid #dce7df;border-radius:8px;padding:16px;margin:16px 0">
      <p style="margin:0 0 8px;font-weight:bold;color:#1f5130">Report Format to Prepare (all core fields are required):</p>
      <ol style="margin:0;padding-left:20px;line-height:1.7">
        <li><b>Number of crates produced</b> up to the end of month-end day</li>
        <li><b>Total sales in the last ${days} days</b>
          <div style="font-size:13px;color:#4b5d51">Optional breakdown (must match Total Sales): Egg sales by price tier (e.g. 100 crates @ &#8358;4,900 + 400 crates @ &#8358;5,000) and separate Chicken / other market sales.</div>
        </li>
        <li><b>Total expenses</b>
          <div style="font-size:13px;color:#4b5d51">Optional breakdown (must match Total Expenses): Feed, Transportation, Salary, Labour, and Other / Miscellaneous.</div>
        </li>
        <li><b>Expected profit</b></li>
        <li><b>Observations</b> (required)</li>
        <li><b>Additional notes</b> (required)</li>
      </ol>
      <p style="margin:12px 0 4px;font-weight:bold;color:#1f5130">Supporting Media (optional):</p>
      <ul style="margin:0;padding-left:20px;line-height:1.7">
        <li><b>Written report pages / farm photos:</b> prepare clear photos (up to <b>6 images</b>)</li>
        <li><b>Voice recording:</b> optionally record or upload a voice note to explain your report better</li>
      </ul>
    </div>
    <p style="font-size:14px">Once submitted tomorrow night, Agrocrest Farm will generate a neat <b>PDF report</b> and email a copy to both you and the admin.</p>
    <p style="margin:22px 0"><a href="https://agrocrestfarm.app/dashboard/manager/reports" style="display:inline-block;background:#1f5130;color:#ffffff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">Open Monthly Reports</a></p>`
  );
  const text = `Hello ${managerName}, tomorrow (${monthEndDate}) is the end of ${monthLabel} (${days} days). Please prepare your monthly report to submit on the night of month end.\n\nRequired format:\n1. Crates produced up to end of day\n2. Total sales in the last ${days} days (optional breakdown: egg sales by price tier + separate chicken/other sales matching total sales)\n3. Total expenses (optional breakdown: feed, transportation, salary, labour, miscellaneous matching total expenses)\n4. Expected profit\n5. Observations\n6. Additional notes\n\nOptional attachments: up to 6 images of written pages/farm photos, and a voice note to explain better.\nSubmit at https://agrocrestfarm.app/dashboard/manager/reports.`;
  return { subject, html, text };
}

function buildReportSubmittedEmail(
  recipientKind: 'admin' | 'manager',
  managerName: string,
  report: Record<string, unknown>
) {
  const reportMonth = String(report.report_month || '');
  const monthLabel = formatMonthLabel(reportMonth);
  const days = Number(report.period_days || daysInMonth(reportMonth));
  const imgCount = Array.isArray(report.image_paths) ? report.image_paths.length : 0;
  const hasVoice = Boolean(report.voice_note_path);
  const obs = String(report.observations || report.summary || '').trim();
  const previewObs = obs.length > 360 ? `${obs.slice(0, 360)}…` : obs;

  const isAdmin = recipientKind === 'admin';
  const subject = isAdmin
    ? `Monthly Report Submitted — ${managerName} (${monthLabel}) | Agrocrest Farm`
    : `Your ${monthLabel} Monthly Report PDF — Agrocrest Farm`;

  const html = emailFrame(
    isAdmin ? `${managerName} submitted ${monthLabel} report` : `Your ${monthLabel} report has been submitted`,
    isAdmin ? 'Admin Notification' : 'Report Confirmation',
    `<p style="margin-top:0">${isAdmin ? 'Hello Admin,' : `Hello <b>${esc(managerName)}</b>,`}</p>
    <p>${
      isAdmin
        ? `<b>${esc(managerName)}</b> has submitted their <b>${esc(monthLabel)} (${days} days)</b> monthly report. The full neat PDF report is attached to this email and is also available on your dashboard.`
        : `Thank you for submitting your <b>${esc(monthLabel)} (${days} days)</b> monthly report. Your neat PDF copy is attached for your records and has also been sent to the farm admin.`
    }</p>
    <table style="width:100%;border-collapse:collapse;background:#f4f8f5;border:1px solid #dce7df;border-radius:8px;margin:16px 0;font-size:14px">
      <tr><td style="padding:10px 14px;color:#657a6b">Crates produced</td><td style="padding:10px 14px;font-weight:bold;text-align:right">${esc(Number(report.crates_produced || 0).toLocaleString())} crates</td></tr>
      <tr><td style="padding:10px 14px;color:#657a6b">Total sales (${days} days)</td><td style="padding:10px 14px;font-weight:bold;text-align:right">${ngn(report.total_sales)}</td></tr>
      <tr><td style="padding:10px 14px;color:#657a6b">Total expenses</td><td style="padding:10px 14px;font-weight:bold;text-align:right">${ngn(report.total_expenses)}</td></tr>
      <tr><td style="padding:10px 14px;color:#1f5130;font-weight:bold;border-top:1px solid #dce7df">Expected profit</td><td style="padding:10px 14px;color:#1f5130;font-weight:bold;text-align:right;border-top:1px solid #dce7df">${ngn(report.expected_profit)}</td></tr>
    </table>
    ${previewObs ? `<p style="font-size:14px"><b>Observations:</b> ${esc(previewObs)}</p>` : ''}
    <p style="font-size:13px;color:#4b5d51">Attachments in dashboard: ${imgCount} image${imgCount === 1 ? '' : 's'}${hasVoice ? ' · Voice note included (listen in dashboard)' : ''}.</p>
    <p style="margin:22px 0"><a href="${isAdmin ? 'https://agrocrestfarm.app/dashboard' : 'https://agrocrestfarm.app/dashboard/manager/reports'}" style="display:inline-block;background:#1f5130;color:#ffffff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">${isAdmin ? 'View Report on Dashboard' : 'View Your Reports'}</a></p>`
  );

  const text = `${isAdmin ? `${managerName} submitted` : 'You submitted'} the ${monthLabel} (${days} days) monthly report.\nCrates produced: ${Number(report.crates_produced || 0)}\nTotal sales: ${ngnPlain(report.total_sales)}\nTotal expenses: ${ngnPlain(report.total_expenses)}\nExpected profit: ${ngnPlain(report.expected_profit)}\nThe full PDF report is attached.`;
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
  template: z.enum(['prep_reminder', 'monthly_reminder', 'auto_pause_admin']),
  to: z.string().trim().email().max(254).optional(),
  managerName: z.string().trim().min(1).max(120).optional(),
  reportMonth: z.string().regex(MONTH_RE).optional(),
});

const notifySubmittedSchema = z.object({
  action: z.literal('notify_submitted'),
  reportMonth: z.string().regex(MONTH_RE),
  managerId: z.string().uuid().optional(),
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

    const getAuthUser = async () => {
      const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      if (!token) return null;
      const { data: auth, error } = await db.auth.getUser(token);
      return error || !auth.user ? null : auth.user;
    };

    const verifyAdmin = async () => {
      const user = await getAuthUser();
      if (!user) return null;
      const { data: role } = await db
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .eq('role', 'admin')
        .maybeSingle();
      return role ? user : null;
    };

    const getAdminRecipients = async () => {
      const adminRecipients = new Set<string>();
      const envAdmin = Deno.env.get('GMAIL_RECEIVER') || Deno.env.get('GMAIL_USER');
      if (envAdmin && envAdmin.includes('@')) adminRecipients.add(envAdmin.trim().toLowerCase());
      const { data: adminRoles } = await db.from('user_roles').select('user_id').eq('role', 'admin');
      if (adminRoles?.length) {
        const { data: adminProfiles } = await db
          .from('profiles')
          .select('email')
          .in('id', adminRoles.map((r: { user_id: string }) => r.user_id));
        for (const p of adminProfiles || []) {
          if (typeof p.email === 'string' && p.email.includes('@')) {
            adminRecipients.add(p.email.trim().toLowerCase());
          }
        }
      }
      return adminRecipients;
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
        parsed.data.template === 'prep_reminder'
          ? buildPrepReminderEmail(managerName, reportMonth, true)
          : parsed.data.template === 'monthly_reminder'
            ? buildManagerReminderEmail(managerName, reportMonth, true)
            : buildAdminAutoPauseEmail(managerName, 'manager@agrocrestfarm.app', reportMonth, true);

      await sendSmtp(recipient, mail.subject, mail.html, mail.text);
      return json({ success: true, sent_to: recipient, subject: mail.subject });
    }

    if (action === 'notify_submitted') {
      const authUser = await getAuthUser();
      if (!authUser) return json({ error: 'Authentication required' }, 401);
      const parsed = notifySubmittedSchema.safeParse(rawBody);
      if (!parsed.success) return json({ error: 'Valid reportMonth is required' }, 400);

      const { data: roles } = await db.from('user_roles').select('role').eq('user_id', authUser.id);
      const roleSet = new Set((roles || []).map((r: { role: string }) => r.role));
      const isAdmin = roleSet.has('admin');
      const targetManagerId = isAdmin && parsed.data.managerId ? parsed.data.managerId : authUser.id;
      if (!isAdmin && (!roleSet.has('farm_manager') || targetManagerId !== authUser.id)) {
        return json({ error: 'Forbidden' }, 403);
      }

      const { data: report, error: repErr } = await db
        .from('farm_manager_reports')
        .select('*')
        .eq('manager_id', targetManagerId)
        .eq('report_month', parsed.data.reportMonth)
        .maybeSingle();
      if (repErr || !report) return json({ error: 'Submitted report not found' }, 404);
      if (!report.pdf_path) return json({ error: 'Report PDF has not been uploaded yet' }, 400);

      const expectedPrefix = `reports/${targetManagerId}/`;
      if (!String(report.pdf_path).startsWith(expectedPrefix)) {
        return json({ error: 'Invalid report PDF path' }, 400);
      }

      const { data: pdfFile, error: dlErr } = await db.storage.from('manager-media').download(report.pdf_path);
      if (dlErr || !pdfFile) return json({ error: 'Unable to load generated PDF' }, 500);
      const pdfBytes = new Uint8Array(await pdfFile.arrayBuffer());
      if (pdfBytes.length === 0 || pdfBytes.length > MAX_PDF_BYTES) {
        return json({ error: 'Invalid PDF size' }, 400);
      }
      const header = new TextDecoder().decode(pdfBytes.subarray(0, 5));
      if (header !== '%PDF-') return json({ error: 'Stored file is not a valid PDF' }, 400);

      const { data: mgrProfile } = await db
        .from('profiles')
        .select('name, email')
        .eq('id', targetManagerId)
        .maybeSingle();
      const managerName = mgrProfile?.name || 'Farm Manager';
      const managerEmail = typeof mgrProfile?.email === 'string' && mgrProfile.email.includes('@')
        ? mgrProfile.email.trim().toLowerCase()
        : '';
      const safeSlug = managerName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'manager';
      const attachment = {
        filename: `agrocrest-monthly-report-${parsed.data.reportMonth}-${safeSlug}.pdf`,
        content: pdfBytes,
        contentType: 'application/pdf',
      };

      const adminRecipients = await getAdminRecipients();
      const emailed: string[] = [];

      if (adminRecipients.size > 0) {
        const adminMail = buildReportSubmittedEmail('admin', managerName, report);
        for (const adminEmail of adminRecipients) {
          try {
            await sendSmtp(adminEmail, adminMail.subject, adminMail.html, adminMail.text, [attachment]);
            emailed.push(adminEmail);
          } catch (err) {
            console.warn('Admin report PDF email failed', adminEmail, err);
          }
        }
      }

      if (managerEmail) {
        const mgrMail = buildReportSubmittedEmail('manager', managerName, report);
        try {
          await sendSmtp(managerEmail, mgrMail.subject, mgrMail.html, mgrMail.text, [attachment]);
          emailed.push(managerEmail);
        } catch (err) {
          console.warn('Manager report PDF email failed', managerEmail, err);
        }
      }

      if (emailed.length > 0) {
        await db
          .from('farm_manager_reports')
          .update({ pdf_emailed_at: new Date().toISOString() })
          .eq('id', report.id);
      }

      return json({ success: emailed.length > 0, sent_to: emailed });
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

    const adminRecipients = await getAdminRecipients();

    let prepRemindersSent = 0;
    let remindersSent = 0;
    let autoPaused = 0;

    for (const m of managers || []) {
      const profile = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
      const managerName = profile?.name || 'Farm Manager';
      const managerEmail = profile?.email ? String(profile.email).trim() : '';

      // 1) Day-before month-end advance preparation notice with report format
      const prepMonth = prepReminderMonth(m.onboarded_at, now);
      if (prepMonth && managerEmail) {
        const [{ data: existingPrepReport }, { data: prepRec }] = await Promise.all([
          db.from('farm_manager_reports').select('id').eq('manager_id', m.profile_id).eq('report_month', prepMonth).maybeSingle(),
          db.from('farm_manager_report_reminders').select('*').eq('manager_id', m.profile_id).eq('report_month', prepMonth).maybeSingle(),
        ]);
        if (!existingPrepReport && !prepRec?.prep_reminder_sent_at) {
          try {
            const prepMail = buildPrepReminderEmail(managerName, prepMonth, false);
            await sendSmtp(managerEmail, prepMail.subject, prepMail.html, prepMail.text);
            prepRemindersSent += 1;
            await db.from('farm_manager_report_reminders').upsert({
              manager_id: m.profile_id,
              report_month: prepMonth,
              prep_reminder_sent_at: now.toISOString(),
            });
          } catch (err) {
            console.warn('Manager prep reminder failed', m.profile_id, err);
          }
        }
      }

      // 2) Month-end due reminder & 5-day auto-pause enforcement
      const dueMonth = requiredReportMonth(m.onboarded_at, now);
      if (!dueMonth) continue;

      const { data: existingReport } = await db
        .from('farm_manager_reports')
        .select('id')
        .eq('manager_id', m.profile_id)
        .eq('report_month', dueMonth)
        .maybeSingle();
      if (existingReport) continue;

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
            prep_reminder_sent_at: reminder?.prep_reminder_sent_at || null,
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
          prep_reminder_sent_at: reminder?.prep_reminder_sent_at || null,
          reminder_sent_at: reminder?.reminder_sent_at || now.toISOString(),
          auto_paused_at: now.toISOString(),
          admin_notified_at: now.toISOString(),
        });
      }
    }

    return json({
      success: true,
      checked: (managers || []).length,
      prep_reminders_sent: prepRemindersSent,
      reminders_sent: remindersSent,
      auto_paused: autoPaused,
    });
  } catch (e) {
    console.error('manager-monthly-report error:', e);
    return json({ error: e instanceof Error ? e.message : 'Unable to process monthly report check' }, 500);
  }
});