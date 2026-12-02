// -----------------------------------------------------------------------------
// Entry point of the Ecopower integration for Gladys.
//
// SDK wiring only: the handlers are registered BEFORE connect(); the prices,
// the device and the scene logic live in src/. The Gladys supervisor provides
// GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and GLADYS_INTEGRATION_SELECTOR:
// `new GladysIntegration()` reads them.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import {
  DEVICE_BLUEPRINTS,
  buildDiscoveredDevices,
  findBlueprintByDevice,
} from './src/devices/index.js';
import { market, refreshPrices } from './src/market.js';
import { publishPrices } from './src/devices/tariff.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// Discovery: Gladys asks for the list of devices.
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
});

// Polling: Gladys asks to refresh a device (once a minute).
gladys.onPoll(async (device) => {
  const blueprint = findBlueprintByDevice(gladys, device);
  if (blueprint && typeof blueprint.onPoll === 'function') {
    await blueprint.onPoll(gladys, config);
  }
});

// Manifest actions: buttons of the Configuration screen.
for (const blueprint of DEVICE_BLUEPRINTS) {
  for (const [actionKey, handler] of Object.entries(blueprint.actions ?? {})) {
    gladys.onAction(actionKey, () => handler(gladys, { config }));
  }
}

// Scene actions.
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}

// Dashboard widgets.
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, config }),
  );
}

// Fetch the prices now and report the status of the service in the Configuration screen.
async function syncPrices() {
  if (!config.entsoe_token) {
    await gladys.setConnectionStatus(false, {
      en: 'Enter your ENTSO-E token in the configuration.',
      fr: 'Saisissez votre jeton ENTSO-E dans la configuration.',
      de: 'Geben Sie Ihr ENTSO-E-Token in der Konfiguration ein.',
      es: 'Introduzca su token de ENTSO-E en la configuración.',
    });
    return;
  }
  await refreshPrices(market, config, { force: true }).catch(() => {});
  await publishPrices(gladys, config);
  if (market.lastError) {
    await gladys.setConnectionStatus(false, {
      en: `ENTSO-E: ${market.lastError}`,
      fr: `ENTSO-E : ${market.lastError}`,
      de: `ENTSO-E: ${market.lastError}`,
      es: `ENTSO-E: ${market.lastError}`,
    });
  } else {
    await gladys.setConnectionStatus(true);
  }
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  // Prices shown depend on the config: publish them again.
  market.published.clear();
  await syncPrices();
  refreshWidgets(gladys);
});

gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
    market.published.clear();
    await syncPrices();
    refreshWidgets(gladys);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Initialisierung fehlgeschlagen, prüfen Sie die Logs der Integration.',
        es: 'La inicialización falló, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Ecopower integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
