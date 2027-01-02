import { adminRoute, done, fail } from '../../../lib/adminRoute';
import { query } from '../../../lib/db';
import { clean } from '../../../lib/records';

const values = (r) => [r.no, r.rr, r.locator || null, r.submitted || null, r.printed || null, r.signed || null, r.delivered || null, r.to, r.receiverSign];

export const POST = adminRoute(async (body) => {
  const { record, error } = clean(body);
  if (error) return fail(error);
  await query(`insert into rr_records (no, rr, locator, submitted, printed, signed, delivered, delivered_to, receiver_sign)
    values (coalesce(nullif($1, ''), (select (coalesce(max(no::bigint), 0) + 1)::text from rr_records where no ~ '^[0-9]{1,15}$')), $2, $3, $4, $5, $6, $7, $8, $9)`, values(record));
  return done();
});

export const PUT = adminRoute(async (body) => {
  const { record, error } = clean(body);
  if (error) return fail(error);
  const { rowCount } = await query(`update rr_records set no=$1, rr=$2, locator=$3, submitted=$4, printed=$5, signed=$6, delivered=$7,
    delivered_to=$8, receiver_sign=$9, updated_at=now() where id=$10`, [...values(record), Number(body.id) || 0]);
  return rowCount ? done() : fail('This record no longer exists. Refresh the page.', 404);
});

export const DELETE = adminRoute(async (body) => {
  const { rowCount } = await query('delete from rr_records where id=$1', [Number(body.id) || 0]);
  return rowCount ? done() : fail('This record no longer exists. Refresh the page.', 404);
});
