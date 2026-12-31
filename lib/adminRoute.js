import { NextResponse } from 'next/server';
import { getRole } from './auth';

/** Wraps a handler so that only a signed-in admin can reach it. */
export const adminRoute = (handler) => async (request) => {
  try {
    if ((await getRole()) !== 'admin') return NextResponse.json({ error: 'Your admin session has ended. Sign in again.' }, { status: 403 });
    const body = await request.json().catch(() => null);
    if (!body) return NextResponse.json({ error: 'Nothing was sent' }, { status: 400 });
    return await handler(body);
  } catch (e) {
    if (e.code === '23505') return NextResponse.json({ error: 'That RR Number is already saved. Edit the existing record.' }, { status: 409 });
    console.error(e);
    return NextResponse.json({ error: 'The database could not save this. Try again.' }, { status: 500 });
  }
};
export const fail = (error, status = 400) => NextResponse.json({ error }, { status });
export const done = (data) => NextResponse.json({ ok: true, ...data });
