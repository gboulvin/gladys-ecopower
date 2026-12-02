// Shared fixtures: an ENTSO-E answer built without the network.
const HOUR_MS = 3_600_000;

/** A day-ahead document with one point per hour (`prices` in EUR/MWh). */
export function priceDocument(start, prices, resolution = 'PT60M') {
  const stepMs = resolution === 'PT15M' ? 900_000 : HOUR_MS;
  const end = start + prices.length * stepMs;
  const iso = (ms) => new Date(ms).toISOString().slice(0, 16) + 'Z';
  const points = prices
    .map((p, i) => `<Point><position>${i + 1}</position><price.amount>${p}</price.amount></Point>`)
    .join('');
  return `<Publication_MarketDocument><TimeSeries><Period><timeInterval><start>${iso(
    start,
  )}</start><end>${iso(end)}</end></timeInterval><resolution>${resolution}</resolution>${points}</Period></TimeSeries></Publication_MarketDocument>`;
}

/** A fetch stub answering `body`, recording the requested URLs. */
export function fakeFetch(body, status = 200) {
  const calls = [];
  const impl = async (url) => {
    calls.push(String(url));
    return { ok: status < 400, status, text: async () => body };
  };
  impl.calls = calls;
  return impl;
}
