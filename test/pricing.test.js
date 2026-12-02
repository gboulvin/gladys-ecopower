import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  brusselsDay,
  cheapestWindow,
  consumptionPrice,
  hasTomorrow,
  injectionPrice,
  nextSlot,
  slotAt,
} from '../src/pricing.js';
import { normalizeConfig } from '../src/config.js';

const H = 3_600_000;
const T0 = Date.UTC(2026, 0, 10, 10);
const config = normalizeConfig({ vat: 10, price_factor: 1.1, margin: 5, injection_fee: 2 });

test('consumptionPrice is (spot x factor + margin) x (1 + VAT) in EUR/kWh', () => {
  // (0.1 x 1.1 + 0.05) x 1.1 = 0.176
  assert.equal(consumptionPrice(100, config), 0.176);
  assert.equal(consumptionPrice(-50, normalizeConfig({ vat: 0 })), -0.05);
});

test('injectionPrice takes the fee off the spot price', () => {
  assert.equal(injectionPrice(100, config), 0.08);
});

test('slotAt and nextSlot find the current and the following hour', () => {
  const slots = [0, 1, 2].map((i) => ({ start: T0 + i * H, price: i }));
  assert.equal(slotAt(slots, T0 + 30 * 60_000).price, 0);
  assert.equal(nextSlot(slots, T0 + 30 * 60_000).price, 1);
  assert.equal(slotAt(slots, T0 + 5 * H), undefined);
  assert.equal(nextSlot(slots, T0 + 2 * H), undefined);
});

test('hasTomorrow follows the Brussels calendar day', () => {
  // 23:30 UTC on Jan 10 is already Jan 11 in Brussels.
  const slots = [{ start: Date.UTC(2026, 0, 10, 22), price: 1 }];
  assert.equal(brusselsDay(Date.UTC(2026, 0, 10, 23, 30)), '2026-01-11');
  assert.equal(hasTomorrow(slots, Date.UTC(2026, 0, 10, 12)), false);
  slots.push({ start: Date.UTC(2026, 0, 10, 23), price: 1 });
  assert.equal(hasTomorrow(slots, Date.UTC(2026, 0, 10, 12)), true);
});

test('cheapestWindow finds the cheapest run of consecutive hours', () => {
  const prices = [90, 40, 30, 80, 20, 100];
  const slots = prices.map((price, i) => ({ start: T0 + i * H, price }));
  const plain = normalizeConfig({ vat: 0 });
  const window = cheapestWindow(slots, plain, { hours: 2, withinHours: 24, now: T0 });
  assert.deepEqual(window, { start: T0 + H, end: T0 + 3 * H, average: 0.035 });
});

test('cheapestWindow honors the search horizon and gaps, and returns null when nothing fits', () => {
  const slots = [
    { start: T0, price: 50 },
    { start: T0 + 2 * H, price: 1 }, // a gap: not contiguous with the first
  ];
  assert.equal(cheapestWindow(slots, config, { hours: 2, withinHours: 24, now: T0 }), null);
  assert.equal(cheapestWindow(slots, config, { hours: 1, withinHours: 1, now: T0 }).start, T0);
  assert.equal(cheapestWindow([], config, { hours: 1, withinHours: 24, now: T0 }), null);
});
