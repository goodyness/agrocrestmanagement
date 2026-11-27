const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY_MS = 24 * 60 * 60 * 1000;
const EPSILON = 0.01;

export interface ExpenseBreakdown {
  feed: number;
  transportation: number;
  salary: number;
  labour: number;
  miscellaneous: number;
}

export interface EggSaleTier {
  crates: number;
  price_per_crate: number;
  amount: number;
}

export interface OtherSaleItem {
  category: string;
  description?: string;
  quantity?: number | null;
  unit_price?: number | null;
  amount: number;
}

export interface SalesBreakdown {
  egg_sales: EggSaleTier[];
  other_sales: OtherSaleItem[];
}

export interface ManagerReportRow {
  id: string;
  manager_id?: string;
  report_month: string;
  summary: string;
  image_paths: string[];
  voice_note_path: string | null;
  voice_note_duration_seconds: number | null;
  submitted_at: string;
  period_days?: number | null;
  crates_produced?: number | null;
  total_sales?: number | null;
  total_expenses?: number | null;
  expected_profit?: number | null;
  observations?: string | null;
  additional_notes?: string | null;
  expense_breakdown?: ExpenseBreakdown | null;
  sales_breakdown?: SalesBreakdown | null;
  pdf_path?: string | null;
  pdf_emailed_at?: string | null;
}

export interface StructuredReportInput {
  reportMonth: string;
  cratesProduced: number | string;
  totalSales: number | string;
  totalExpenses: number | string;
  expectedProfit: number | string;
  observations: string;
  additionalNotes: string;
  useExpenseBreakdown: boolean;
  expenseBreakdown?: {
    feed: number | string;
    transportation: number | string;
    salary: number | string;
    labour: number | string;
    miscellaneous: number | string;
  };
  useSalesBreakdown: boolean;
  eggSales?: Array<{ crates: number | string; price_per_crate: number | string }>;
  otherSales?: Array<{
    category: string;
    description?: string;
    quantity?: number | string;
    unit_price?: number | string;
    amount: number | string;
  }>;
}

export interface NormalizedStructuredReport {
  period_days: number;
  crates_produced: number;
  total_sales: number;
  total_expenses: number;
  expected_profit: number;
  observations: string;
  additional_notes: string;
  expense_breakdown: ExpenseBreakdown | null;
  sales_breakdown: SalesBreakdown | null;
}

