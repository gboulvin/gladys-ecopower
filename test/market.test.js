import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createMarket, emitTransitions, refreshPrices, TRIGGERS } from '../src/market.js';
import { normalizeConfig } from '../src/config.js';
import { fakeFetch, priceDocument } from './helpers.js';

const H = 3_600_000;
// Midnight UTC: tomorrow's prices (UTC day +1) are in Brussels' next day for the late hours.
const DAY = Date.UTC(2026, 0, 10);
const config = normalizeConfig({ entsoe_token: 'tok', vat: 0, cheap_threshold: 10 });
const flat = (prices) => prices.map((price, i) => ({ start: DAY + i * H, price }));

test('refreshPrices fetches when empty, then waits before retrying', async () => {
  const state = createMarket();
  const fetchImpl = fakeFetch(priceDocument(DAY, [50, 60]));
  assert.equal(await refreshPrices(state, config, { now: DAY + H, fetchImpl }), true);
  assert.equal(state.slots.length, 2);
  // Fresh and covering "now": no call.
  assert.equal(await refreshPrices(state, config, { now: DAY + H + 60_000, fetchImpl }), false);
  assert.equal(fetchImpl.calls.length, 1);
});

test('a failed poll refresh keeps the old prices and backs off 10 minutes', async () => {
  const state = createMarket();
  state.slots = flat([50]);
  const failing = fakeFetch('', 500);
  const now = DAY + 2 * H; // no slot covers it: a fetch is due
  assert.equal(await refreshPrices(state, config, { now, fetchImpl: failing }), false);
  assert.match(state.lastError, /HTTP 500/);
  assert.equal(state.slots.length, 1);
  await refreshPrices(state, config, { now: now + 60_000, fetchImpl: failing });
  assert.equal(failing.calls.length, 1, 'no hammering');
  await refreshPrices(state, config, { now: now + 11 * 60_000, fetchImpl: failing });
  assert.equal(failing.calls.length, 2);
});

test('a forced refresh throws on failure', async () => {
  await assert.rejects(
    refreshPrices(createMarket(), config, { force: true, fetchImpl: fakeFetch('', 401) }),
    /refused the token/,
  );
});

test('tomorrow is looked for after 12:30 UTC only, every 30 minutes', async () => {
  const state = createMarket();
  state.slots = flat(Array.from({ length: 23 }, () => 50));
  state.fetchedAt = DAY + 10 * H;
  const fetchImpl = fakeFetch(
    priceDocument(
      DAY,
      Array.from({ length: 48 }, () => 50),
    ),
  );
  await refreshPrices(state, config, { now: DAY + 11 * H, fetchImpl });
  assert.equal(fetchImpl.calls.length, 0, 'too early');
  await refreshPrices(state, config, { now: DAY + 13 * H, fetchImpl });
  assert.equal(fetchImpl.calls.length, 1);
  await refreshPrices(state, config, { now: DAY + 13 * H + 60_000, fetchImpl });
  assert.equal(fetchImpl.calls.length, 1, 'tomorrow is known now');
});

test('transitions fire once per change, and never on the first evaluation', async () => {
  const gladys = createFakeGladys();
  const state = createMarket();
  // Hour 0: 100 EUR/MWh (0.10, at the threshold: cheap); 1: 200; 2: -20 (negative, cheap); 3: -20.
  state.slots = flat([200, 200, -20, -20]);
  const run = (hour) =>
    emitTransitions(gladys, state, config, { now: DAY + hour * H, deviceId: 'dev' });

  await run(0);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'startup baseline');
  await run(1);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'nothing changed');
  await run(2);
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.key),
    [TRIGGERS.NEGATIVE_PRICE, TRIGGERS.CHEAP_PERIOD],
  );
  await run(3);
  assert.equal(gladys.fake.sceneEvents.length, 2, 'still negative: no new event');
  const { data } = gladys.fake.sceneEvents[0];
  assert.equal(data.device, 'dev');
  assert.equal(data.price, -0.02);
});

test('tomorrow_prices_published fires when tomorrow shows up, with a summary', async () => {
  const gladys = createFakeGladys();
  const state = createMarket();
  const today = Array.from({ length: 23 }, () => 100); // up to 22:00 UTC = 23:00 Brussels
  state.slots = flat(today);
  const now = DAY + 14 * H;
  await emitTransitions(gladys, state, config, { now, deviceId: 'dev' });
  // Tomorrow in Brussels starts at 23:00 UTC.
  state.slots = flat([...today, ...Array.from({ length: 24 }, (_, i) => (i === 5 ? 10 : 100))]);
  await emitTransitions(gladys, state, config, { now, deviceId: 'dev' });
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, TRIGGERS.TOMORROW_PUBLISHED);
  assert.equal(event.data.min_price, 0.01);
  assert.equal(event.data.max_price, 0.1);
  assert.equal(typeof event.data.cheapest_start, 'string');
});
