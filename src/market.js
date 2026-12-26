// -----------------------------------------------------------------------------
// Market state: the day-ahead prices in memory, when to refresh them, and the
// scene events their changes produce.
//
// ENTSO-E publishes tomorrow's prices around 13:00 (Brussels time). Gladys
// polls once a minute, which costs nothing here: the poll only calls ENTSO-E
// when the cache is stale (see needsFetch).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { fetchDayAheadPrices } from './entsoe.js';
import { consumptionPrice, hasTomorrow, slotAt } from './pricing.js';

const logger = createLogger({ name: 'market' });

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
const REFRESH_AFTER_MS = 6 * 3_600_000;
// 12:30 UTC = 13:30 or 14:30 in Brussels: the publication is done by then.
const TOMORROW_AFTER_UTC_MINUTES = 12 * 60 + 30;

// Scene trigger keys, as declared in the manifest. Keys are forever.
export const TRIGGERS = {
  NEGATIVE_PRICE: 'negative_price',
  CHEAP_PERIOD: 'cheap_period_started',
  TOMORROW_PUBLISHED: 'tomorrow_prices_published',
};

export function createMarket() {
  return {
    slots: [],
    fetchedAt: 0,
    attemptedAt: 0,
    lastError: null,
    // Previous evaluation of the trigger conditions (null until the first one,
    // so a restart never fires a trigger).
    baseline: null,
    // Last value published per feature, to publish changes only.
    published: new Map(),
  };
}

export const market = createMarket();

function needsFetch(state, now) {
  const sinceAttempt = now - state.attemptedAt;
  if (state.slots.length === 0 || !slotAt(state.slots, now)) {
    return sinceAttempt >= 10 * MINUTE_MS;
  }
  if (now - state.fetchedAt >= REFRESH_AFTER_MS) return sinceAttempt >= 10 * MINUTE_MS;
  const minutesUtc = new Date(now).getUTCHours() * 60 + new Date(now).getUTCMinutes();
  if (minutesUtc >= TOMORROW_AFTER_UTC_MINUTES && !hasTomorrow(state.slots, now)) {
    return sinceAttempt >= 30 * MINUTE_MS;
  }
  return false;
}

/**
 * Refresh the prices when due (or when `force` is set).
 * A failed refresh keeps the previous prices; it throws when forced, and is
 * only logged otherwise (the next poll retries after a pause).
 * @returns {Promise<boolean>} true when ENTSO-E was called successfully
 */
export async function refreshPrices(
  state,
  config,
  { now = Date.now(), force = false, fetchImpl } = {},
) {
  if (!force && !needsFetch(state, now)) return false;
  state.attemptedAt = now;
  const dayStart = Math.floor(now / DAY_MS) * DAY_MS;
  try {
    const slots = await fetchDayAheadPrices(
      config.entsoe_token,
      dayStart,
      dayStart + 2 * DAY_MS,
      fetchImpl,
    );
    if (slots.length === 0) throw new Error('ENTSO-E returned no price');
    state.slots = slots;
    state.fetchedAt = now;
    state.lastError = null;
    logger.info(`Fetched ${slots.length} hourly prices`);
    return true;
  } catch (err) {
    state.lastError = err.message;
    logger.warn(`Price refresh failed: ${err.message}`);
    if (force) throw err;
    return false;
  }
}

// Built once: each Intl.DateTimeFormat holds native memory the GC does not
// see, so creating one per call (here per slot) makes the container grow
// until it is killed.
const BRUSSELS_DAY_FORMAT = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' });

function tomorrowSummary(state, config, now) {
  const today = BRUSSELS_DAY_FORMAT.format(now);
  const prices = state.slots
    .filter((slot) => BRUSSELS_DAY_FORMAT.format(slot.start) > today)
    .map((slot) => ({ start: slot.start, price: consumptionPrice(slot.price, config) }));
  const cheapest = prices.reduce((a, b) => (b.price < a.price ? b : a));
  return {
    min_price: cheapest.price,
    max_price: Math.max(...prices.map((p) => p.price)),
    average_price: Number((prices.reduce((s, p) => s + p.price, 0) / prices.length).toFixed(5)),
    cheapest_start: new Date(cheapest.start).toISOString(),
  };
}

/**
 * Compare the conditions with the previous evaluation and fire one scene event
 * per transition. Never called from a scene action or a widget button: an
 * event fired as a consequence of a command could loop through a scene.
 */
export async function emitTransitions(gladys, state, config, { now = Date.now(), deviceId } = {}) {
  const slot = slotAt(state.slots, now);
  if (!slot) return;
  const price = consumptionPrice(slot.price, config);
  const current = {
    negative: slot.price < 0,
    cheap: price <= config.cheap_threshold / 100,
    tomorrow: hasTomorrow(state.slots, now),
  };
  const before = state.baseline;
  state.baseline = current;
  if (before === null) return;

  const base = { device: deviceId, price, spot_price: Number((slot.price / 1000).toFixed(5)) };
  if (current.negative && !before.negative) {
    await gladys.publishSceneEvent(TRIGGERS.NEGATIVE_PRICE, base);
  }
  if (current.cheap && !before.cheap) {
    await gladys.publishSceneEvent(TRIGGERS.CHEAP_PERIOD, base);
  }
  if (current.tomorrow && !before.tomorrow) {
    await gladys.publishSceneEvent(TRIGGERS.TOMORROW_PUBLISHED, {
      device: deviceId,
      ...tomorrowSummary(state, config, now),
    });
  }
}
