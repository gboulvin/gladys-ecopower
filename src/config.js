// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema`. This module provides the defaults and normalizes the object
// received from the SDK, so the rest of the code never deals with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest (checked by test/manifest.test.js).
export const DEFAULT_CONFIG = {
  entsoe_token: '',
  vat: 6, // percent
  price_factor: 1, // multiplier applied to the spot price
  margin: 0, // c€/kWh added to the (scaled) spot price, before VAT
  injection_fee: 0, // c€/kWh taken off the spot price when injecting
  cheap_threshold: 10, // c€/kWh (VAT included): "cheap" at or below
};

const number = (value, fallback) => {
  const parsed = Number(value ?? fallback);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    entsoe_token: String(raw.entsoe_token ?? '').trim(),
    vat: number(raw.vat, DEFAULT_CONFIG.vat),
    price_factor: number(raw.price_factor, DEFAULT_CONFIG.price_factor),
    margin: number(raw.margin, DEFAULT_CONFIG.margin),
    injection_fee: number(raw.injection_fee, DEFAULT_CONFIG.injection_fee),
    cheap_threshold: number(raw.cheap_threshold, DEFAULT_CONFIG.cheap_threshold),
  };
}