/** Exact number of calendar days in YYYY-MM (28, 29, 30, or 31). */
export function daysInReportMonth(reportMonth: string): number {
  if (!MONTH_RE.test(reportMonth)) throw new Error(`Invalid report month: ${reportMonth}`);
  const [y, m] = reportMonth.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Returns YYYY-MM when `now` is 1 day before the end of the current month and the manager was onboarded earlier. */
export function prepReminderMonth(onboardedAt: string, now: Date = new Date()): string | null {
  const onboardMs = Date.parse(onboardedAt);
  if (!Number.isFinite(onboardMs)) return null;
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const d = now.getUTCDate();
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  if (d !== lastDay - 1) return null;
  const prepDayStart = Date.UTC(y, m, d, 0, 0, 0, 0);
  if (onboardMs < prepDayStart) {
    return `${y}-${String(m + 1).padStart(2, '0')}`;
  }
  return null;
}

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

const round2 = (n: number) => Math.round(n * 100) / 100;

function parseRequiredNumber(raw: number | string): number | null {
  if (raw === '' || raw === null || raw === undefined) return null;
  const n = typeof raw === 'number' ? raw : Number(String(raw).trim());
  return Number.isFinite(n) ? n : null;
}

function parseOptionalNumber(raw: number | string | undefined): number {
  if (raw === '' || raw === null || raw === undefined) return 0;
  const n = typeof raw === 'number' ? raw : Number(String(raw).trim());
  return Number.isFinite(n) ? n : Number.NaN;
}

export function sumExpenseBreakdown(b: ExpenseBreakdown): number {
  return round2(b.feed + b.transportation + b.salary + b.labour + b.miscellaneous);
}

export function sumSalesBreakdown(b: SalesBreakdown): { eggCrates: number; eggTotal: number; otherTotal: number; grandTotal: number } {
  const eggCrates = round2(b.egg_sales.reduce((s, r) => s + Number(r.crates || 0), 0));
  const eggTotal = round2(b.egg_sales.reduce((s, r) => s + Number(r.amount || 0), 0));
  const otherTotal = round2(b.other_sales.reduce((s, r) => s + Number(r.amount || 0), 0));
  return { eggCrates, eggTotal, otherTotal, grandTotal: round2(eggTotal + otherTotal) };
}

export function validateStructuredReport(
  input: StructuredReportInput
):
  | { valid: true; normalized: NormalizedStructuredReport; errors: string[] }
  | { valid: false; normalized: null; errors: string[] } {
  const errors: string[] = [];
  const period_days = MONTH_RE.test(input.reportMonth) ? daysInReportMonth(input.reportMonth) : 30;

  const crates = parseRequiredNumber(input.cratesProduced);
  const totalSales = parseRequiredNumber(input.totalSales);
  const totalExpenses = parseRequiredNumber(input.totalExpenses);
  const expectedProfit = parseRequiredNumber(input.expectedProfit);

  if (crates === null || crates < 0) errors.push('Enter a valid number of crates produced (0 or more).');
  if (totalSales === null || totalSales < 0) errors.push('Enter a valid total sales amount (0 or more).');
  if (totalExpenses === null || totalExpenses < 0) errors.push('Enter a valid total expenses amount (0 or more).');
  if (expectedProfit === null) errors.push('Enter a valid expected profit amount.');

  const observations = input.observations.trim();
  const additionalNotes = input.additionalNotes.trim();
  if (!observations) errors.push('Observations are required.');
  if (!additionalNotes) errors.push('Additional notes are required.');

  let expenseBreakdown: ExpenseBreakdown | null = null;
  if (input.useExpenseBreakdown && input.expenseBreakdown) {
    const b = input.expenseBreakdown;
    const parsed: ExpenseBreakdown = {
      feed: parseOptionalNumber(b.feed),
      transportation: parseOptionalNumber(b.transportation),
      salary: parseOptionalNumber(b.salary),
      labour: parseOptionalNumber(b.labour),
      miscellaneous: parseOptionalNumber(b.miscellaneous),
    };
    const values = Object.values(parsed);
    if (values.some(v => !Number.isFinite(v) || v < 0)) {
      errors.push('Every expense breakdown figure must be 0 or higher.');
    } else if (totalExpenses !== null && totalExpenses >= 0) {
      const sum = sumExpenseBreakdown(parsed);
      if (Math.abs(sum - round2(totalExpenses)) > EPSILON) {
        errors.push(`Expense breakdown total (${sum.toLocaleString()}) must match Total Expenses (${round2(totalExpenses).toLocaleString()}).`);
      } else {
        expenseBreakdown = {
          feed: round2(parsed.feed),
          transportation: round2(parsed.transportation),
          salary: round2(parsed.salary),
          labour: round2(parsed.labour),
          miscellaneous: round2(parsed.miscellaneous),
        };
      }
    }
  }

  let salesBreakdown: SalesBreakdown | null = null;
  if (input.useSalesBreakdown) {
    const eggRows: EggSaleTier[] = [];
    for (const [idx, row] of (input.eggSales || []).entries()) {
      const cRaw = String(row.crates ?? '').trim();
      const pRaw = String(row.price_per_crate ?? '').trim();
      if (!cRaw && !pRaw) continue;
      const c = parseRequiredNumber(cRaw);
      const p = parseRequiredNumber(pRaw);
      if (c === null || c <= 0 || p === null || p <= 0) {
        errors.push(`Egg sale row ${idx + 1} needs crates and price per crate above 0.`);
        continue;
      }
      eggRows.push({ crates: round2(c), price_per_crate: round2(p), amount: round2(c * p) });
    }

    const otherRows: OtherSaleItem[] = [];
    for (const [idx, row] of (input.otherSales || []).entries()) {
      const cat = String(row.category || '').trim();
      const desc = String(row.description || '').trim();
      const amtRaw = String(row.amount ?? '').trim();
      if (!cat && !desc && !amtRaw) continue;
      const amt = parseRequiredNumber(amtRaw);
      if (!cat) {
        errors.push(`Other sale row ${idx + 1} needs a product/market name (e.g. Chicken).`);
        continue;
      }
      if (amt === null || amt <= 0) {
        errors.push(`Other sale row ${idx + 1} needs an amount above 0.`);
        continue;
      }
      const qty = row.quantity !== undefined && String(row.quantity).trim() !== '' ? parseRequiredNumber(row.quantity) : null;
      const unitPrice = row.unit_price !== undefined && String(row.unit_price).trim() !== '' ? parseRequiredNumber(row.unit_price) : null;
      if (qty !== null && qty < 0) {
        errors.push(`Other sale row ${idx + 1} quantity cannot be negative.`);
        continue;
      }
      if (unitPrice !== null && unitPrice < 0) {
        errors.push(`Other sale row ${idx + 1} unit price cannot be negative.`);
        continue;
      }
      otherRows.push({
        category: cat,
        ...(desc ? { description: desc } : {}),
        ...(qty !== null ? { quantity: round2(qty) } : {}),
        ...(unitPrice !== null ? { unit_price: round2(unitPrice) } : {}),
        amount: round2(amt),
      });
    }

    if (eggRows.length === 0 && otherRows.length === 0 && (totalSales ?? 0) > 0) {
      errors.push('Add at least one egg sale tier or other sale entry, or turn off sales breakdown.');
    } else if (totalSales !== null && totalSales >= 0) {
      const totals = sumSalesBreakdown({ egg_sales: eggRows, other_sales: otherRows });
      if (Math.abs(totals.grandTotal - round2(totalSales)) > EPSILON) {
        errors.push(`Sales breakdown total (${totals.grandTotal.toLocaleString()}) must match Total Sales (${round2(totalSales).toLocaleString()}).`);
      } else {
        salesBreakdown = { egg_sales: eggRows, other_sales: otherRows };
      }
    }
  }

  if (errors.length > 0 || crates === null || totalSales === null || totalExpenses === null || expectedProfit === null) {
    return { valid: false, normalized: null, errors };
  }

  return {
    valid: true,
    errors: [],
    normalized: {
      period_days,
      crates_produced: round2(crates),
      total_sales: round2(totalSales),
      total_expenses: round2(totalExpenses),
      expected_profit: round2(expectedProfit),
      observations,
      additional_notes: additionalNotes,
      expense_breakdown: expenseBreakdown,
      sales_breakdown: salesBreakdown,
    },
  };
}