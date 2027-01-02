'use client';
import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Dialog, Records, Report, StageTabs, Top, lock } from './Dashboard';
import { DATE_FIELDS, LOCATOR, STAGE_FILTERS, STAGES, isPending, isPendingLocator, show, todayPK } from '../lib/dates';
import { stageCounts } from '../lib/report';
import { readSheet, toCsv } from '../lib/records';

async function send(url, method, body) {
  const res = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
  if (!res) return { error: 'No connection. Nothing was saved.' };
  return res.json().catch(() => ({ error: 'The server gave no clear answer. Refresh and check the record.' }));
}
const BLANK = { no: '', rr: '', locator: '', submitted: '', printed: '', signed: '', delivered: '', to: '', receiverSign: '' };

function Editor({ record, onClose, onSaved }) {
  const [r, setR] = useState({ ...BLANK, ...record }); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [sure, setSure] = useState(false);
  const isNew = !record.id;
  const set = (k) => (e) => setR({ ...r, [k]: e.target.value });
  const dated = DATE_FIELDS.filter((s) => r[s.key]);
  const odd = dated.find((s, i) => i && r[s.key] < r[dated[i - 1].key]);
  const changed = Object.keys(BLANK).some((k) => r[k] !== (record[k] ?? ''));
  const close = () => { if (!changed || window.confirm('Close without saving your changes?')) onClose(); };
  async function run(method, body, message) {
    setBusy(true); setError('');
    const out = await send('/api/records', method, body);
    setBusy(false);
    if (out.error) return setError(out.error);
    onSaved(message);
  }
  function moveToLocator() {
    setR({ ...r, locator: r.locator || todayPK() });
  }
  function moveToSubmitted() {
    setR({ ...r, submitted: r.submitted || todayPK() });
  }
  function moveBackToPending() {
    setR({ ...r, locator: '' });
  }
  return (
    <Dialog title={isNew ? 'Add record' : `Edit ${record.rr}`} onClose={close} wide>
      <form onSubmit={(e) => { e.preventDefault(); run(isNew ? 'POST' : 'PUT', r, `${r.rr} saved.`); }}>
        {isPending(r) && <p className="warn">This record is in Pending Records until a locator date or a submitted date is entered. Use Move to Pending Locator, then save.</p>}
        {isPendingLocator(r) && <p className="warn locator-warn">This record is in Pending Locator, a separate list from the normal stages. Use Move to Submitted, or enter a submitted date, then save.</p>}
        <div className="fields">
          <label>RR Number<input required maxLength={80} value={r.rr} onChange={set('rr')} /></label>
          <label>NO<input maxLength={30} value={r.no} onChange={set('no')} placeholder={isNew ? 'Next number' : ''} /></label>
          <div className="datefield locator-field" style={{ '--c': LOCATOR.color }}>
            <label htmlFor="f-locator">Pending Locator date</label>
            <div><input id="f-locator" type="date" min="2000-01-01" max="2100-12-31" value={r.locator} onChange={set('locator')} /><button type="button" onClick={() => setR({ ...r, locator: todayPK() })} aria-label="Set Pending Locator date to today">Today</button></div>
          </div>
          {STAGES.map((s) => (
            <div key={s.key} className="datefield" style={{ '--c': s.color }}>
              <label htmlFor={`f-${s.key}`}>{s.label} date</label>
              <div><input id={`f-${s.key}`} type="date" min="2000-01-01" max="2100-12-31" value={r[s.key]} onChange={set(s.key)} /><button type="button" onClick={() => setR({ ...r, [s.key]: todayPK() })} aria-label={`Set ${s.label.toLowerCase()} date to today`}>Today</button></div>
            </div>
          ))}
          <label>Delivered to<input maxLength={160} value={r.to} onChange={set('to')} /></label>
          <label>Receiver sign<input maxLength={160} value={r.receiverSign} onChange={set('receiverSign')} placeholder="Name, or Yes" /></label>
        </div>
        {odd && <p className="warn">Check the dates: {odd.label.toLowerCase()} is before the step that comes ahead of it. You can still save.</p>}
        <p role="alert" className="error">{error}</p>
        <div className="actions">
          <button className="solid" disabled={busy}>{busy ? 'Saving…' : 'Save record'}</button>
          {isPending(r) && <button type="button" onClick={moveToLocator}>Move to Pending Locator</button>}
          {isPendingLocator(r) && <button type="button" onClick={moveToSubmitted}>Move to Submitted</button>}
          {isPendingLocator(r) && <button type="button" onClick={moveBackToPending}>Return to Pending Records</button>}
          <button type="button" onClick={close}>Close</button>
          {!isNew && !sure && <button type="button" className="danger" onClick={() => setSure(true)}>Delete</button>}
          {sure && <button type="button" className="danger" disabled={busy} onClick={() => run('DELETE', { id: record.id }, `${record.rr} deleted.`)}>Delete {record.rr} for good</button>}
        </div>
      </form>
    </Dialog>
  );
}

