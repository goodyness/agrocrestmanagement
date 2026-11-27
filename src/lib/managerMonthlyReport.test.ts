import { describe, expect, test } from 'bun:test';
import {
  computeEggValueForPrice,
  daysRemainingForReport,
  formatReportMonth,
  isReportPastDeadline,
  reportDeadline,
  reportWindowStart,
  requiredReportMonth,
} from './managerMonthlyReport';

describe('Manager monthly report rules', () => {
  test('requires current month on the last day of the month for managers onboarded earlier', () => {
    const due = requiredReportMonth('2026-11-05T10:00:00Z', new Date('2026-11-30T08:00:00Z'));
    expect(due).toBe('2026-11');
  });

  test('does not immediately block a manager onboarded on the last day of the month', () => {
    const due = requiredReportMonth('2026-11-30T08:00:00Z', new Date('2026-11-30T15:00:00Z'));
    expect(due).toBeNull();
  });

  test('requires previous month during the next month for managers onboarded before previous month end', () => {
    const due = requiredReportMonth('2026-10-15T12:00:00Z', new Date('2026-11-03T09:00:00Z'));
    expect(due).toBe('2026-10');
  });

  test('does not require previous month if onboarded during the current month', () => {
    const due = requiredReportMonth('2026-11-01T09:00:00Z', new Date('2026-11-27T17:00:00Z'));
    expect(due).toBeNull();
  });

  test('handles February in non-leap and leap years accurately', () => {
    expect(requiredReportMonth('2026-02-01T00:00:00Z', new Date('2026-02-28T07:00:00Z'))).toBe('2026-02');
    expect(requiredReportMonth('2028-02-01T00:00:00Z', new Date('2028-02-28T07:00:00Z'))).toBeNull();
    expect(requiredReportMonth('2028-01-15T00:00:00Z', new Date('2028-02-28T07:00:00Z'))).toBe('2028-01');
    expect(requiredReportMonth('2028-02-01T00:00:00Z', new Date('2028-02-29T07:00:00Z'))).toBe('2028-02');
  });

  test('enforces a 5-day grace window before auto-pause', () => {
    expect(reportWindowStart('2026-11').toISOString()).toBe('2026-11-30T00:00:00.000Z');
    expect(reportDeadline('2026-11').toISOString()).toBe('2026-12-05T00:00:00.000Z');
    expect(isReportPastDeadline('2026-11', new Date('2026-12-04T23:59:59Z'))).toBe(false);
    expect(daysRemainingForReport('2026-11', new Date('2026-12-03T12:00:00Z'))).toBe(2);
    expect(isReportPastDeadline('2026-11', new Date('2026-12-05T00:00:00Z'))).toBe(true);
    expect(daysRemainingForReport('2026-11', new Date('2026-12-05T00:00:00Z'))).toBe(0);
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
});