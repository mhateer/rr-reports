export const PENDING = { key: 'pending', label: 'Pending Records', short: 'Pending', color: '#8A5A12' };

/** Separate caseload: after Pending Records, before Submitted. Not a normal workflow step. */
export const LOCATOR = { key: 'locator', label: 'Pending Locator', short: 'Locator', color: '#1F6A8A' };

export const STAGES = [
  { key: 'submitted', label: 'Submitted', short: 'Submitted', color: '#4B4FC4' },
  { key: 'printed', label: 'Printed', short: 'Printed', color: '#C2376B' },
  { key: 'signed', label: 'Signed', short: 'Signed', color: '#C07F00' },
  { key: 'delivered', label: 'Delivered', short: 'Delivered', color: '#0B7A57' },
];

/** Date fields the editor and paste reader understand, including the locator date. */
export const DATE_FIELDS = [LOCATOR, ...STAGES];

/** Workflow stages plus Pending Records and Pending Locator, in report order. */
export const REPORT_STAGES = [PENDING, LOCATOR, ...STAGES];

/** Stages that belong to the ordinary RR workflow. Pending Locator is listed apart. */
export const NORMAL_STAGES = [PENDING, ...STAGES];

export const STAGE_FILTERS = [
  { key: 'pending', label: 'Pending Records' },
  { key: 'locator', label: 'Pending Locator' },
  { key: 'submitted', label: 'Waiting to be printed' },
  { key: 'printed', label: 'Waiting for signature' },
  { key: 'signed', label: 'Waiting for delivery' },
  { key: 'delivered', label: 'Delivered' },
];

const filled = (v) => Boolean(String(v ?? '').trim());

/** No submitted date yet: either Pending Records or Pending Locator. */
export const isUnsubmitted = (r) => !filled(r?.submitted);

/** A Pending Locator case has a locator date and no submitted date. */
export const isPendingLocator = (r) => isUnsubmitted(r) && filled(r?.locator);

/** A record stays Pending until a locator date or a submitted date is entered. */
export const isPending = (r) => isUnsubmitted(r) && !isPendingLocator(r);

/**
 * Current stage of a record.
 * Pending Locator: locator date is set and submitted date is empty.
 * Pending Records: submitted date is empty and the case is not Pending Locator.
 * Otherwise: the latest step that has a date.
 */
export function stageKeyOf(r) {
  if (isPendingLocator(r)) return 'locator';
  if (isPending(r)) return 'pending';
  if (r.delivered) return 'delivered';
  if (r.signed) return 'signed';
  if (r.printed) return 'printed';
  return 'submitted';
}

export function stageMeta(key) {
  return REPORT_STAGES.find((s) => s.key === key) || PENDING;
}

/** Numeric index used by older call sites: -2 locator, -1 pending, 0–3 workflow. */
export const stageOf = (r) => {
  const key = stageKeyOf(r);
  if (key === 'locator') return -2;
  return key === 'pending' ? -1 : STAGES.findIndex((s) => s.key === key);
};

export const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const todayPK = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

/** Best available start date for aging a pending case. */
export function pendingSince(r) {
  if (r.printed) return r.printed;
  if (r.signed) return r.signed;
  if (r.delivered) return r.delivered;
  const stamp = String(r.updatedAt || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(stamp) ? stamp : '';
}

/** Best available start date for aging a Pending Locator case. */
export function locatorSince(r) {
  if (filled(r?.locator)) return String(r.locator).slice(0, 10);
  return pendingSince(r);
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function show(iso) { // 2026-12-31 -> 31 Dec 2026
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  const name = MONTHS[m - 1];
  return `${Number(d)} ${name[0].toUpperCase()}${name.slice(1)} ${y}`;
}
export function showMonth(ym) {
  const name = MONTHS[Number(ym.slice(5, 7)) - 1];
  return `${name[0].toUpperCase()}${name.slice(1)} ${ym.slice(0, 4)}`;
}

function iso(y, m, d) {
  y = Number(y); m = Number(m); d = Number(d);
  if (y < 100) y += 2000;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (y < 2000 || y > 2100 || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  return t.toISOString().slice(0, 10);
}
/** '' for blank, 'YYYY-MM-DD' for a real date, null when it can't be read. */
export function parseDate(value, monthFirst = false) {
  const s = String(value ?? '').trim();
  if (!s || /^(-+|n\/?a|pending|pending\s*locator)$/i.test(s)) return '';
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return iso(m[1], m[2], m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/);
  if (m) return monthFirst ? iso(m[3], m[1], m[2]) : iso(m[3], m[2], m[1]);
  m = s.match(/^(\d{1,2})[\s/.-]*([a-z]{3,9})[\s/.,-]*(\d{4}|\d{2})$/i);
  if (m) return iso(m[3], MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, m[1]);
  m = s.match(/^([a-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})$/i);
  if (m) return iso(m[3], MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, m[2]);
  return null;
}
