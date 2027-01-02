'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Rosette from './Rosette';
import { Calendar, Kpis, LocatorAging, PendingAging, Receivers, StageDonut, StagePipeline, Steps, Trend } from './Charts';
import { LOCATOR, REPORT_STAGES, STAGES, isPending, isPendingLocator, show, showMonth, stageKeyOf, stageMeta, todayPK } from '../lib/dates';
import { filterRows, headlineCounts, inPeriod, locatorRows, monthsOf, n, pendingAges, locatorAges, periodMonth, stageCounts } from '../lib/report';

export async function lock() {
  await fetch('/api/login', { method: 'DELETE' }).catch(() => {});
  window.location.reload();
}
export function Dialog({ title, onClose, children, wide }) {
  const ref = useRef(null);
  useEffect(() => { const d = ref.current; if (!d.open) d.showModal(); }, []);
  return <dialog ref={ref} className={wide ? 'wide' : ''} onCancel={(e) => { e.preventDefault(); onClose(); }}><h2>{title}</h2>{children}</dialog>;
}

function StageBadge({ record }) {
  const meta = stageMeta(stageKeyOf(record));
  return <span className="badge" style={{ '--c': meta.color }}>{meta.label}</span>;
}

function Timeline({ record }) {
  const current = stageKeyOf(record);
  const steps = record.locator || current === 'locator' ? [LOCATOR, ...STAGES] : STAGES;
  return (
    <ol className={`timeline${steps.length > 4 ? ' with-locator' : ''}`}>
      {steps.map((s) => (
        <li key={s.key} className={record[s.key] ? 'on' : ''} style={{ '--c': s.color }}>
          <span>{s.label}</span>
          {show(record[s.key]) || (isPending(record) && s.key === 'submitted' ? 'Pending' : current === s.key || (current === 'locator' && s.key === 'submitted') ? 'Waiting' : 'No date')}
        </li>
      ))}
    </ol>
  );
}

export function CaseDetail({ record, whatsapp, onClose, admin }) {
  const meta = stageMeta(stageKeyOf(record));
  const lead = meta.key === 'pending'
    ? 'This case stays in Pending Records until a locator date or a submitted date is entered.'
    : meta.key === 'locator'
      ? 'This case is in Pending Locator, a separate list from the normal stages. Enter a submitted date to move it to Submitted.'
      : `Current stage: ${meta.label}.`;
  return (
    <Dialog title={`RR ${record.rr}`} onClose={onClose} wide>
      <div className="case">
        <p className="case-stage"><StageBadge record={record} />{record.no ? <span>NO {record.no}</span> : null}</p>
        <p className="panel-lead">{lead}</p>
        <Timeline record={record} />
        <dl className="facts">
          <div><dt>Pending Locator date</dt><dd>{show(record.locator) || 'Not set'}</dd></div>
          <div><dt>Delivered to</dt><dd>{record.to || 'Not set'}</dd></div>
          <div><dt>Receiver sign</dt><dd>{record.receiverSign || 'None'}</dd></div>
        </dl>
        {!admin && whatsapp && (
          <a className="ask" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Please send details ${record.rr} and its current status.`)}`}>Ask Mahateer for details</a>
        )}
        <button type="button" onClick={onClose}>Close</button>
      </div>
    </Dialog>
  );
}

