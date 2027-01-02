'use client';
import { useEffect, useRef, useState } from 'react';
import { LOCATOR, REPORT_STAGES, STAGES, days, show, showMonth, todayPK } from '../lib/dates';
import { n } from '../lib/report';

function useWidth() {
  const ref = useRef(null); const [w, setW] = useState(0);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    o.observe(ref.current); return () => o.disconnect();
  }, []);
  return [ref, w];
}
const plural = (v, one) => `${n(v)} ${one}${v === 1 ? '' : 's'}`;

function Empty({ children }) {
  return <p className="empty">{children}</p>;
}

/** Executive KPIs the SDM sees first. */
export function Kpis({ headline, periodLabel, active, onPick }) {
  const cards = [
    { key: 'period', label: 'RRs submitted', value: headline.submittedPeriod, color: '#4B4FC4', hint: periodLabel },
    { key: 'pending', label: 'RRs pending', value: headline.pending, color: '#8A5A12', hint: 'No submitted or locator date yet' },
    { key: 'locator', label: 'Pending Locator', value: headline.locator, color: LOCATOR.color, hint: 'Separate locator caseload' },
    { key: 'lifetime', label: 'Submitted lifetime', value: headline.submittedLifetime, color: '#0B7A57', hint: 'All records with a submitted date' },
    { key: 'total', label: 'Total RRs', value: headline.total, color: '#0B4A38', hint: 'Every record on file' },
  ];
  return (
    <div className="kpis exec" role="list">
      {cards.map((c) => (
        <button
          key={c.key}
          type="button"
          role="listitem"
          className="kpi"
          aria-pressed={active === c.key}
          style={{ '--c': c.color }}
          onClick={() => onPick(c.key)}
        >
          <span className="kpi-label">{c.label}</span>
          <strong>{n(c.value)}</strong>
          <em>{c.hint}</em>
        </button>
      ))}
    </div>
  );
}

