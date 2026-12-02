// -----------------------------------------------------------------------------
// Device type: TARIFF. One virtual device carrying the electricity prices of
// the Belgian day-ahead market, in EUR/kWh: what a kWh costs now, what an
// injected kWh earns now, and what the next hour costs.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { emitTransitions, market, refreshPrices, TRIGGERS } from '../market.js';
import { consumptionPrice, injectionPrice, nextSlot, slotAt } from '../pricing.js';

const DEVICE_TYPE = 'tariff';
const logger = createLogger({ name: DEVICE_TYPE });

// Stable id of the one market the device follows: never change it, Gladys keys
// the device, its history and the scenes on it.
const PLATFORM_DEVICE_ID = 'be-day-ahead';

export const FEATURE = {
  PRICE: 'consumption-price',
  INJECTION: 'injection-price',
  NEXT_PRICE: 'next-price',
};

export const tariffIds = (gladys) => gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);

const priceFeature = (ids, key, name) => ({
  name,
  external_id: ids.feature(key),
  category: DEVICE_FEATURE_CATEGORIES.CURRENCY,
  type: DEVICE_FEATURE_TYPES.CURRENCY.DECIMAL,
  unit: DEVICE_FEATURE_UNITS.EURO,
  min: -10,
  max: 10,
  read_only: true,
  has_feedback: false,
  keep_history: true,
});

/**
 * Publish the prices of the current hour, for the features whose value changed.
 */
export async function publishPrices(gladys, config, state = market, now = Date.now()) {
  const slot = slotAt(state.slots, now);
  if (!slot) return;
  const ids = tariffIds(gladys);
  const next = nextSlot(state.slots, now);
  const values = {
    [FEATURE.PRICE]: consumptionPrice(slot.price, config),
    [FEATURE.INJECTION]: injectionPrice(slot.price, config),
    ...(next ? { [FEATURE.NEXT_PRICE]: consumptionPrice(next.price, config) } : {}),
  };
  const changed = Object.entries(values).filter(
    ([key, value]) => state.published.get(key) !== value,
  );
  if (changed.length === 0) return;
  await gladys.publishStates(
    changed.map(([key, value]) => ({ device_feature_external_id: ids.feature(key), state: value })),
  );
  for (const [key, value] of changed) state.published.set(key, value);
}

export const tariff = {
  key: DEVICE_TYPE,

  // Scene triggers this device fires (checked against the manifest by the tests).
  sceneTriggers: Object.values(TRIGGERS),

  deviceExternalId(gladys) {
    return tariffIds(gladys).device;
  },

  buildDevice(gladys) {
    const ids = tariffIds(gladys);
    return {
      name: 'Ecopower tariff',
      external_id: ids.device,
      // Polled each minute: cheap, the prices come from the cache and ENTSO-E
      // is only called when they are stale (see src/market.js).
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        priceFeature(ids, FEATURE.PRICE, 'Consumption price (EUR/kWh)'),
        priceFeature(ids, FEATURE.INJECTION, 'Injection price (EUR/kWh)'),
        priceFeature(ids, FEATURE.NEXT_PRICE, 'Next hour price (EUR/kWh)'),
      ],
    };
  },

  // Manifest actions owned by this device type: a button of the Configuration screen.
  actions: {
    async test_connection(gladys, { config }) {
      logger.info('Action test_connection -> live request to ENTSO-E');
      await refreshPrices(market, config, { force: true });
      await publishPrices(gladys, config);
      return {
        en: `ENTSO-E OK: ${market.slots.length} hourly prices received.`,
        fr: `ENTSO-E OK : ${market.slots.length} prix horaires reçus.`,
        de: `ENTSO-E OK: ${market.slots.length} Stundenpreise erhalten.`,
        es: `ENTSO-E OK: ${market.slots.length} precios horarios recibidos.`,
      };
    },
  },

  async onPoll(gladys, config) {
    await refreshPrices(market, config);
    await publishPrices(gladys, config);
    await emitTransitions(gladys, market, config, { deviceId: this.deviceExternalId(gladys) });
  },
};
