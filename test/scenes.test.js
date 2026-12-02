import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { market } from '../src/market.js';
import { normalizeConfig } from '../src/config.js';
import { fakeFetch, priceDocument } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ entsoe_token: 'tok', vat: 0 });
const H = 3_600_000;

const declaredOutputs = (key) =>
  manifest.scene_actions.find((a) => a.key === key).outputs.map((o) => o.key);

function withFetch(t, body, status = 200) {
  const stub = fakeFetch(body, status);
  t.mock.method(globalThis, 'fetch', stub);
  return stub;
}

function reset() {
  market.slots = [];
  market.fetchedAt = 0;
  market.attemptedAt = 0;
  market.lastError = null;
  market.published.clear();
}

test('refresh_prices fetches, publishes and returns the declared outputs', async (t) => {
  reset();
  const start = Math.floor(Date.now() / H) * H;
  withFetch(t, priceDocument(start - H, [10, 100, 200]));
  const gladys = createFakeGladys();
  const outputs = await SCENE_ACTIONS.refresh_prices(gladys, { fields: {}, config });
  assert.deepEqual(outputs, { slots: 3, current_price: 0.1 });
  for (const key of Object.keys(outputs))
    assert.ok(declaredOutputs('refresh_prices').includes(key));
  assert.equal(gladys.fake.states.length > 0, true);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'an action never fires a scene event');
});

test('refresh_prices fails when ENTSO-E refuses the token', async (t) => {
  reset();
  withFetch(t, '', 401);
  await assert.rejects(
    SCENE_ACTIONS.refresh_prices(createFakeGladys(), { fields: {}, config }),
    /refused the token/,
  );
});

test('find_cheapest_window returns the window through the declared outputs', async () => {
  reset();
  const start = Math.floor(Date.now() / H) * H;
  market.slots = [80, 20, 30, 90].map((price, i) => ({ start: start + i * H, price }));
  market.fetchedAt = Date.now();
  const outputs = await SCENE_ACTIONS.find_cheapest_window(createFakeGladys(), {
    fields: { hours: 2, within_hours: 24 },
    config,
  });
  assert.equal(outputs.found, true);
  assert.equal(outputs.start, new Date(start + H).toISOString());
  assert.equal(outputs.end, new Date(start + 3 * H).toISOString());
  assert.equal(outputs.average_price, 0.025);
  for (const key of Object.keys(outputs)) {
    assert.ok(declaredOutputs('find_cheapest_window').includes(key), `output ${key} declared`);
  }
});

test('find_cheapest_window reports found=false instead of failing', async () => {
  reset();
  market.slots = [{ start: Math.floor(Date.now() / H) * H, price: 5 }];
  market.fetchedAt = Date.now();
  const outputs = await SCENE_ACTIONS.find_cheapest_window(createFakeGladys(), {
    fields: { hours: 3, within_hours: 24 },
    config,
  });
  assert.equal(outputs.found, false);
});
