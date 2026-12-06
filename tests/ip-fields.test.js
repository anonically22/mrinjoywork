import test from 'node:test';
import assert from 'node:assert/strict';
import { IP_FIELDS, isFieldVisible, validateTypeData } from '../public/shared/ip-fields.js';

test('every IP type defines fields and required metadata', () => {
  for (const type of ['patent', 'trademark', 'design', 'copyright', 'gi']) {
    assert.ok(Array.isArray(IP_FIELDS[type]), `Missing IP_FIELDS for ${type}`);
    assert.ok(IP_FIELDS[type].length > 0, `Empty IP_FIELDS for ${type}`);
    for (const f of IP_FIELDS[type]) {
      assert.ok(f.key && f.label && f.type);
    }
  }
});

test('validateTypeData strips unknown keys and keeps valid values', () => {
  const res = validateTypeData('patent', {
    inventors: 'Alice, Bob',
    filing_route: 'PCT national phase',
    pct_application_no: 'PCT/IN2026/000123',
    unknown_field: 'should-be-dropped'
  });

  assert.equal(res.ok, true);
  assert.deepEqual(res.data, {
    inventors: 'Alice, Bob',
    filing_route: 'PCT national phase',
    pct_application_no: 'PCT/IN2026/000123'
  });
});

test('showIf hides pct_application_no when filing_route is not PCT national phase', () => {
  const pctField = IP_FIELDS.patent.find((f) => f.key === 'pct_application_no');
  assert.equal(isFieldVisible(pctField, { filing_route: 'complete' }), false);
  assert.equal(isFieldVisible(pctField, { filing_route: 'PCT national phase' }), true);

  const res = validateTypeData('patent', {
    inventors: 'Alice',
    filing_route: 'complete',
    pct_application_no: 'PCT/IGNORED'
  });
  assert.equal(res.ok, true);
  assert.equal(res.data.pct_application_no, undefined);
});

test('validateTypeData rejects select value not in options and includes field name', () => {
  const res = validateTypeData('trademark', {
    mark_type: 'smell',
    classes: '9, 42'
  });
  assert.equal(res.ok, false);
  assert.equal(res.field, 'mark_type');
  assert.match(res.message, /mark_type/);
});

test('validateTypeData allows copyright without author_death_date', () => {
  const res = validateTypeData('copyright', {
    work_type: 'literary',
    author_name: 'Rabindranath'
  });
  assert.equal(res.ok, true);
  assert.equal(res.data.author_death_date, undefined);
});
