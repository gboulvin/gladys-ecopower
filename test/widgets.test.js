import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { PRICES_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { market } from '../src/market.js';
import { normalizeConfig } from '../src/config.js';
import { fakeFetch, priceDocument } from './helpers.js';

const gladys = createFakeGladys();
const config = normalizeConfig({ entsoe_token: 'tok' });
const widget = WIDGETS[PRICES_WIDGET];
const H = 3_600_000;

const getContent = () =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config });

function load(count = 30) {
  const start = Math.floor(Date.now() / H) * H;
  market.slots = Array.from({ length: count }, (_, i) => ({
    start: start + i * H,
    price: 50 + (i % 7) * 10,
  }));
  market.lastError = null;
}

test('the widget content is rendered exactly as sent', async () => {
  load();
  assert.deepEqual(validateWidgetContent(await getContent()), []);
});

test('the widget is valid with no price yet, and with a refresh failure', async () => {
  market.slots = [];
  market.lastError = 'boom';
  const content = await getContent();
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(
    content.components.some((c) => c.type === 'chart'),
    false,
  );
  market.lastError = null;
});

test('the chart shows the next hours, at most 24', async () => {
  load(40);
  const chart = (await getContent()).components.find((c) => c.type === 'chart');
  assert.equal(chart.series[0].points.length, 24);
});

test('the live tiles reference features the integration publishes', async () => {
  load();
  const featureIds = new Set(
    buildDiscoveredDevices(gladys, config).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tiles = (await getContent()).components.filter((c) => c.device_feature);
  assert.ok(tiles.length > 0);
  for (const tile of tiles) assert.ok(featureIds.has(tile.device_feature));
});

test('the refresh button fetches the prices and answers a short toast', async (t) => {
  load(0);
  t.mock.method(
    globalThis,
    'fetch',
    fakeFetch(priceDocument(Math.floor(Date.now() / H) * H, [10, 20])),
  );
  const buttons = (await getContent()).components.filter((c) => c.type === 'button');
  assert.equal(buttons.length, 1);
  const fresh = createFakeGladys();
  const message = await widget.action(fresh, {
    actionKey: buttons[0].action.key,
    params: {},
    settings: {},
    config,
  });
  assert.ok(message.en && message.en.length <= 200);
  assert.equal(market.slots.length, 2);
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    widget.action(gladys, { actionKey: 'unknown', params: {}, settings: {}, config }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
