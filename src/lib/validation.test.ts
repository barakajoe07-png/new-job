import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampNumber,
  clampStr,
  formatKes,
  isValidFirestoreId,
  sanitizeIdSegment,
  toKenyanShillings,
} from './validation';

test('toKenyanShillings converts CAD, EUR, USD, and KES accurately', () => {
  assert.equal(toKenyanShillings(4500, 'KES'), 4500);
  assert.equal(toKenyanShillings(100, 'USD'), 13000);
  assert.equal(toKenyanShillings(100, 'CAD'), 9500);
  assert.equal(toKenyanShillings(100, 'EUR'), 14000);
});

test('formatKes formats rounded KSh amounts with commas', () => {
  assert.equal(formatKes(12500, 'KES'), 'KSh 12,500');
  assert.equal(formatKes(100, 'USD'), 'KSh 13,000');
});

test('clampStr trims and truncates safely', () => {
  assert.equal(clampStr('  Nairobi  ', 20), 'Nairobi');
  assert.equal(clampStr('abcdefghij', 5), 'abcde');
  assert.equal(clampStr(null, 5), '');
});

test('clampNumber enforces finite bounds', () => {
  assert.equal(clampNumber(Number.NaN, 1, 10), 1);
  assert.equal(clampNumber(-5, 0, 60), 0);
  assert.equal(clampNumber(99, 0, 60), 60);
  assert.equal(clampNumber(12, 0, 60), 12);
});

test('sanitizeIdSegment and isValidFirestoreId work consistently', () => {
  const sanitized = sanitizeIdSegment('app job/01@test');
  assert.equal(sanitized, 'app_job_01_test');
  assert.equal(isValidFirestoreId(sanitized), true);
  assert.equal(isValidFirestoreId('bad id!'), false);
});
