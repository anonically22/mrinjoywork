import test from 'node:test';
import assert from 'node:assert/strict';
import { computeDeadlines } from '../src/lib/deadlines.js';

const RULES = {
  patent: {
    code: 'patent',
    term_basis: 'from_filing',
    term_years: 20,
    author_life_plus_years: null,
    renewal_kind: 'annual_fee',
    renewal_period_years: null,
    max_total_years: 20,
    annual_fee_from_year: 3,
    window_before_months: 0,
    grace_after_months: 6,
    verified_on: null
  },
  trademark: {
    code: 'trademark',
    term_basis: 'from_filing',
    term_years: 10,
    author_life_plus_years: null,
    renewal_kind: 'term_renewal',
    renewal_period_years: 10,
    max_total_years: null,
    annual_fee_from_year: null,
    window_before_months: 6,
    grace_after_months: 6,
    verified_on: null
  },
  design: {
    code: 'design',
    term_basis: 'from_registration',
    term_years: 10,
    author_life_plus_years: null,
    renewal_kind: 'extension',
    renewal_period_years: 5,
    max_total_years: 15,
    annual_fee_from_year: null,
    window_before_months: 6,
    grace_after_months: 6,
    verified_on: null
  },
  copyright: {
    code: 'copyright',
    term_basis: 'author_life_plus',
    term_years: null,
    author_life_plus_years: 60,
    renewal_kind: 'none',
    renewal_period_years: null,
    max_total_years: null,
    annual_fee_from_year: null,
    window_before_months: 0,
    grace_after_months: 0,
    verified_on: null
  },
  gi: {
    code: 'gi',
    term_basis: 'from_registration',
    term_years: 10,
    author_life_plus_years: null,
    renewal_kind: 'term_renewal',
    renewal_period_years: 10,
    max_total_years: null,
    annual_fee_from_year: null,
    window_before_months: 6,
    grace_after_months: 6,
    verified_on: null
  }
};

test('patent filed 2026-01-15: expiry 2046-01-15, first annual fee 2028-01-15, grace 2046-07-15', () => {
  const { deadlines } = computeDeadlines(
    { application_date: '2026-01-15', type_data: {} },
    RULES.patent
  );

  const expiry = deadlines.find((d) => d.kind === 'term_expiry');
  const grace = deadlines.find((d) => d.kind === 'grace_ends');
  const annuals = deadlines.filter((d) => d.kind === 'annual_fee_due');

  assert.equal(expiry?.due_date, '2046-01-15');
  assert.equal(grace?.due_date, '2046-07-15');
  assert.equal(annuals.length, 18); // years 3..20
  assert.equal(annuals[0].due_date, '2028-01-15');
  assert.equal(annuals[annuals.length - 1].due_date, '2045-01-15');
  assert.ok(expiry.label.startsWith('(unverified rule) '));
});

test('trademark filed 2026-03-01: expiry 2036-03-01, window 2035-09-01, grace 2036-09-01', () => {
  const { deadlines } = computeDeadlines(
    { application_date: '2026-03-01', grant_date: '2026-03-01', type_data: {} },
    RULES.trademark
  );

  const win = deadlines.find((d) => d.kind === 'renewal_window_opens');
  const expiry = deadlines.find((d) => d.kind === 'term_expiry');
  const grace = deadlines.find((d) => d.kind === 'grace_ends');

  assert.equal(win?.due_date, '2035-09-01');
  assert.equal(expiry?.due_date, '2036-03-01');
  assert.equal(grace?.due_date, '2036-09-01');
});

test('design registered 2026-06-10: expiry 2036-06-10, grace 2036-12-10, extension 2041-06-10', () => {
  const { deadlines } = computeDeadlines(
    { application_date: '2025-11-01', grant_date: '2026-06-10', type_data: {} },
    RULES.design
  );

  const expiry = deadlines.find((d) => d.kind === 'term_expiry');
  const grace = deadlines.find((d) => d.kind === 'grace_ends');
  const renewal = deadlines.find((d) => d.kind === 'renewal_due');

  assert.equal(expiry?.due_date, '2036-06-10');
  assert.equal(grace?.due_date, '2036-12-10');
  assert.equal(renewal?.due_date, '2041-06-10');
});

test('copyright author died 1990-05-04: expiry 2050-12-31', () => {
  const { deadlines, markers } = computeDeadlines(
    {
      application_date: '2026-01-01',
      type_data: { author_death_date: '1990-05-04' }
    },
    RULES.copyright
  );

  assert.deepEqual(markers, []);
  assert.equal(deadlines.length, 1);
  assert.equal(deadlines[0].kind, 'term_expiry');
  assert.equal(deadlines[0].due_date, '2050-12-31');
});

test('gi registered 2026-02-01: expiry 2036-02-01', () => {
  const { deadlines } = computeDeadlines(
    { application_date: '2025-05-01', grant_date: '2026-02-01', type_data: {} },
    RULES.gi
  );

  const expiry = deadlines.find((d) => d.kind === 'term_expiry');
  assert.equal(expiry?.due_date, '2036-02-01');
});

test('copyright without author death date returns marker and no expiry', () => {
  const { deadlines, markers } = computeDeadlines(
    { application_date: '2026-01-01', type_data: {} },
    RULES.copyright
  );

  assert.equal(deadlines.length, 0);
  assert.ok(markers.includes('Needs author death date'));
});

test('verified rule omits (unverified rule) prefix', () => {
  const { deadlines } = computeDeadlines(
    { application_date: '2026-01-01', type_data: { author_death_date: '1990-05-04' } },
    { ...RULES.copyright, verified_on: '2026-12-06' }
  );

  assert.equal(deadlines[0].label, 'Term expiry');
});
