import pg from 'pg';

pg.types.setTypeParser(1082, (v) => v); // keep DATE columns as "YYYY-MM-DD" text

const g = globalThis;
function pool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  g.rrPool ||= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000 });
  return g.rrPool;
}

// Creates the tables on first use, so there is no separate setup step.
// Existing databases get the locator column added in place; old rows stay unchanged.
const SETUP = `
  select pg_advisory_xact_lock(724501);
  create table if not exists rr_records (
    id serial primary key,
    no text not null default '',
    rr text not null,
    locator date, submitted date, printed date, signed date, delivered date,
    delivered_to text not null default '',
    receiver_sign text not null default '',
    updated_at timestamptz not null default now()
  );
  alter table rr_records add column if not exists locator date;
  create unique index if not exists rr_records_rr_key on rr_records (lower(rr));
  create table if not exists rr_login_attempts (
    ip text primary key, tries int not null, since timestamptz not null default now()
  );`;

export async function query(sql, params) {
  g.rrReady ||= pool().query(SETUP).catch((e) => { g.rrReady = null; throw e; });
  await g.rrReady;
  return pool().query(sql, params);
}

export async function getRows() {
  const { rows } = await query(`select id, no, rr, coalesce(locator::text,'') locator, coalesce(submitted::text,'') submitted, coalesce(printed::text,'') printed,
    coalesce(signed::text,'') signed, coalesce(delivered::text,'') delivered, delivered_to "to", receiver_sign "receiverSign",
    coalesce(updated_at::text,'') "updatedAt"
    from rr_records order by rr_records.submitted desc nulls first, id desc`);
  return rows;
}
