// -----------------------------------------------------------------------------
// Price maths. Spot prices come in EUR/MWh; everything the user sees is EUR/kWh.
// The consumer price is indicative: (spot x factor + margin) x (1 + VAT).
// -----------------------------------------------------------------------------

const HOUR_MS = 3_600_000;

const round = (value, digits = 5) => Number(value.toFixed(digits));

export function consumptionPrice(spotMwh, config) {
  const energy = (spotMwh / 1000) * config.price_factor + config.margin / 100;
  return round(energy * (1 + config.vat / 100));
}

export function injectionPrice(spotMwh, config) {
  return round(spotMwh / 1000 - config.injection_fee / 100);
}

export function slotAt(slots, now) {
  return slots.find((slot) => slot.start <= now && now < slot.start + HOUR_MS);
}

export function nextSlot(slots, now) {
  return slots.find((slot) => slot.start > now);
}

// Calendar day in Belgium, as yyyy-mm-dd (day-ahead prices follow local days).
const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Brussels',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
export const brusselsDay = (ms) => dayFormat.format(ms);

export function hasTomorrow(slots, now) {
  const today = brusselsDay(now);
  return slots.some((slot) => brusselsDay(slot.start) > today);
}

/**
 * Cheapest run of `hours` consecutive slots that starts within the next
 * `withinHours` hours and ends before the data does.
 * @returns {{ start: number, end: number, average: number } | null}
 */
export function cheapestWindow(slots, config, { hours, withinHours, now }) {
  const from = Math.floor(now / HOUR_MS) * HOUR_MS;
  const upcoming = slots.filter(
    (slot) => slot.start >= from && slot.start < from + withinHours * HOUR_MS,
  );
  let best = null;
  for (let i = 0; i + hours <= upcoming.length; i += 1) {
    const run = upcoming.slice(i, i + hours);
    const contiguous = run.every((slot, j) => slot.start === run[0].start + j * HOUR_MS);
    if (!contiguous) continue;
    const average = run.reduce((sum, s) => sum + consumptionPrice(s.price, config), 0) / hours;
    if (best === null || average < best.average) {
      best = { start: run[0].start, end: run[0].start + hours * HOUR_MS, average: round(average) };
    }
  }
  return best;
}
