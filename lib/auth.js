import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

export const SESSION = 'rr_session';
export const STEP = 'rr_step';
export const HOURS = { viewer: 12, admin: 4 };

export function pins() {
  const { APP_PIN, ADMIN_PIN_1, ADMIN_PIN_2, SESSION_SECRET } = process.env;
  const all = [APP_PIN, ADMIN_PIN_1, ADMIN_PIN_2];
  if (all.some((p) => !p) || !SESSION_SECRET) throw new Error('Set APP_PIN, ADMIN_PIN_1, ADMIN_PIN_2 and SESSION_SECRET');
  if (new Set(all).size < 3) throw new Error('APP_PIN, ADMIN_PIN_1 and ADMIN_PIN_2 must all be different');
  if (all.some((p) => p.length < 6)) throw new Error('Every PIN needs at least 6 digits');
  if (SESSION_SECRET.length < 32) throw new Error('SESSION_SECRET needs at least 32 characters');
  return { viewer: APP_PIN, admin1: ADMIN_PIN_1, admin2: ADMIN_PIN_2 };
}

// The PINs are part of the key, so changing any PIN signs everyone out.
function mac(text) {
  const p = pins();
  return createHmac('sha256', [process.env.SESSION_SECRET, p.viewer, p.admin1, p.admin2].join('|')).update(text).digest('hex');
}
export const same = (a, b) => timingSafeEqual(Buffer.from(mac(`cmp|${a}`)), Buffer.from(mac(`cmp|${b}`)));

function check(kind, token) {
  const [exp, nonce, sig] = String(token || '').split('.');
  return Boolean(sig) && Number(exp) > Date.now() && same(sig, mac(`${kind}|${exp}|${nonce}`));
}
function issue(kind, ms) {
  const head = `${Date.now() + ms}.${randomBytes(8).toString('hex')}`;
  return `${head}.${mac(`${kind}|${head.replace('.', '|')}`)}`;
}

export const makeSession = (role) => `${role}.${issue(role, HOURS[role] * 36e5)}`;
// Every failed try gets a step cookie. Only the one given after ADMIN_PIN_1 is genuine,
// and from outside the two look the same.
export const makeStep = (genuine) => issue(genuine ? 'step' : `decoy-${randomBytes(8).toString('hex')}`, 2 * 60 * 1000);
export const stepIsGenuine = (token) => check('step', token);

export async function getRole() {
  const token = (await cookies()).get(SESSION)?.value;
  const [role, ...rest] = String(token || '').split('.');
  return ['viewer', 'admin'].includes(role) && check(role, rest.join('.')) ? role : null;
}
