'use client';
import { useEffect, useRef, useState } from 'react';
import { STAGES, days, show, showMonth, todayPK } from '../lib/dates';

function useWidth() {
  const ref = useRef(null); const [w, setW] = useState(0);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    o.observe(ref.current); return () => o.disconnect();
  }, []);
  return [ref, w];
}
const n = (v) => v.toLocaleString('en');
const plural = (v, one) => `${n(v)} ${one}${v === 1 ? '' : 's'}`;

/** The road each record travels. Thickness is the share of records that got that far. */
export function Journey({ counts, stage, onPick }) {
  const [ref, w] = useWidth(); const h = 190;
  const total = counts.reduce((a, b) => a + b, 0);
  const reached = counts.map((_, i) => counts.slice(i).reduce((a, b) => a + b, 0));
  const xs = STAGES.map((_, i) => ((i + 0.5) * w) / 4);
  const half = reached.map((v) => (total ? Math.max(v ? 3 : 0, (v / total) * (h / 2 - 4)) : 0));
  const pts = [[0, half[0]], ...xs.map((x, i) => [x, half[i]]), [w, half[3]]];
  const line = (f) => pts.map(([x, y], i) => {
    if (!i) return `M${x},${h / 2 + y * f}`;
    const [px, py] = pts[i - 1]; const m = (px + x) / 2;
    return `C${m},${h / 2 + py * f} ${m},${h / 2 + y * f} ${x},${h / 2 + y * f}`;
  }).join('');
  const LINES = 34;
  return (
    <div className="journey" ref={ref}>
      <div className="reached">{STAGES.map((s, i) => <div key={s.key}><strong>{n(reached[i])}</strong><span><i style={{ background: s.color }} />{s.label}</span></div>)}</div>
      {w > 0 && (
        <svg width={w} height={h} role="img" aria-label={STAGES.map((s, i) => `${s.label}: ${reached[i]}`).join(', ')}>
          <defs><linearGradient id="road" gradientUnits="userSpaceOnUse" x1="0" x2={w} y1="0" y2="0">{STAGES.map((s, i) => <stop key={s.key} offset={(i + 0.5) / 4} stopColor={s.color} />)}</linearGradient></defs>
          <g fill="none" stroke="url(#road)" strokeWidth="1.3">{total > 0 && Array.from({ length: LINES }, (_, i) => <path key={i} d={line((i / (LINES - 1)) * 2 - 1)} opacity={i % 2 ? 0.95 : 0.5} />)}</g>
          {xs.map((x, i) => <line key={i} x1={x} x2={x} y1={h / 2 - half[i]} y2={h / 2 + half[i]} stroke={STAGES[i].color} strokeWidth="3" strokeLinecap="round" />)}
        </svg>
      )}
      <div className="waiting">
        {['waiting to be printed', 'waiting for signature', 'waiting for delivery', 'complete'].map((t, i) => (
          <button key={t} aria-pressed={stage === i} style={{ '--c': STAGES[i].color }} onClick={() => onPick(stage === i ? -1 : i)}><b>{n(counts[i])}</b> {t}</button>
        ))}
      </div>
    </div>
  );
}

/** Submitted and delivered per month, or per day when a month is chosen. */
export function Trend({ rows, month }) {
  const [ref, w] = useWidth(); const [at, setAt] = useState(-1);
  const h = 240; const L = 34; const T = 12; const B = 26;
  const series = [STAGES[0], STAGES[3]];
  const cut = month ? 10 : 7;
  const tally = {};
  rows.forEach((r) => series.forEach(({ key }) => { if (r[key] && r[key].startsWith(month)) { const k = r[key].slice(0, cut); (tally[k] ||= { submitted: 0, delivered: 0 })[key]++; } }));
  let keys = Object.keys(tally).sort();
  if (month) keys = Array.from({ length: new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
  else if (keys.length) {
    const all = []; let [y, m] = keys[0].split('-').map(Number);
    while (all.length < 600) { const k = `${y}-${String(m).padStart(2, '0')}`; all.push(k); if (k >= keys.at(-1)) break; if (++m > 12) { m = 1; y++; } }
    keys = all.slice(-24);
  }
  const pts = keys.map((k) => ({ k, submitted: 0, delivered: 0, ...tally[k] }));
  const top = Math.max(4, ...pts.map((p) => Math.max(p.submitted, p.delivered)));
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 5000, 10000].find((s) => top / s <= 4) || Math.ceil(top / 4);
  const max = Math.ceil(top / step) * step;
  const x = (i) => L + (pts.length < 2 ? (w - L) / 2 : 8 + (i * (w - L - 24)) / (pts.length - 1));
  const y = (v) => T + (1 - v / max) * (h - T - B);
  const every = Math.ceil(pts.length / Math.max(2, Math.floor(w / 80)));
  const name = (k) => (month ? show(k) : showMonth(k));
  const move = (e) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    setAt(pts.reduce((b, _, i) => (Math.abs(x(i) - px) < Math.abs(x(b) - px) ? i : b), 0));
  };
  const key = (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return;
    e.preventDefault(); setAt((a) => Math.max(0, Math.min(pts.length - 1, a < 0 ? pts.length - 1 : a + d)));
  };
  const p = pts[at];
  return (
    <section ref={ref}>
      <h2>Submitted and delivered, by {month ? 'day' : 'month'}</h2>
      <p className="legend">{series.map((s) => <span key={s.key}><i style={{ background: s.color }} />{s.label}{p ? <b> {n(p[s.key])}</b> : ''}</span>)}<em aria-live="polite">{p ? name(p.k) : ''}</em></p>
      {!pts.length ? <p className="empty">No dates to plot yet.</p> : w > 0 && (
        <svg width={w} height={h} tabIndex={0} role="img" aria-label="Line chart of submitted and delivered records. Use the left and right arrow keys to read values." onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(-1)} onKeyDown={key} onBlur={() => setAt(-1)}>
          {Array.from({ length: max / step + 1 }, (_, i) => i * step).map((v) => <g key={v}><line x1={L} x2={w} y1={y(v)} y2={y(v)} className="gridline" /><text x={L - 8} y={y(v) + 4} textAnchor="end">{n(v)}</text></g>)}
          {pts.map((q, i) => i % every === 0 && <text key={q.k} x={x(i)} y={h - 6} textAnchor={x(i) > w - 26 ? 'end' : 'middle'}>{month ? Number(q.k.slice(8)) : showMonth(q.k).replace(/ 20/, ' ’')}</text>)}
          {at >= 0 && <line x1={x(at)} x2={x(at)} y1={T} y2={h - B} className="cross" />}
          {series.map((s) => <g key={s.key}><path d={pts.map((q, i) => `${i ? 'L' : 'M'}${x(i)},${y(q[s.key])}`).join('')} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" />
            {pts.map((q, i) => (at === i || pts.length === 1) && <circle key={i} cx={x(i)} cy={y(q[s.key])} r="5" fill={s.color} className="dot" />)}</g>)}
        </svg>
      )}
    </section>
  );
}

