import { adminRoute, done, fail } from '../../../lib/adminRoute';
import { query } from '../../../lib/db';
import { readSheet } from '../../../lib/records';

export const POST = adminRoute(async ({ source, monthFirst }) => {
  const { records } = readSheet(String(source || ''), Boolean(monthFirst));
  if (!records.length) return fail('No records could be read from that paste.');
  // One statement: either every row is saved or none is. Blank cells keep what is already saved.
  const { rows } = await query(`insert into rr_records as t (no, rr, locator, submitted, printed, signed, delivered, delivered_to, receiver_sign)
    select no, rr, nullif(locator,'')::date, nullif(submitted,'')::date, nullif(printed,'')::date, nullif(signed,'')::date, nullif(delivered,'')::date, "to", "receiverSign"
    from json_to_recordset($1::json) as x(no text, rr text, locator text, submitted text, printed text, signed text, delivered text, "to" text, "receiverSign" text)
    on conflict (lower(rr)) do update set
      no = coalesce(nullif(excluded.no,''), t.no),
      locator = coalesce(excluded.locator, t.locator),
      submitted = coalesce(excluded.submitted, t.submitted), printed = coalesce(excluded.printed, t.printed),
      signed = coalesce(excluded.signed, t.signed), delivered = coalesce(excluded.delivered, t.delivered),
      delivered_to = coalesce(nullif(excluded.delivered_to,''), t.delivered_to),
      receiver_sign = coalesce(nullif(excluded.receiver_sign,''), t.receiver_sign), updated_at = now()
    returning (xmax = 0) as added`, [JSON.stringify(records)]);
  const added = rows.filter((r) => r.added).length;
  return done({ added, updated: rows.length - added });
});
