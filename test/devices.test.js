import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_BLUEPRINTS,
  buildDiscoveredDevices,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import { FEATURE, publishPrices, tariff } from '../src/devices/tariff.js';
import { createMarket } from '../src/market.js';
import { normalizeConfig } from '../src/config.js';

const gladys = createFakeGladys();
const config = normalizeConfig({ vat: 0 });
const H = 3_600_000;
const NOW = Date.UTC(2026, 0, 10, 10, 30);
const hour = Math.floor(NOW / H) * H;

test('every blueprint exposes the required shape', () => {
  for (const bp of DEVICE_BLUEPRINTS) {
    assert.equal(typeof bp.key, 'string');
    assert.equal(typeof bp.deviceExternalId, 'function');
    assert.equal(typeof bp.buildDevice, 'function');
  }
});

test('Gladys accepts the discovery payload', async () => {
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices(buildDiscoveredDevices(fresh, config));
  assert.equal(fresh.fake.discoveredDevices.length, DEVICE_BLUEPRINTS.length);
});

test('every feature carries the columns Gladys needs to create it', () => {
  // Gladys stores them NOT NULL: a missing one fails with an HTTP 422 on "Add".
  for (const device of buildDiscoveredDevices(gladys, config)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min`);
      assert.ok(Number.isFinite(feature.max), `${where}: max`);
      assert.ok(feature.min <= feature.max, `${where}: min <= max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('the tariff device is polled and external ids are stable', () => {
  const device = tariff.buildDevice(gladys, config);
  assert.equal(device.should_poll, true);
  assert.equal(device.external_id, 'ext:test-integration:tariff:be-day-ahead');
  assert.equal(findBlueprintByDevice(gladys, device), tariff);
  assert.equal(findBlueprintByDevice(gladys, { external_id: 'other' }), undefined);
});

test('publishPrices publishes the current prices, then only what changed', async () => {
  const fresh = createFakeGladys();
  const state = createMarket();
  state.slots = [
    { start: hour, price: 100 },
    { start: hour + H, price: 200 },
    { start: hour + 2 * H, price: 200 },
  ];
  await publishPrices(fresh, config, state, NOW);
  assert.equal(fresh.fake.states.length, 3);
  const byId = Object.fromEntries(
    fresh.fake.states.map((s) => [s.device_feature_external_id, s.state]),
  );
  const ids = fresh.externalIds('tariff', 'be-day-ahead');
  assert.equal(byId[ids.feature(FEATURE.PRICE)], 0.1);
  assert.equal(byId[ids.feature(FEATURE.NEXT_PRICE)], 0.2);

  await publishPrices(fresh, config, state, NOW + 60_000);
  assert.equal(fresh.fake.states.length, 3, 'unchanged: nothing published');
  await publishPrices(fresh, config, state, NOW + H);
  // Price and injection move (0.1 -> 0.2); next hour stays 0.2.
  assert.equal(fresh.fake.states.length, 5);
});

test('publishPrices does nothing without a price for the current hour', async () => {
  const fresh = createFakeGladys();
  await publishPrices(fresh, config, createMarket(), NOW);
  assert.equal(fresh.fake.states.length, 0);
});