/** Average days spent on each step. */
export function Steps({ rows }) {
  const steps = [1, 2, 3].map((i) => {
    const a = STAGES[i - 1]; const b = STAGES[i];
    const d = rows.filter((r) => r[a.key] && r[b.key]).map((r) => days(r[a.key], r[b.key])).filter((v) => v >= 0);
    return { label: `${a.label} to ${b.label.toLowerCase()}`, color: b.color, count: d.length, avg: d.length ? d.reduce((s, v) => s + v, 0) / d.length : null };
  });
  const max = Math.max(1, ...steps.map((s) => s.avg || 0));
  return (
    <section>
      <h2>Average days for each step</h2>
      <Bars items={steps.map((s) => ({ name: s.label, share: (s.avg || 0) / max, color: s.color, value: s.avg === null ? 'no dates yet' : `${s.avg.toFixed(1)} days` }))} />
    </section>
  );
}
export function Receivers({ rows }) {
  const t = {};
  rows.forEach((r) => { if (r.delivered && r.to) { const k = r.to.toLowerCase(); (t[k] ||= { name: r.to, count: 0 }).count++; } });
  const top = Object.values(t).sort((a, b) => b.count - a.count).slice(0, 6);
  return (
    <section>
      <h2>Who received the most</h2>
      {top.length ? <Bars items={top.map((r) => ({ name: r.name, share: r.count / top[0].count, color: STAGES[3].color, value: n(r.count) }))} /> : <p className="empty">Nothing delivered yet.</p>}
    </section>
  );
}
function Bars({ items }) {
  return <ul className="bars">{items.map((b) => <li key={b.name}><span>{b.name}</span><b>{b.value}</b><div><i style={{ width: `${b.share * 100}%`, background: b.color }} /></div></li>)}</ul>;
}

/** Deliveries on each day of the last 26 weeks. */
const RAMP = ['#DDE7E0', '#A3D3BE', '#5FB292', '#22896A', '#0B4A38'];
export function Calendar({ rows }) {
  const [pick, setPick] = useState(null);
  const count = {};
  rows.forEach((r) => { if (r.delivered) count[r.delivered] = (count[r.delivered] || 0) + 1; });
  const end = Date.parse(todayPK()); const monday = end - ((new Date(end).getUTCDay() + 6) % 7) * 864e5;
  const weeks = Array.from({ length: 26 }, (_, w) => Array.from({ length: 7 }, (_, d) => new Date(monday - (25 - w) * 7 * 864e5 + d * 864e5).toISOString().slice(0, 10)));
  const last = todayPK();
  const values = weeks.flat().filter((d) => d <= last).map((d) => count[d] || 0);
  const max = Math.max(1, ...values);
  const shade = (v) => RAMP[v ? Math.max(1, Math.ceil((v / max) * 4)) : 0];
  return (
    <section>
      <h2>Deliveries each day, last 26 weeks</h2>
      <p className="legend" aria-live="polite">{pick ? <><b>{plural(count[pick] || 0, 'delivery').replace('deliverys', 'deliveries')}</b><em>{show(pick)}</em></> : <span>{plural(values.reduce((a, b) => a + b, 0), 'record')} delivered. Tap or point at a day to read it.</span>}</p>
      <div className="cal" onPointerLeave={() => setPick(null)}>
        {weeks.map((week, w) => (
          <div key={week[0]}>
            <small>{(w === 0 ? weeks[1][0].slice(5, 7) === week[0].slice(5, 7) : weeks[w - 1][0].slice(5, 7) !== week[0].slice(5, 7)) ? showMonth(week[0]).slice(0, 3) : ''}</small>
            {week.map((d) => d <= last ? <i key={d} style={{ background: shade(count[d] || 0) }} onPointerEnter={() => setPick(d)} onPointerDown={() => setPick(d)} /> : <i key={d} />)}
          </div>
        ))}
      </div>
      <p className="scale">Fewer {RAMP.map((c) => <i key={c} style={{ background: c }} />)} More</p>
    </section>
  );
}
