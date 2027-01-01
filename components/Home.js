'use client';
import { useEffect, useRef, useState } from 'react';
import Rosette, { DESIGNS } from './Rosette';

export default function Home() {
  const [design, setDesign] = useState(0);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const box = useRef(null);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => setDesign((d) => (d + 1) % DESIGNS.length), 8000);
    return () => clearTimeout(t);
  }, [design]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setNote('');
    const res = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin }) }).catch(() => null);
    if (res?.ok) return window.location.reload();
    setNote(!res ? 'No connection. Check your internet and enter your PIN again.'
      : res.status === 429 ? 'Too many tries. Wait 15 minutes, then enter your PIN.'
      : res.status === 401 ? 'Not opened. Enter your PIN again.' : 'The site is not ready yet. Try again in a minute.');
    setBusy(false); setPin('');
    setTimeout(() => box.current?.focus(), 0);
  }

  return (
    <main className="home">
      <button className="art" onClick={() => setDesign((design + 1) % DESIGNS.length)} aria-label="Show another design"><Rosette design={design} /></button>
      <div className="words">
        <h1 aria-label="RR by Mahateer"><span className="rr-mark" aria-hidden="true">RR</span><span className="by" aria-hidden="true">by Mahateer</span></h1>
        <form onSubmit={submit}>
          <label htmlFor="pin">Enter PIN</label>
          <div className="pinrow">
            <input ref={box} id="pin" type="password" inputMode="numeric" autoComplete="off" maxLength={32} value={pin} onChange={(e) => setPin(e.target.value)} />
            <button className="solid" disabled={busy || !pin}>{busy ? 'Opening…' : 'Open'}</button>
          </div>
          <p role="alert">{note}</p>
        </form>
      </div>
    </main>
  );
}