export function Records({ rows, stage, query, onQuery, onOpen, action, heading, locatorColumn }) {
  const [shown, setShown] = useState(50);
  const list = useMemo(() => filterRows(rows, { stage, query }), [rows, stage, query]);
  const title = heading || (stage ? stageMeta(stage).label : 'All records');
  const showLocator = locatorColumn || stage === 'locator' || list.some(isPendingLocator);
  return (
    <section className={`records panel${stage === 'locator' || locatorColumn ? ' locator-panel' : ''}`}>
      <div className="recordhead">
        <h2>{title} <span>{n(list.length)}</span></h2>
        <input type="search" aria-label={`Search ${title}`} placeholder="Search RR number, NO, or receiver" value={query} onChange={(e) => { onQuery(e.target.value); setShown(50); }} />
      </div>
      {!list.length ? (
        <p className="empty">{rows.length ? 'No records match. Clear the search or the filters above.' : stage === 'locator' || locatorColumn ? 'No Pending Locator cases yet. Move a pending case here with a locator date.' : 'No records yet. Add a record or paste from a sheet.'}</p>
      ) : (
        <>
          <div className="table-wrap desktop-only">
            <table className="cases">
              <thead>
                <tr>
                  <th>RR Number</th>
                  <th>NO</th>
                  <th>Stage</th>
                  {showLocator && <th>Locator</th>}
                  <th>Submitted</th>
                  <th>Printed</th>
                  <th>Signed</th>
                  <th>Delivered</th>
                  <th>Receiver</th>
                </tr>
              </thead>
              <tbody>
                {list.slice(0, shown).map((r) => (
                  <tr key={r.id}>
                    <td><button type="button" className="rrbtn" onClick={() => onOpen(r)} aria-label={`${action} ${r.rr}`}>{r.rr}</button></td>
                    <td>{r.no || '—'}</td>
                    <td><StageBadge record={r} /></td>
                    {showLocator && <td>{show(r.locator) || '—'}</td>}
                    <td>{show(r.submitted) || '—'}</td>
                    <td>{show(r.printed) || '—'}</td>
                    <td>{show(r.signed) || '—'}</td>
                    <td>{show(r.delivered) || '—'}</td>
                    <td>{r.to || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="rows mobile-only">
            {list.slice(0, shown).map((r) => (
              <li key={r.id}>
                <div className="row-top">
                  <button type="button" className="rrbtn" onClick={() => onOpen(r)} aria-label={`${action} ${r.rr}`}>{r.rr}</button>
                  <StageBadge record={r} />
                </div>
                <Timeline record={r} />
                <p>{r.to ? `To ${r.to}` : 'Receiver not set'}<br />{r.receiverSign ? `Signed for: ${r.receiverSign}` : 'No receiver signature'}</p>
              </li>
            ))}
          </ul>
        </>
      )}
      {list.length > shown && <button type="button" className="more" onClick={() => setShown(shown + 100)}>Show more ({n(list.length - shown)} left)</button>}
    </section>
  );
}

export function StageTabs({ stage, counts, onPick, locatorCount }) {
  const tabs = [
    { key: '', label: 'All records' },
    ...REPORT_STAGES.map((s) => ({ key: s.key, label: s.label, count: counts?.[s.key] })),
  ];
  return (
    <div className="stage-tabs" role="tablist" aria-label="Record stages">
      {tabs.map((t) => (
        <button
          key={t.key || 'all'}
          type="button"
          role="tab"
          aria-selected={stage === t.key}
          className={t.key === 'locator' ? 'locator-tab' : ''}
          onClick={() => onPick(t.key)}
        >
          {t.label}{t.key === 'locator' && locatorCount != null ? ` (${n(locatorCount)})` : t.count != null && t.key ? ` (${n(t.count)})` : ''}
        </button>
      ))}
    </div>
  );
}

export function Report({ rows, whatsapp, admin }) {
  const [period, setPeriod] = useState('this-month');
  const [stage, setStage] = useState('');
  const [focus, setFocus] = useState('');
  const [query, setQuery] = useState('');
  const [locatorQuery, setLocatorQuery] = useState('');
  const [open, setOpen] = useState(null);
  const months = monthsOf(rows);
  const today = todayPK();
  const headline = headlineCounts(rows, period, today);
  const periodLabel = period === 'this-month' ? `This month · ${showMonth(today.slice(0, 7))}`
    : period === 'last-month' ? `Last month · ${showMonth(periodMonth('last-month', today))}`
    : period === 'year' ? `This year · ${today.slice(0, 4)}`
    : period === 'all' ? 'All time'
    : showMonth(period);
  const trendMonth = periodMonth(period, today);
  const counts = stageCounts(rows);
  const scoped = useMemo(() => {
    return rows.filter((r) => {
      if (isPendingLocator(r) && stage !== 'locator' && focus !== 'locator') return false;
      if (focus === 'pending' || stage === 'pending') return isPending(r);
      if (focus === 'locator' || stage === 'locator') return isPendingLocator(r);
      if (focus === 'period') return inPeriod(r.submitted, period, today);
      if (focus === 'lifetime') return Boolean(r.submitted);
      if (stage) return stageKeyOf(r) === stage;
      return !isPendingLocator(r);
    });
  }, [rows, focus, stage, period, today]);
  const locatorScoped = useMemo(() => locatorRows(rows), [rows]);
  const aging = pendingAges(rows);
  const locatorAging = locatorAges(rows);
  const showLocatorSection = stage !== 'locator' && focus !== 'locator' && focus !== 'pending' && focus !== 'period' && focus !== 'lifetime';

  function pickStage(next) {
    setStage(next);
    setFocus(next === 'pending' ? 'pending' : next === 'locator' ? 'locator' : '');
  }
  function pickKpi(key) {
    if (focus === key && ((key !== 'pending' && key !== 'locator') || stage === key)) {
      setFocus(''); setStage(''); return;
    }
    setFocus(key);
    setStage(key === 'pending' || key === 'locator' ? key : '');
  }

  const heading = stage ? stageMeta(stage).label
    : focus === 'period' ? `Submitted · ${periodLabel}`
    : focus === 'lifetime' ? 'Submitted lifetime'
    : focus === 'locator' ? 'Pending Locator'
    : focus === 'pending' ? 'Pending Records'
    : focus === 'total' ? 'All records'
    : 'All records';

  return (
    <>
      <div className="lead">
        <div>
          <p className="eyebrow">Executive report</p>
          <h2 className="hero-title">RR overview</h2>
        </div>
        <div className="filters">
          <label>Period
            <select value={period} onChange={(e) => { setPeriod(e.target.value); if (focus === 'period') setFocus('period'); }}>
              <option value="this-month">This month</option>
              <option value="last-month">Last month</option>
              <option value="year">This year</option>
              <option value="all">All time</option>
              {months.filter((m) => m !== today.slice(0, 7) && m !== periodMonth('last-month', today)).map((m) => (
                <option key={m} value={m}>{showMonth(m)}</option>
              ))}
            </select>
          </label>
          <label>Stage
            <select value={stage} onChange={(e) => pickStage(e.target.value)}>
              <option value="">All stages</option>
              {REPORT_STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </label>
        </div>
      </div>
      <Kpis headline={headline} periodLabel={periodLabel} active={focus} onPick={pickKpi} />
      <StageTabs stage={stage} counts={counts} locatorCount={counts.locator} onPick={pickStage} />
      <div className="charts glance">
        <StagePipeline counts={counts} total={rows.length} stage={stage} onPick={pickStage} />
        <StageDonut counts={counts} total={rows.length} stage={stage} onPick={pickStage} />
        <Trend rows={rows} month={trendMonth} />
      </div>
      <div className="charts secondary">
        <PendingAging aging={aging} onOpen={setOpen} />
        <LocatorAging aging={locatorAging} onOpen={setOpen} />
        <Steps rows={rows} />
        <Calendar rows={rows} />
        <Receivers rows={rows} />
      </div>
      {stage !== 'locator' && focus !== 'locator' && (
        <Records
          rows={scoped}
          stage=""
          query={query}
          onQuery={setQuery}
          onOpen={setOpen}
          action={admin ? 'Open' : 'Track'}
          heading={heading}
        />
      )}
      {(showLocatorSection || stage === 'locator' || focus === 'locator') && (
        <Records
          rows={stage === 'locator' || focus === 'locator' ? scoped : locatorScoped}
          stage=""
          query={locatorQuery}
          onQuery={setLocatorQuery}
          onOpen={setOpen}
          action={admin ? 'Open' : 'Track'}
          heading="Pending Locator"
          locatorColumn
        />
      )}
      {open && <CaseDetail record={open} whatsapp={whatsapp} onClose={() => setOpen(null)} admin={admin} />}
    </>
  );
}

export function Top({ children }) {
  return (
    <header className="top">
      <div className="brand">
        <div className="mini"><Rosette design={0} still /></div>
        <h1><b>RR</b> <span>by Mahateer</span></h1>
      </div>
      <nav>{children}</nav>
    </header>
  );
}

export default function Dashboard({ rows, whatsapp, readAt }) {
  return (
    <main className="page">
      <Top>
        <button type="button" onClick={() => window.location.reload()}>Refresh</button>
        <button type="button" onClick={lock}>Lock</button>
      </Top>
      <Report rows={rows} whatsapp={whatsapp} />
      <p className="foot" suppressHydrationWarning>Records read at {new Date(readAt).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}. {n(rows.length)} case{rows.length === 1 ? '' : 's'} on file.</p>
    </main>
  );
}
