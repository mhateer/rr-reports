import { REPORT_STAGES, days, isPending, isPendingLocator, isUnsubmitted, locatorSince, pendingSince, stageKeyOf, todayPK } from './dates';

export const n = (v) => Number(v || 0).toLocaleString('en');

export function matchesQuery(r, q) {
  if (!q) return true;
  return `${r.no} ${r.rr} ${r.to} ${r.receiverSign} ${r.locator} ${r.submitted} ${r.printed} ${r.signed} ${r.delivered}`.toLowerCase().includes(q);
}

export function filterRows(rows, { month = '', stage = '', query = '' } = {}) {
  const q = query.trim().toLowerCase();
  return rows.filter((r) => {
    if (month === 'none' && !isUnsubmitted(r)) return false;
    if (month && month !== 'none' && !String(r.submitted || '').startsWith(month)) return false;
    if (stage && stageKeyOf(r) !== stage) return false;
    return matchesQuery(r, q);
  });
}

export function stageCounts(rows) {
  const counts = Object.fromEntries(REPORT_STAGES.map((s) => [s.key, 0]));
  rows.forEach((r) => { counts[stageKeyOf(r)] += 1; });
  return counts;
}

export function deliveryDays(rows) {
  return rows.filter((r) => r.submitted && r.delivered).map((r) => days(r.submitted, r.delivered)).filter((v) => v >= 0);
}

export function average(values) {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

export const AGE_BUCKETS = [
  { key: '0-7', label: '0–7 days', max: 7 },
  { key: '8-14', label: '8–14 days', max: 14 },
  { key: '15-30', label: '15–30 days', max: 30 },
  { key: '31-60', label: '31–60 days', max: 60 },
  { key: '60+', label: 'Over 60 days', max: Infinity },
];

function agesOf(rows, sinceOf, today) {
  const ages = rows.map((r) => {
    const since = sinceOf(r);
    const age = since ? days(since, today) : null;
    return { record: r, since, age: age === null || Number.isNaN(age) ? null : Math.max(0, age) };
  });
  const known = ages.filter((a) => a.age !== null).sort((a, b) => b.age - a.age);
  const buckets = AGE_BUCKETS.map((b, i) => {
    const min = i === 0 ? 0 : AGE_BUCKETS[i - 1].max + 1;
    return { ...b, count: known.filter((a) => a.age >= min && a.age <= b.max).length };
  });
  return {
    pending: rows,
    ages: [...known, ...ages.filter((a) => a.age === null)],
    known: known.length,
    unknown: ages.length - known.length,
    buckets,
    oldest: known[0] || null,
    average: average(known.map((a) => a.age)),
  };
}

export function pendingAges(rows, today = todayPK()) {
  return agesOf(rows.filter(isPending), pendingSince, today);
}

export function locatorAges(rows, today = todayPK()) {
  return agesOf(rows.filter(isPendingLocator), locatorSince, today);
}

export function monthsOf(rows) {
  return [...new Set(rows.map((r) => r.submitted.slice(0, 7)).filter(Boolean))].sort().reverse();
}

export function currentMonth(today = todayPK()) {
  return today.slice(0, 7);
}

export function lastMonth(today = todayPK()) {
  let y = Number(today.slice(0, 4));
  let m = Number(today.slice(5, 7)) - 1;
  if (m < 1) { m = 12; y -= 1; }
  return `${y}-${String(m).padStart(2, '0')}`;
}

/** Period keys: this-month, last-month, year, all, or YYYY-MM. */
export function periodMonth(period, today = todayPK()) {
  if (period === 'this-month') return currentMonth(today);
  if (period === 'last-month') return lastMonth(today);
  if (/^\d{4}-\d{2}$/.test(period)) return period;
  return '';
}

export function inPeriod(iso, period, today = todayPK()) {
  if (!iso) return false;
  if (!period || period === 'all') return true;
  if (period === 'year') return iso.startsWith(today.slice(0, 4));
  const month = periodMonth(period, today);
  return month ? iso.startsWith(month) : true;
}

export function headlineCounts(rows, period, today = todayPK()) {
  const pending = rows.filter(isPending).length;
  const locator = rows.filter(isPendingLocator).length;
  const submittedLifetime = rows.filter((r) => r.submitted).length;
  const submittedPeriod = rows.filter((r) => inPeriod(r.submitted, period, today)).length;
  return { pending, locator, submittedLifetime, submittedPeriod, total: rows.length };
}

/** Ordinary workflow cases, kept apart from the Pending Locator list. */
export const normalRows = (rows) => rows.filter((r) => !isPendingLocator(r));
export const locatorRows = (rows) => rows.filter(isPendingLocator);
