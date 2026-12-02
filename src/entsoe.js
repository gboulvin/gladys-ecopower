// -----------------------------------------------------------------------------
// ENTSO-E Transparency Platform client: day-ahead spot prices of Belgium.
// Dynamic tariffs such as Ecopower's are built on these prices. The API answers
// XML; the few fields we need are read with regular expressions, which keeps
// the integration free of any dependency.
// -----------------------------------------------------------------------------

const ENTSOE_URL = 'https://web-api.tp.entsoe.eu/api';
// EIC code of the Belgian bidding zone.
const BELGIUM_DOMAIN = '10YBE----------2';
const HOUR_MS = 3_600_000;

const pad = (n) => String(n).padStart(2, '0');

// ENTSO-E wants UTC timestamps as yyyyMMddHHmm.
export function formatPeriod(ms) {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(
    d.getUTCHours(),
  )}${pad(d.getUTCMinutes())}`;
}

const resolutionMinutes = (resolution) => {
  const match = /^PT(\d+)M$/.exec(resolution);
  return match ? Number(match[1]) : 60;
};

/**
 * Parse an A44 (day-ahead prices) document into hourly slots.
 * A 15-minute resolution is averaged per hour; positions the document omits
 * (the price did not change) repeat the previous one.
 * @returns {{ start: number, price: number }[]} `price` in EUR/MWh, `start` in ms
 */
export function parsePrices(xml) {
  if (/<Acknowledgement_MarketDocument/.test(xml)) {
    const reason = /<Reason>[\s\S]*?<text>([\s\S]*?)<\/text>/.exec(xml);
    throw new Error(reason ? reason[1].trim() : 'ENTSO-E returned no data');
  }
  const perHour = new Map();
  for (const series of xml.match(/<TimeSeries>[\s\S]*?<\/TimeSeries>/g) ?? []) {
    for (const period of series.match(/<Period>[\s\S]*?<\/Period>/g) ?? []) {
      const start = Date.parse(/<start>([^<]+)<\/start>/.exec(period)?.[1] ?? '');
      const end = Date.parse(/<end>([^<]+)<\/end>/.exec(period)?.[1] ?? '');
      const step =
        resolutionMinutes(/<resolution>([^<]+)<\/resolution>/.exec(period)?.[1]) * 60_000;
      if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
      const known = new Map();
      for (const point of period.match(/<Point>[\s\S]*?<\/Point>/g) ?? []) {
        const position = Number(/<position>(\d+)<\/position>/.exec(point)?.[1]);
        const amount = Number(/<price\.amount>([^<]+)<\/price\.amount>/.exec(point)?.[1]);
        if (Number.isFinite(position) && Number.isFinite(amount)) known.set(position, amount);
      }
      const count = Math.round((end - start) / step);
      let last;
      for (let position = 1; position <= count; position += 1) {
        last = known.get(position) ?? last;
        if (last === undefined) continue;
        const hour = Math.floor((start + (position - 1) * step) / HOUR_MS) * HOUR_MS;
        const bucket = perHour.get(hour) ?? [];
        bucket.push(last);
        perHour.set(hour, bucket);
      }
    }
  }
  return [...perHour.entries()]
    .sort(([a], [b]) => a - b)
    .map(([start, values]) => ({
      start,
      price: values.reduce((sum, v) => sum + v, 0) / values.length,
    }));
}

/**
 * Fetch the day-ahead prices between two instants.
 * `fetchImpl` is injectable so the tests never touch the network.
 */
export async function fetchDayAheadPrices(token, from, to, fetchImpl = fetch) {
  if (!token) throw new Error('ENTSO-E token missing');
  const url = new URL(ENTSOE_URL);
  url.search = new URLSearchParams({
    securityToken: token,
    documentType: 'A44',
    in_Domain: BELGIUM_DOMAIN,
    out_Domain: BELGIUM_DOMAIN,
    periodStart: formatPeriod(from),
    periodEnd: formatPeriod(to),
  }).toString();
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(20_000) });
  const body = await response.text();
  if (response.status === 401) throw new Error('ENTSO-E refused the token (401)');
  if (!response.ok && !/<Acknowledgement_MarketDocument/.test(body)) {
    throw new Error(`ENTSO-E answered HTTP ${response.status}`);
  }
  return parsePrices(body);
}
