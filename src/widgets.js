// -----------------------------------------------------------------------------
// Dashboard widget: the electricity prices at a glance. Declared in the
// manifest `widgets`, registered by index.js with onWidgetGet / onWidgetAction.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, publishPrices, tariffIds } from './devices/tariff.js';
import { market, refreshPrices } from './market.js';
import { cheapestWindow, consumptionPrice, slotAt } from './pricing.js';

const logger = createLogger({ name: 'widgets' });

export const PRICES_WIDGET = 'prices';
const ACTIONS = { REFRESH: 'refresh' };

const HOUR_MS = 3_600_000;
const TIME_ZONE = 'Europe/Brussels';
const hourFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
});
const hhmm = (ms) => hourFormat.format(ms);

const text = (en, fr, de, es) => ({ en, fr, de, es });

export const WIDGETS = {
  [PRICES_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${PRICES_WIDGET}`);
      const now = Date.now();
      const ids = tariffIds(gladys);
      const upcoming = market.slots.filter((slot) => slot.start + HOUR_MS > now).slice(0, 24);
      const window = cheapestWindow(market.slots, config, { hours: 2, withinHours: 24, now });
      const current = slotAt(market.slots, now);

      const components = [
        // Live tiles, following the published states.
        {
          type: 'value',
          label: text('Price now', 'Prix actuel', 'Preis jetzt', 'Precio actual'),
          icon: 'zap',
          device_feature: ids.feature(FEATURE.PRICE),
        },
        {
          type: 'value',
          label: text('Next hour', 'Heure suivante', 'Nächste Stunde', 'Hora siguiente'),
          icon: 'clock',
          device_feature: ids.feature(FEATURE.NEXT_PRICE),
        },
      ];
      if (upcoming.length > 0) {
        components.push({
          type: 'chart',
          title: text('Next 24 h', 'Prochaines 24 h', 'Nächste 24 h', 'Próximas 24 h'),
          unit: '€/kWh',
          chart_type: 'line',
          now_marker: true,
          series: [
            {
              name: text('Price', 'Prix', 'Preis', 'Precio'),
              points: upcoming.map((slot) => ({
                t: new Date(slot.start).toISOString(),
                v: consumptionPrice(slot.price, config),
              })),
            },
          ],
        });
      }
      const items = [
        {
          label: text(
            'Cheapest 2 hours',
            '2 heures les moins chères',
            'Günstigste 2 Stunden',
            '2 horas más baratas',
          ),
          icon: 'trending-down',
          value: window ? `${hhmm(window.start)}-${hhmm(window.end)}` : '-',
          color: window ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
        },
        {
          label: text('Market price', 'Prix du marché', 'Marktpreis', 'Precio de mercado'),
          icon: 'bar-chart-2',
          value: current ? `${(current.price / 1000).toFixed(3)} EUR/kWh` : '-',
          color: current && current.price < 0 ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
        },
      ];
      if (market.lastError) {
        items.push({
          label: text(
            'Last refresh',
            'Dernière actualisation',
            'Letzte Aktualisierung',
            'Última actualización',
          ),
          icon: 'alert-triangle',
          value: text('Failed', 'Échec', 'Fehlgeschlagen', 'Fallido'),
          color: WIDGET_COLORS.DANGER,
        });
      }
      components.push({ type: 'status', items });
      components.push({
        type: 'button',
        label: text(
          'Refresh prices',
          'Actualiser les prix',
          'Preise aktualisieren',
          'Actualizar precios',
        ),
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: ACTIONS.REFRESH },
      });
      // Prices change every hour: the TTL keeps the computed parts fresh.
      return { ttl_seconds: 300, components };
    },

    async action(gladys, { actionKey, config }) {
      logger.info(`onWidgetAction <- ${PRICES_WIDGET}.${actionKey}`);
      if (actionKey !== ACTIONS.REFRESH) throw new Error(`Unknown widget action: ${actionKey}`);
      await refreshPrices(market, config, { force: true });
      await publishPrices(gladys, config);
      return text(
        'Prices updated.',
        'Prix actualisés.',
        'Preise aktualisiert.',
        'Precios actualizados.',
      );
    },
  },
};

/** Ask the core to re-pull the widgets now (after a config change). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
