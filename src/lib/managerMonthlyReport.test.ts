import { describe, expect, test } from 'bun:test';
import {
  computeEggValueForPrice,
  daysInReportMonth,
  daysRemainingForReport,
  formatReportMonth,
  isReportPastDeadline,
  prepReminderMonth,
  reportDeadline,
  reportWindowStart,
  requiredReportMonth,
  validateStructuredReport,
} from './managerMonthlyReport';

describe('Manager monthly report rules', () => {
  test('does not require current month on the last day of the month (waits until 1st of next month)', () => {
    const due = requiredReportMonth('2026-11-05T10:00:00Z', new Date('2026-11-30T23:59:59Z'));
    expect(due).toBeNull();
  });

  test('requires previous month starting on the 1st day of the next month', () => {
    const due = requiredReportMonth('2026-11-05T10:00:00Z', new Date('2026-12-01T00:00:00Z'));
    expect(due).toBe('2026-11');
  });

  test('requires previous month during the next month for managers onboarded before the 1st', () => {
    const due = requiredReportMonth('2026-10-15T12:00:00Z', new Date('2026-11-03T09:00:00Z'));
    expect(due).toBe('2026-10');
  });

  test('does not require previous month if onboarded during the current month', () => {
    const due = requiredReportMonth('2026-11-01T09:00:00Z', new Date('2026-11-27T17:00:00Z'));
    expect(due).toBeNull();
  });

  test('handles February in non-leap and leap years accurately', () => {
    expect(requiredReportMonth('2026-02-01T00:00:00Z', new Date('2026-02-28T23:00:00Z'))).toBeNull();
    expect(requiredReportMonth('2026-02-01T00:00:00Z', new Date('2026-03-01T00:00:00Z'))).toBe('2026-02');
    expect(requiredReportMonth('2028-02-01T00:00:00Z', new Date('2028-02-29T23:00:00Z'))).toBeNull();
    expect(requiredReportMonth('2028-01-15T00:00:00Z', new Date('2028-02-29T07:00:00Z'))).toBe('2028-01');
    expect(requiredReportMonth('2028-02-01T00:00:00Z', new Date('2028-03-01T00:00:00Z'))).toBe('2028-02');
  });

  test('enforces a 5-day grace window starting on the 1st of the next month before auto-pause', () => {
    expect(reportWindowStart('2026-11').toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(reportDeadline('2026-11').toISOString()).toBe('2026-12-06T00:00:00.000Z');
    expect(isReportPastDeadline('2026-11', new Date('2026-12-05T23:59:59Z'))).toBe(false);
    expect(daysRemainingForReport('2026-11', new Date('2026-12-04T12:00:00Z'))).toBe(2);
    expect(isReportPastDeadline('2026-11', new Date('2026-12-06T00:00:00Z'))).toBe(true);
    expect(daysRemainingForReport('2026-11', new Date('2026-12-06T00:00:00Z'))).toBe(0);
  });

  test('resets 5-day auto-pause clock from admin resume timestamp', () => {
    const resumed = '2026-12-07T10:00:00Z';
    expect(isReportPastDeadline('2026-11', new Date('2026-12-10T10:00:00Z'), resumed)).toBe(false);
    expect(isReportPastDeadline('2026-11', new Date('2026-12-12T10:00:00Z'), resumed)).toBe(true);
  });

  test('formats report month labels cleanly', () => {
    expect(formatReportMonth('2026-11')).toBe('November 2026');
  });

  test('computes missing egg price value using 30 pieces per crate', () => {
    expect(computeEggValueForPrice(10, 15, 5000)).toBe(52500);
    expect(computeEggValueForPrice(0, 10, 4500)).toBe(1500);
  });

  test('calculates exact calendar days for 28, 29, 30, and 31 day months', () => {
    expect(daysInReportMonth('2026-02')).toBe(28);
    expect(daysInReportMonth('2028-02')).toBe(29);
    expect(daysInReportMonth('2026-11')).toBe(30);
    expect(daysInReportMonth('2026-12')).toBe(31);
  });

  test('triggers day-before month-end prep notification across 28, 29, 30, and 31 day months', () => {
    expect(prepReminderMonth('2026-11-01T09:00:00Z', new Date('2026-11-29T07:00:00Z'))).toBe('2026-11');
    expect(prepReminderMonth('2026-11-01T09:00:00Z', new Date('2026-11-28T07:00:00Z'))).toBeNull();
    expect(prepReminderMonth('2026-11-29T08:00:00Z', new Date('2026-11-29T10:00:00Z'))).toBeNull();
    expect(prepReminderMonth('2026-02-01T09:00:00Z', new Date('2026-02-27T07:00:00Z'))).toBe('2026-02');
    expect(prepReminderMonth('2028-02-01T09:00:00Z', new Date('2028-02-27T07:00:00Z'))).toBeNull();
    expect(prepReminderMonth('2028-02-01T09:00:00Z', new Date('2028-02-28T07:00:00Z'))).toBe('2028-02');
    expect(prepReminderMonth('2026-12-01T09:00:00Z', new Date('2026-12-30T07:00:00Z'))).toBe('2026-12');
  });

  test('requires all structured monthly report fields and rejects missing or negative inputs', () => {
    const bad = validateStructuredReport({
      reportMonth: '2026-11',
      cratesProduced: '',
      totalSales: -100,
      totalExpenses: '',
      expectedProfit: '',
      observations: '   ',
      additionalNotes: '',
      useExpenseBreakdown: false,
      useSalesBreakdown: false,
    });
    expect(bad.valid).toBe(false);
    if (!bad.valid) {
      expect(bad.errors.length).toBe(6);
    }
  });

  test('enforces expense breakdown sum matching total expenses when enabled', () => {
    const mismatch = validateStructuredReport({
      reportMonth: '2026-11',
      cratesProduced: 520,
      totalSales: 2750000,
      totalExpenses: 1200000,
      expectedProfit: 1550000,
      observations: 'Production stayed steady.',
      additionalNotes: 'Need extra feed reserve.',
      useExpenseBreakdown: true,
      expenseBreakdown: { feed: 800000, transportation: 100000, salary: 150000, labour: 50000, miscellaneous: 50000 },
      useSalesBreakdown: false,
    });
    expect(mismatch.valid).toBe(false);

    const match = validateStructuredReport({
      reportMonth: '2026-11',
      cratesProduced: 520,
      totalSales: 2750000,
      totalExpenses: 1200000,
      expectedProfit: 1550000,
      observations: 'Production stayed steady.',
      additionalNotes: 'Need extra feed reserve.',
      useExpenseBreakdown: true,
      expenseBreakdown: { feed: 800000, transportation: 100000, salary: 150000, labour: 100000, miscellaneous: 50000 },
      useSalesBreakdown: false,
    });
    expect(match.valid).toBe(true);
    if (match.valid) {
      expect(match.normalized.period_days).toBe(30);
      expect(match.normalized.expense_breakdown?.feed).toBe(800000);
    }
  });

  test('validates multi-tier egg sales plus separate chicken sales against total sales', () => {
    // 100 crates @ 4,900 = 490,000; 400 crates @ 5,000 = 2,000,000; Chicken sales = 260,000 => total = 2,750,000
    const ok = validateStructuredReport({
      reportMonth: '2026-11',
      cratesProduced: 515,
      totalSales: 2750000,
      totalExpenses: 1200000,
      expectedProfit: 1550000,
      observations: 'Healthy laying rate.',
      additionalNotes: 'Two buyers ordered broilers too.',
      useExpenseBreakdown: false,
      useSalesBreakdown: true,
      eggSales: [
        { crates: 100, price_per_crate: 4900 },
        { crates: 400, price_per_crate: 5000 },
      ],
      otherSales: [{ category: 'Chicken', description: 'Live broilers', quantity: 26, unit_price: 10000, amount: 260000 }],
    });
    expect(ok.valid).toBe(true);
    if (ok.valid) {
      expect(ok.normalized.sales_breakdown?.egg_sales).toEqual([
        { crates: 100, price_per_crate: 4900, amount: 490000 },
        { crates: 400, price_per_crate: 5000, amount: 2000000 },
      ]);
      expect(ok.normalized.sales_breakdown?.other_sales[0]?.amount).toBe(260000);
    }

    const wrongTotal = validateStructuredReport({
      reportMonth: '2026-11',
      cratesProduced: 515,
      totalSales: 2800000,
      totalExpenses: 1200000,
      expectedProfit: 1600000,
      observations: 'Healthy laying rate.',
      additionalNotes: 'Two buyers ordered broilers too.',
      useExpenseBreakdown: false,
      useSalesBreakdown: true,
      eggSales: [
        { crates: 100, price_per_crate: 4900 },
        { crates: 400, price_per_crate: 5000 },
      ],
      otherSales: [{ category: 'Chicken', amount: 260000 }],
    });
    expect(wrongTotal.valid).toBe(false);
  });
});