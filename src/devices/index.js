// -----------------------------------------------------------------------------
// Device registry. Each device type lives in its own file and exposes:
//   - key, deviceExternalId(gladys), buildDevice(gladys, config)
//   - onPoll(gladys, config)   (optional): periodic read
//   - actions                  (optional): manifest action handlers, by key
//   - sceneTriggers            (optional): manifest `scene_triggers` keys fired
// -----------------------------------------------------------------------------

import { tariff } from './tariff.js';

export const DEVICE_BLUEPRINTS = [tariff];

// Every scene trigger key the devices fire: each one must be declared in the
// manifest `scene_triggers` field, or the core answers 404 (see the tests).
export const SCENE_TRIGGER_KEYS = DEVICE_BLUEPRINTS.flatMap((bp) => bp.sceneTriggers ?? []);

export function buildDiscoveredDevices(gladys, config) {
  return DEVICE_BLUEPRINTS.map((bp) => bp.buildDevice(gladys, config));
}

/** Find the blueprint that owns a device, from its external_id. */
export function findBlueprintByDevice(gladys, device) {
  return DEVICE_BLUEPRINTS.find((bp) => bp.deviceExternalId(gladys) === device.external_id);
}
