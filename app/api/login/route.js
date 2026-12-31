import { NextResponse } from 'next/server';
import { HOURS, SESSION, STEP, makeSession, makeStep, pins, same, stepIsGenuine } from '../../../lib/auth';
import { query } from '../../../lib/db';

const base = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' };
const MAX_TRIES = 10; // per address, per 15 minutes

export async function POST(request) {
  try {
    const p = pins();
    const pin = String((await request.json().catch(() => null))?.pin ?? '').trim();
    const ip = (request.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();

    // Counted before the PIN is checked, so parallel guesses can't slip through.
    const { rows } = await query(`insert into rr_login_attempts as a (ip, tries) values ($1, 1)
      on conflict (ip) do update set
        tries = case when a.since < now() - interval '15 minutes' then 1 else a.tries + 1 end,
        since = case when a.since < now() - interval '15 minutes' then now() else a.since end
      returning tries`, [ip]);
    if (rows[0].tries > MAX_TRIES) return NextResponse.json({ ok: false }, { status: 429 });

    const isViewer = same(pin, p.viewer);
    const isFirst = same(pin, p.admin1);
    const isSecond = same(pin, p.admin2);
    const role = isViewer ? 'viewer' : isSecond && stepIsGenuine(request.cookies.get(STEP)?.value) ? 'admin' : null;

    if (role) {
      // A viewer only gets their own try back; it must not wipe the count of wrong admin guesses.
      await query(role === 'admin' ? 'delete from rr_login_attempts where ip = $1' : 'update rr_login_attempts set tries = tries - 1 where ip = $1', [ip]);
      const res = NextResponse.json({ ok: true });
      res.cookies.set(SESSION, makeSession(role), { ...base, maxAge: HOURS[role] * 3600 });
      res.cookies.set(STEP, '', { ...base, maxAge: 0 });
      return res;
    }
    await new Promise((r) => setTimeout(r, 700));
    // The first admin PIN gets exactly the answer a wrong PIN gets.
    const res = NextResponse.json({ ok: false }, { status: 401 });
    res.cookies.set(STEP, makeStep(isFirst), { ...base, maxAge: 120 });
    return res;
  } catch (e) {
    console.error(e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION, '', { ...base, maxAge: 0 });
  return res;
}
