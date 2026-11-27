const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/** UTC midnight of the last day of YYYY-MM (when the end-of-month report window opens). */
export function reportWindowStart(reportMonth: string): Date {
  if (!MONTH_RE.test(reportMonth)) throw new Error(`Invalid report month: ${reportMonth}`);
  const [y, m] = reportMonth.split('-').map(Number);
  // Day 0 of month m (0-indexed next month) is the last day of month m (1-indexed)
  return new Date(Date.UTC(y, m, 0, 0, 0, 0, 0));
}

/** Returns YYYY-MM of the report currently required for a manager, or null if none is due yet. */
export function requiredReportMonth(onboardedAt: string, now: Date = new Date()): string | null {
  const onboardMs = Date.parse(onboardedAt);
  if (!Number.isFinite(onboardMs)) return null;

  const y = now.getUTCFullYear();
  const m = now.getUTCMonth(); // 0-indexed
  const d = now.getUTCDate();
  const lastDayOfCurrentMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

  if (d === lastDayOfCurrentMonth) {
    const windowStart = Date.UTC(y, m, d, 0, 0, 0, 0);
    if (onboardMs < windowStart) {
      return `${y}-${String(m + 1).padStart(2, '0')}`;
    }
    return null;
  }

  // Otherwise check previous calendar month
  const prevLastDay = new Date(Date.UTC(y, m, 0, 0, 0, 0, 0));
  if (onboardMs < prevLastDay.getTime()) {
    const py = prevLastDay.getUTCFullYear();
    const pm = prevLastDay.getUTCMonth() + 1;
    return `${py}-${String(pm).padStart(2, '0')}`;
  }

  return null;
}

/** 5-day grace deadline from end-of-month window start (or from admin resume timestamp if later). */
export function reportDeadline(reportMonth: string, resumedAt?: string | null): Date {
  const startMs = reportWindowStart(reportMonth).getTime();
  const resumeMs = resumedAt ? Date.parse(resumedAt) : Number.NaN;
  const effectiveStart = Number.isFinite(resumeMs) && resumeMs > startMs ? resumeMs : startMs;
  return new Date(effectiveStart + 5 * DAY_MS);
}

export function isReportPastDeadline(reportMonth: string, now: Date = new Date(), resumedAt?: string | null): boolean {
  return now.getTime() >= reportDeadline(reportMonth, resumedAt).getTime();
}

export function daysRemainingForReport(reportMonth: string, now: Date = new Date(), resumedAt?: string | null): number {
  const diff = reportDeadline(reportMonth, resumedAt).getTime() - now.getTime();
  if (diff <= 0) return 0;
  return Math.ceil(diff / DAY_MS);
}

export function formatReportMonth(reportMonth: string): string {
  if (!MONTH_RE.test(reportMonth)) return reportMonth;
  const [y, m] = reportMonth.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function currentCalendarMonth(now: Date = new Date()): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function computeEggValueForPrice(crates: number, pieces: number, pricePerCrate: number): number {
  const totalPieces = Number(crates || 0) * 30 + Number(pieces || 0);
  return Number(((totalPieces / 30) * Number(pricePerCrate)).toFixed(2));
}