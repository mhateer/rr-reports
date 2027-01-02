import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isPending, isPendingLocator, isUnsubmitted, stageKeyOf, REPORT_STAGES } from './dates.js';
import { filterRows, headlineCounts, locatorRows, normalRows, stageCounts } from './report.js';
import { clean, readSheet, toCsv } from './records.js';

const pending = { rr: 'RR-P', submitted: '', locator: '', printed: '', signed: '', delivered: '' };
const locator = { rr: 'RR-L', submitted: '', locator: '2026-12-01', printed: '', signed: '', delivered: '' };
const submitted = { rr: 'RR-S', submitted: '2026-12-10', locator: '2026-12-01', printed: '', signed: '', delivered: '' };
const printed = { rr: 'RR-R', submitted: '2026-12-10', locator: '', printed: '2026-12-11', signed: '', delivered: '' };

describe('Pending Locator stage', () => {
  it('orders Pending, Pending Locator, then Submitted', () => {
    assert.deepEqual(REPORT_STAGES.map((s) => s.key), ['pending', 'locator', 'submitted', 'printed', 'signed', 'delivered']);
  });

  it('keeps ordinary pending and submitted records on their old stages', () => {
    assert.equal(isPending(pending), true);
    assert.equal(isPendingLocator(pending), false);
    assert.equal(stageKeyOf(pending), 'pending');
    assert.equal(stageKeyOf(printed), 'printed');
    assert.equal(isUnsubmitted(submitted), false);
    assert.equal(stageKeyOf(submitted), 'submitted');
  });

  it('treats a locator date with no submitted date as Pending Locator', () => {
    assert.equal(isPending(locator), false);
    assert.equal(isPendingLocator(locator), true);
    assert.equal(stageKeyOf(locator), 'locator');
  });

  it('moves a locator case to Submitted once a submitted date is entered', () => {
    assert.equal(stageKeyOf({ ...locator, submitted: '2026-12-12' }), 'submitted');
  });

  it('keeps Pending Locator out of the normal lists and counts', () => {
    const rows = [pending, locator, submitted, printed];
    assert.deepEqual(normalRows(rows).map((r) => r.rr), ['RR-P', 'RR-S', 'RR-R']);
    assert.deepEqual(locatorRows(rows).map((r) => r.rr), ['RR-L']);
    assert.deepEqual(stageCounts(rows), { pending: 1, locator: 1, submitted: 1, printed: 1, signed: 0, delivered: 0 });
    assert.equal(headlineCounts(rows, 'all').pending, 1);
    assert.equal(headlineCounts(rows, 'all').locator, 1);
    assert.equal(filterRows(rows, { stage: 'pending' }).length, 1);
    assert.equal(filterRows(rows, { stage: 'locator' })[0].rr, 'RR-L');
  });

  it('reads an optional locator column and still accepts the old eight-column paste', () => {
    const oldPaste = readSheet('1\tRR-100\t\t\t\t\tAli\tYes');
    assert.equal(oldPaste.records[0].locator, '');
    assert.equal(stageKeyOf(oldPaste.records[0]), 'pending');
    const locatorPaste = readSheet('2\tRR-200\t\t\t\t\t\t\t01/12/2026');
    assert.equal(locatorPaste.records[0].locator, '2026-12-01');
    assert.equal(stageKeyOf(locatorPaste.records[0]), 'locator');
    const { record } = clean({ rr: 'RR-300', locator: '2026-12-02' });
    assert.equal(record.locator, '2026-12-02');
    assert.match(toCsv([{ no: '1', rr: 'RR-200', locator: '2026-12-01', submitted: '', printed: '', signed: '', delivered: '', to: '', receiverSign: '' }]), /Pending Locator Date/);
  });
});