/** Pipeline of current stages, including Pending Records and Pending Locator. */
export function StagePipeline({ counts, total, stage, onPick }) {
  return (
    <section className="panel">
      <h2>RRs across each stage</h2>
      <p className="panel-lead">Current caseload. Pending Locator is a separate list. Tap a stage to open those cases.</p>
      {!total ? <Empty>No records yet.</Empty> : (
        <ol className="pipeline">
          {REPORT_STAGES.map((s, i) => {
            const value = counts[s.key] || 0;
            const share = total ? Math.round((value / total) * 100) : 0;
            return (
              <li key={s.key}>
                <button type="button" aria-pressed={stage === s.key} style={{ '--c': s.color }} onClick={() => onPick(stage === s.key ? '' : s.key)}>
                  <span className="pipe-step">{i + 1}</span>
                  <strong>{n(value)}</strong>
                  <span>{s.label}</span>
                  <em>{share}%</em>
                  <i style={{ width: `${Math.max(share, value ? 8 : 0)}%` }} />
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** Donut of stage share. */
export function StageDonut({ counts, total, stage, onPick }) {
  const r = 58; const c = 2 * Math.PI * r;
  let walked = 0;
  const slices = REPORT_STAGES.map((s) => {
    const value = counts[s.key] || 0;
    const len = total ? (value / total) * c : 0;
    const slice = { ...s, value, len, offset: walked };
    walked += len;
    return slice;
  });
  return (
    <section className="panel">
      <h2>Stage share</h2>
      <p className="panel-lead">How the full caseload is split right now.</p>
      {!total ? <Empty>No records yet.</Empty> : (
        <div className="donut-wrap">
          <svg className="donut" viewBox="0 0 160 160" role="img" aria-label={slices.map((s) => `${s.label}: ${s.value}`).join(', ')}>
            <circle cx="80" cy="80" r={r} fill="none" stroke="#E7EEE9" strokeWidth="18" />
            {slices.map((s) => s.len > 0 && (
              <circle
                key={s.key}
                cx="80" cy="80" r={r} fill="none" stroke={s.color} strokeWidth={stage === s.key ? 22 : 18}
                strokeDasharray={`${s.len} ${c - s.len}`} strokeDashoffset={-s.offset}
                transform="rotate(-90 80 80)" strokeLinecap="butt"
                className="donut-slice" onClick={() => onPick(stage === s.key ? '' : s.key)}
              />
            ))}
            <text x="80" y="76" textAnchor="middle" className="donut-total">{n(total)}</text>
            <text x="80" y="94" textAnchor="middle">records</text>
          </svg>
          <ul className="donut-legend">
            {slices.map((s) => (
              <li key={s.key}>
                <button type="button" aria-pressed={stage === s.key} onClick={() => onPick(stage === s.key ? '' : s.key)}>
                  <i style={{ background: s.color }} />
                  <span>{s.label}</span>
                  <b>{n(s.value)}</b>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Submitted and delivered per month, or per day when a month is chosen. */
export function Trend({ rows, month }) {
  const [ref, w] = useWidth(); const [at, setAt] = useState(-1);
  const h = 240; const L = 36; const T = 12; const B = 28;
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
    <section className="panel" ref={ref}>
      <h2>Submissions trend, by {month ? 'day' : 'month'}</h2>
      <p className="legend">{series.map((s) => <span key={s.key}><i style={{ background: s.color }} />{s.label}{p ? <b> {n(p[s.key])}</b> : ''}</span>)}<em aria-live="polite">{p ? name(p.k) : ''}</em></p>
      {!pts.length ? <Empty>No submitted or delivered dates to plot yet.</Empty> : w > 0 && (
        <svg width={w} height={h} tabIndex={0} role="img" aria-label="Line chart of submitted and delivered records. Use the left and right arrow keys to read values." onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(-1)} onKeyDown={key} onBlur={() => setAt(-1)}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity="0.22" />
                <stop offset="100%" stopColor={s.color} stopOpacity="0.02" />
              </linearGradient>
            ))}
          </defs>
          {Array.from({ length: max / step + 1 }, (_, i) => i * step).map((v) => <g key={v}><line x1={L} x2={w} y1={y(v)} y2={y(v)} className="gridline" /><text x={L - 8} y={y(v) + 4} textAnchor="end">{n(v)}</text></g>)}
          {pts.map((q, i) => i % every === 0 && <text key={q.k} x={x(i)} y={h - 6} textAnchor={x(i) > w - 26 ? 'end' : 'middle'}>{month ? Number(q.k.slice(8)) : showMonth(q.k).replace(/ 20/, ' ’')}</text>)}
          {at >= 0 && <line x1={x(at)} x2={x(at)} y1={T} y2={h - B} className="cross" />}
          {series.map((s) => {
            const line = pts.map((q, i) => `${i ? 'L' : 'M'}${x(i)},${y(q[s.key])}`).join('');
            const area = `${line} L${x(pts.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
            return (
              <g key={s.key}>
                {pts.length > 1 && <path d={area} fill={`url(#fill-${s.key})`} />}
                <path d={line} fill="none" stroke={s.color} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
                {pts.map((q, i) => (at === i || pts.length === 1) && <circle key={i} cx={x(i)} cy={y(q[s.key])} r="5" fill={s.color} className="dot" />)}
              </g>
            );
          })}
        </svg>
      )}
    </section>
  );
}

/** How long pending cases have been waiting. */
export function PendingAging({ aging, onOpen }) {
  const max = Math.max(1, ...aging.buckets.map((b) => b.count));
  return (
    <section className="panel">
      <h2>Aging of pending cases</h2>
      <p className="panel-lead">
        {aging.pending.length
          ? <>{n(aging.pending.length)} pending. {aging.average !== null && <>Average wait <b>{aging.average.toFixed(1)} days</b>. </>}{aging.oldest && <>Oldest: <b>{aging.oldest.record.rr}</b> ({aging.oldest.age} days).</>}</>
          : 'No pending records in this view.'}
      </p>
      {!aging.pending.length ? <Empty>Every record in this view has a submitted date.</Empty> : (
        <>
          <ul className="bars">
            {aging.buckets.map((b) => (
              <li key={b.key}>
                <span>{b.label}</span>
                <b>{n(b.count)}</b>
                <div><i style={{ width: `${(b.count / max) * 100}%`, background: '#8A5A12' }} /></div>
              </li>
            ))}
          </ul>
          {aging.unknown > 0 && <p className="note">{n(aging.unknown)} pending {aging.unknown === 1 ? 'record has' : 'records have'} no date to measure age from.</p>}
          <ul className="age-list">
            {aging.ages.slice(0, 6).map(({ record, age, since }) => (
              <li key={record.id}>
                <button type="button" className="linkish" onClick={() => onOpen(record)}>{record.rr}</button>
                <span>{age === null ? 'Age unknown' : `${age} day${age === 1 ? '' : 's'}`}{since ? ` · from ${show(since)}` : ''}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** How long Pending Locator cases have been waiting. */
export function LocatorAging({ aging, onOpen }) {
  const max = Math.max(1, ...aging.buckets.map((b) => b.count));
  return (
    <section className="panel locator-panel">
      <h2>Aging of Pending Locator cases</h2>
      <p className="panel-lead">
        {aging.pending.length
          ? <>{n(aging.pending.length)} in Pending Locator. {aging.average !== null && <>Average wait <b>{aging.average.toFixed(1)} days</b>. </>}{aging.oldest && <>Oldest: <b>{aging.oldest.record.rr}</b> ({aging.oldest.age} days).</>}</>
          : 'No Pending Locator cases in this view.'}
      </p>
      {!aging.pending.length ? <p className="empty">No cases are waiting in Pending Locator.</p> : (
        <>
          <ul className="bars">
            {aging.buckets.map((b) => (
              <li key={b.key}>
                <span>{b.label}</span>
                <b>{n(b.count)}</b>
                <div><i style={{ width: `${(b.count / max) * 100}%`, background: LOCATOR.color }} /></div>
              </li>
            ))}
          </ul>
          {aging.unknown > 0 && <p className="note">{n(aging.unknown)} Pending Locator {aging.unknown === 1 ? 'record has' : 'records have'} no date to measure age from.</p>}
          <ul className="age-list">
            {aging.ages.slice(0, 6).map(({ record, age, since }) => (
              <li key={record.id}>
                <button type="button" className="linkish" onClick={() => onOpen(record)}>{record.rr}</button>
                <span>{age === null ? 'Age unknown' : `${age} day${age === 1 ? '' : 's'}`}{since ? ` · from ${show(since)}` : ''}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** Average days spent on each step. */
export function Steps({ rows }) {
  const pairs = [[LOCATOR, STAGES[0]], [STAGES[0], STAGES[1]], [STAGES[1], STAGES[2]], [STAGES[2], STAGES[3]]];
  const steps = pairs.map(([a, b]) => {
    const d = rows.filter((r) => r[a.key] && r[b.key]).map((r) => days(r[a.key], r[b.key])).filter((v) => v >= 0);
    return { label: `${a.label} to ${b.label.toLowerCase()}`, color: b.color, count: d.length, avg: d.length ? d.reduce((s, v) => s + v, 0) / d.length : null };
  });
  const max = Math.max(1, ...steps.map((s) => s.avg || 0));
  return (
    <section className="panel">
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
    <section className="panel">
      <h2>Who received the most</h2>
      {top.length ? <Bars items={top.map((r) => ({ name: r.name, share: r.count / top[0].count, color: STAGES[3].color, value: n(r.count) }))} /> : <Empty>Nothing delivered yet.</Empty>}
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
    <section className="panel">
      <h2>Deliveries each day, last 26 weeks</h2>
      <p className="legend" aria-live="polite">{pick ? <><b>{plural(count[pick] || 0, 'delivery').replace('deliverys', 'deliveries')}</b><em>{show(pick)}</em></> : <span>{plural(values.reduce((a, b) => a + b, 0), 'record')} delivered. Tap or point at a day to read it.</span>}</p>
      <div className="cal-wrap">
        <div className="cal" onPointerLeave={() => setPick(null)}>
          {weeks.map((week, w) => (
            <div key={week[0]}>
              <small>{(w === 0 ? weeks[1][0].slice(5, 7) === week[0].slice(5, 7) : weeks[w - 1][0].slice(5, 7) !== week[0].slice(5, 7)) ? showMonth(week[0]).slice(0, 3) : ''}</small>
              {week.map((d) => d <= last ? <i key={d} style={{ background: shade(count[d] || 0) }} onPointerEnter={() => setPick(d)} onPointerDown={() => setPick(d)} /> : <i key={d} />)}
            </div>
          ))}
        </div>
      </div>
      <p className="scale">Fewer {RAMP.map((c) => <i key={c} style={{ background: c }} />)} More</p>
    </section>
  );
}