function Paste({ rows, onClose, onSaved }) {
  const [source, setSource] = useState(''); const [monthFirst, setMonthFirst] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const { records, problems } = useMemo(() => readSheet(source, monthFirst), [source, monthFirst]);
  const known = useMemo(() => new Set(rows.map((r) => r.rr.toLowerCase())), [rows]);
  const old = records.filter((r) => known.has(r.rr.toLowerCase())).length;
  const sample = records.find((r) => r.submitted);
  const pendingPaste = records.filter((r) => !r.submitted && !r.locator).length;
  const locatorPaste = records.filter((r) => !r.submitted && r.locator).length;
  async function save() {
    setBusy(true); setError('');
    const out = await send('/api/import', 'POST', { source, monthFirst });
    setBusy(false);
    if (out.error) return setError(out.error);
    onSaved(`${out.added} added, ${out.updated} updated.`);
  }
  return (
    <Dialog title="Paste from a sheet" onClose={onClose} wide>
      <p>Copy columns A to H in Google Sheets or Excel and paste them here. An optional column I can hold the Pending Locator date. Rows with an RR Number that is already saved get updated. Blank cells leave the saved value alone. Rows with no submitted date and no locator date are saved as Pending Records. Rows with a locator date and no submitted date are saved as Pending Locator.</p>
      <textarea rows={7} aria-label="Cells from your sheet" placeholder="NO, RR Number, Date Submitted, Date Printed, Signed Date, Delivered Date, Delivered To, Receiver SIGN, Pending Locator Date" value={source} onChange={(e) => setSource(e.target.value)} />
      <label className="inline">Dates like 03/04/2026 mean
        <select value={monthFirst ? 'm' : 'd'} onChange={(e) => setMonthFirst(e.target.value === 'm')}><option value="d">3 April (day first)</option><option value="m">4 March (month first)</option></select>
      </label>
      {source.trim() && <p><b>{records.length - old} new, {old} to update{problems.length ? `, ${problems.length} skipped` : ''}.</b>{sample && ` ${sample.rr} reads as submitted on ${show(sample.submitted)}.`}{pendingPaste > 0 && ` ${pendingPaste} ${pendingPaste === 1 ? 'row has' : 'rows have'} no submitted date and will be Pending Records.`}{locatorPaste > 0 && ` ${locatorPaste} ${locatorPaste === 1 ? 'row is' : 'rows are'} Pending Locator.`}</p>}
      {problems.length > 0 && <ul className="problems">{problems.slice(0, 50).map((p) => <li key={p}>{p}</li>)}{problems.length > 50 && <li>And {problems.length - 50} more.</li>}</ul>}
      <p role="alert" className="error">{error}</p>
      <div className="actions"><button className="solid" disabled={busy || !records.length} onClick={save}>{busy ? 'Saving…' : `Save ${records.length} record${records.length === 1 ? '' : 's'}`}</button><button type="button" onClick={onClose}>Close</button></div>
    </Dialog>
  );
}

export default function Admin({ rows, whatsapp, readAt }) {
  const router = useRouter(); const [, start] = useTransition();
  const [view, setView] = useState('records'); const [stage, setStage] = useState('');
  const [query, setQuery] = useState('');
  const [locatorQuery, setLocatorQuery] = useState('');
  const [edit, setEdit] = useState(null); const [paste, setPaste] = useState(false); const [note, setNote] = useState('');
  const counts = stageCounts(rows);
  const saved = (message) => { setEdit(null); setPaste(false); setNote(message); start(() => router.refresh()); };
  function download() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff', toCsv([...rows].reverse())], { type: 'text/csv' }));
    a.download = `rr-records-${todayPK()}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const showNormal = stage !== 'locator';
  const showLocator = stage === '' || stage === 'locator';
  const normalRows = stage === 'locator' ? [] : rows.filter((r) => !isPendingLocator(r));
  const locatorOnly = rows.filter(isPendingLocator);
  return (
    <main className="page">
      <Top>
        <button type="button" onClick={() => setView(view === 'records' ? 'report' : 'records')}>{view === 'records' ? 'View report' : 'Edit records'}</button>
        <button type="button" onClick={lock}>Lock</button>
      </Top>
      {view === 'report' ? <Report rows={rows} whatsapp={whatsapp} admin /> : (
        <>
          <div className="lead compact">
            <div>
              <p className="eyebrow">Admin</p>
              <h2 className="hero-title">Edit records</h2>
              <p>{rows.length.toLocaleString('en')} record{rows.length === 1 ? '' : 's'} on file. Pending Records have no submitted date. Pending Locator is a separate list for cases with a locator date and no submitted date.</p>
            </div>
          </div>
          <div className="tools">
            <button type="button" className="solid" onClick={() => setEdit(BLANK)}>Add record</button>
            <button type="button" onClick={() => setPaste(true)}>Paste from a sheet</button>
            <button type="button" onClick={download} disabled={!rows.length}>Download backup</button>
            <label>Show
              <select value={stage} onChange={(e) => setStage(e.target.value)}>
                <option value="">All stages</option>
                {STAGE_FILTERS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
            </label>
          </div>
          <StageTabs stage={stage} counts={counts} locatorCount={counts.locator} onPick={setStage} />
          <p role="status" className="saved">{note}</p>
          {showNormal && <Records rows={normalRows} stage={stage} query={query} onQuery={setQuery} onOpen={setEdit} action="Edit" heading={stage ? undefined : 'All records'} />}
          {showLocator && (
            <Records
              rows={locatorOnly}
              stage=""
              query={locatorQuery}
              onQuery={setLocatorQuery}
              onOpen={setEdit}
              action="Edit"
              heading="Pending Locator"
              locatorColumn
            />
          )}
        </>
      )}
      {edit && <Editor record={edit} onClose={() => setEdit(null)} onSaved={saved} />}
      {paste && <Paste rows={rows} onClose={() => setPaste(false)} onSaved={saved} />}
      <p className="foot" suppressHydrationWarning>Records read at {new Date(readAt).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}.</p>
    </main>
  );
}
