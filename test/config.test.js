import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values and coerces form strings to numbers', () => {
  const config = normalizeConfig({ entsoe_token: ' abc ', vat: '21', margin: '1.5' });
  assert.equal(config.entsoe_token, 'abc');
  assert.equal(config.vat, 21);
  assert.equal(config.margin, 1.5);
  assert.equal(config.price_factor, DEFAULT_CONFIG.price_factor);
});

test('normalizeConfig falls back to the default on a non-numeric value', () => {
  assert.equal(normalizeConfig({ vat: 'abc' }).vat, DEFAULT_CONFIG.vat);
});
