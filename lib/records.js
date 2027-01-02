import { DATE_FIELDS, parseDate } from './dates';

const text = (v, max) => String(v ?? '').trim().slice(0, max);

/** Checks one record. Returns { record } or { error }. */
export function clean(input, monthFirst) {
  const record = { no: text(input?.no, 30), rr: text(input?.rr, 80), to: text(input?.to, 160), receiverSign: text(input?.receiverSign, 160) };
  if (!record.rr) return { error: 'RR Number is missing' };
  for (const { key, label } of DATE_FIELDS) {
    const d = parseDate(input[key], monthFirst);
    if (d === null) return { error: `${label} date "${text(input[key], 30)}" can’t be read` };
    record[key] = d;
  }
  return { record };
}

/** Reads cells copied from Google Sheets or Excel, including quoted cells. */
export function parseCells(source) {
  const tab = source.includes('\t') ? '\t' : ',';
  const rows = [[]]; let cell = ''; let quoted = false;
  const end = () => { rows.at(-1).push(cell); cell = ''; };
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === tab) end();
    else if (c === '\n') { end(); rows.push([]); } else if (c !== '\r') cell += c;
  }
  end();
  return rows.map((r) => r.map((v) => v.trim().replace(/^'(?=[=+@-])/, '')));
}

const isHeader = (r) => /^rr\s*(number|no\.?|#)?$/i.test(r[1] || '') || /^pending\s*locator/i.test(r[8] || '');

/**
 * Columns A to H: NO, RR Number, Date Submitted, Date Printed, Signed Date, Delivered Date, Delivered To, Receiver SIGN.
 * Optional column I: Pending Locator date. A locator date with no submitted date marks the row as Pending Locator.
 */
export function readSheet(source, monthFirst) {
  const records = []; const problems = []; const seen = new Set();
  parseCells(source).forEach((r, i) => {
    if (r.every((v) => !v) || isHeader(r)) return;
    const [no, rr, submitted, printed, signed, delivered, to, receiverSign, locator] = r;
    const { record, error } = clean({ no, rr, submitted, printed, signed, delivered, to, receiverSign, locator }, monthFirst);
    if (error) return problems.push(`Row ${i + 1}${rr ? ` (${rr})` : ''}: ${error}`);
    if (seen.has(record.rr.toLowerCase())) return problems.push(`Row ${i + 1} (${rr}): this RR Number appears earlier in the paste`);
    seen.add(record.rr.toLowerCase());
    records.push(record);
  });
  return { records, problems };
}

export function toCsv(rows) {
  const cell = (v) => { const s = String(v ?? ''); return `"${(/^[=+@-]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
  const d = (v) => (v ? v.split('-').reverse().join('/') : '');
  const head = ['NO', 'RR Number', 'Date Submitted', 'Date Printed', 'Signed Date', 'Delivered Date', 'Delivered To', 'Receiver SIGN', 'Pending Locator Date'];
  return [head, ...rows.map((r) => [r.no, r.rr, d(r.submitted), d(r.printed), d(r.signed), d(r.delivered), r.to, r.receiverSign, d(r.locator)])]
    .map((r) => r.map(cell).join(',')).join('\r\n');
}
