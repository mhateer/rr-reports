'use client';
import { useEffect, useRef, useState } from 'react';
import Rosette from './Rosette';
import { Calendar, Journey, Receivers, Steps, Trend } from './Charts';
import { STAGES, days, show, showMonth, stageOf } from '../lib/dates';

export async function lock() {
  await fetch('/api/login', { method: 'DELETE' }).catch(() => {});
  window.location.reload();
}
export function Dialog({ title, onClose, children, wide }) {
  const ref = useRef(null);
  useEffect(() => { const d = ref.current; if (!d.open) d.showModal(); }, []);
  return <dialog ref={ref} className={wide ? 'wide' : ''} onCancel={(e) => { e.preventDefault(); onClose(); }}><h2>{title}</h2>{children}</dialog>;
}

export function Records({ rows, stage, onOpen, action }) {
  const [text, setText] = useState(''); const [shown, setShown] = useState(50);
  const q = text.trim().toLowerCase();
  const list = rows.filter((r) => (stage < 0 || stageOf(r) === stage) && (!q || `${r.no} ${r.rr} ${r.to} ${r.receiverSign}`.toLowerCase().includes(q)));
  return (
    <section className="records">
      <div className="recordhead">
        <h2>{stage < 0 ? 'Records' : `Records at “${STAGES[stage].label}”`} <span>{list.length.toLocaleString('en')}</span></h2>
        <input type="search" aria-label="Search records" placeholder="Search RR number or receiver" value={text} onChange={(e) => { setText(e.target.value); setShown(50); }} />
      </div>
      <ul className="rows">
        {list.slice(0, shown).map((r) => (
          <li key={r.id}>
            <button className="rrbtn" onClick={() => onOpen(r)} aria-label={`${action} ${r.rr}`}>{r.rr}</button>
            <ol>{STAGES.map((s) => <li key={s.key} className={r[s.key] ? 'on' : ''} style={{ '--c': s.color }}><span>{s.label}</span>{show(r[s.key]) || (STAGES.findIndex((x) => x === s) < stageOf(r) ? 'No date' : 'Waiting')}</li>)}</ol>
            <p>{r.to ? `To ${r.to}` : 'Receiver not set'}<br />{r.receiverSign ? `Signed for: ${r.receiverSign}` : 'No receiver signature'}</p>
          </li>
        ))}
      </ul>
      {!list.length && <p className="empty">{rows.length ? 'No records match. Clear the search or the filters above.' : 'No records yet.'}</p>}
      {list.length > shown && <button onClick={() => setShown(shown + 100)}>Show more ({(list.length - shown).toLocaleString('en')} left)</button>}
    </section>
  );
}

export function Report({ rows, whatsapp }) {
  const [month, setMonth] = useState(''); const [stage, setStage] = useState(-1); const [open, setOpen] = useState(null);
  const months = [...new Set(rows.map((r) => r.submitted.slice(0, 7)).filter(Boolean))].sort().reverse();
  const undated = rows.filter((r) => !r.submitted).length;
  const data = !month ? rows : month === 'none' ? rows.filter((r) => !r.submitted) : rows.filter((r) => r.submitted.startsWith(month));
  const counts = STAGES.map((_, i) => data.filter((r) => stageOf(r) === i).length);
  const full = data.filter((r) => r.submitted && r.delivered).map((r) => days(r.submitted, r.delivered)).filter((v) => v >= 0);
  const avg = full.length ? (full.reduce((a, b) => a + b, 0) / full.length).toFixed(1) : null;
  return (
    <>
      <div className="lead">
        <p>{data.length.toLocaleString('en')} record{data.length === 1 ? '' : 's'}, {counts[3].toLocaleString('en')} delivered.{avg && <> A record takes <b>{avg} days</b> on average from submission to delivery.</>}</p>
        <label>Submitted in
          <select value={month} onChange={(e) => setMonth(e.target.value)}>
            <option value="">All months</option>
            {months.map((m) => <option key={m} value={m}>{showMonth(m)}</option>)}
            {undated > 0 && <option value="none">No submitted date ({undated})</option>}
          </select>
        </label>
      </div>
      <Journey counts={counts} stage={stage} onPick={setStage} />
      <div className="charts">
        <Trend rows={rows} month={month === 'none' ? '' : month} />
        <Steps rows={data} />
        <Calendar rows={rows} />
        <Receivers rows={data} />
      </div>
      <Records key={`${month}${stage}`} rows={data} stage={stage} onOpen={setOpen} action="Ask about" />
      {open && (
        <Dialog title={`RR ${open.rr}`} onClose={() => setOpen(null)}>
          <a className="ask" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Please send details ${open.rr} and its current status.`)}`}>Ask Mahateer for details</a>
          <button onClick={() => setOpen(null)}>Close</button>
        </Dialog>
      )}
    </>
  );
}

export function Top({ children }) {
  return <header className="top"><div className="mini"><Rosette design={0} still /></div><h1><b>RR</b> <span>by Mahateer</span></h1><nav>{children}</nav></header>;
}
export default function Dashboard({ rows, whatsapp, readAt }) {
  return (
    <main className="page">
      <Top><button onClick={() => window.location.reload()}>Refresh</button><button onClick={lock}>Lock</button></Top>
      <Report rows={rows} whatsapp={whatsapp} />
      <p className="foot" suppressHydrationWarning>Records read at {new Date(readAt).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}.</p>
    </main>
  );
}
