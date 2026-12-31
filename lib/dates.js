export const STAGES = [
  { key: 'submitted', label: 'Submitted', color: '#4B4FC4' },
  { key: 'printed', label: 'Printed', color: '#C2376B' },
  { key: 'signed', label: 'Signed', color: '#C07F00' },
  { key: 'delivered', label: 'Delivered', color: '#0B7A57' },
];
export const stageOf = (r) => (r.delivered ? 3 : r.signed ? 2 : r.printed ? 1 : 0);
export const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const todayPK = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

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
  if (!s || /^(-+|n\/?a|pending)$/i.test(s)) return '';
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
