// -----------------------------------------------------------------------------
// Scene actions: refresh the prices, find the cheapest window. Declared in the
// manifest `scene_actions`, registered by index.js with `gladys.onSceneAction`.
// The triggers are fired by the poll (src/market.js), never from here: an event
// fired as a consequence of an action could loop through a scene.
// -----------------------------------------------------------------------------

import { market, refreshPrices } from './market.js';
import { publishPrices } from './devices/tariff.js';
import { cheapestWindow, consumptionPrice, slotAt } from './pricing.js';

const iso = (ms) => new Date(ms).toISOString();

export const SCENE_ACTIONS = {
  async refresh_prices(gladys, { config }) {
    await refreshPrices(market, config, { force: true });
    await publishPrices(gladys, config);
    const slot = slotAt(market.slots, Date.now());
    return {
      slots: market.slots.length,
      current_price: slot ? consumptionPrice(slot.price, config) : null,
    };
  },

  async find_cheapest_window(gladys, { fields, config }) {
    // Prices may be missing right after a start: try once, quietly.
    await refreshPrices(market, config);
    const window = cheapestWindow(market.slots, config, {
      hours: Number(fields.hours ?? 2),
      withinHours: Number(fields.within_hours ?? 24),
      now: Date.now(),
    });
    // Not a failure: a scene action is never a condition, the author gates on `found`.
    if (!window) return { found: false, start: '', end: '', average_price: null };
    return {
      found: true,
      start: iso(window.start),
      end: iso(window.end),
      average_price: window.average,
    };
  },
};
