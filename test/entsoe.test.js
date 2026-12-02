import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchDayAheadPrices, formatPeriod, parsePrices } from '../src/entsoe.js';
import { fakeFetch, priceDocument } from './helpers.js';

const START = Date.UTC(2026, 0, 10, 23);

test('formatPeriod writes UTC yyyyMMddHHmm', () => {
  assert.equal(formatPeriod(START), '202601102300');
});

test('parsePrices reads hourly points', () => {
  const slots = parsePrices(priceDocument(START, [50, -5, 80]));
  assert.deepEqual(slots, [
    { start: START, price: 50 },
    { start: START + 3_600_000, price: -5 },
    { start: START + 7_200_000, price: 80 },
  ]);
});

test('parsePrices averages 15-minute points per hour', () => {
  const slots = parsePrices(priceDocument(START, [10, 20, 30, 40, 100, 100, 100, 100], 'PT15M'));
  assert.deepEqual(
    slots.map((s) => s.price),
    [25, 100],
  );
});

test('parsePrices repeats the previous price for omitted positions', () => {
  const xml =
    '<TimeSeries><Period><timeInterval><start>2026-01-10T23:00Z</start><end>2026-01-11T02:00Z</end></timeInterval><resolution>PT60M</resolution>' +
    '<Point><position>1</position><price.amount>40</price.amount></Point>' +
    '<Point><position>3</position><price.amount>60</price.amount></Point></Period></TimeSeries>';
  assert.deepEqual(
    parsePrices(xml).map((s) => s.price),
    [40, 40, 60],
  );
});

test('parsePrices turns an Acknowledgement document into an error', () => {
  const xml =
    '<Acknowledgement_MarketDocument><Reason><code>999</code><text>No matching data</text></Reason></Acknowledgement_MarketDocument>';
  assert.throws(() => parsePrices(xml), /No matching data/);
});

test('fetchDayAheadPrices asks the Belgian day-ahead prices with the token', async () => {
  const fetchImpl = fakeFetch(priceDocument(START, [1, 2]));
  const slots = await fetchDayAheadPrices('secret', START, START + 86_400_000, fetchImpl);
  assert.equal(slots.length, 2);
  const url = new URL(fetchImpl.calls[0]);
  assert.equal(url.searchParams.get('securityToken'), 'secret');
  assert.equal(url.searchParams.get('documentType'), 'A44');
  assert.equal(url.searchParams.get('in_Domain'), '10YBE----------2');
  assert.equal(url.searchParams.get('periodStart'), '202601102300');
});

test('fetchDayAheadPrices explains a missing token, a refused token and an HTTP error', async () => {
  await assert.rejects(fetchDayAheadPrices('', 0, 1, fakeFetch('')), /token missing/);
  await assert.rejects(fetchDayAheadPrices('x', 0, 1, fakeFetch('', 401)), /refused the token/);
  await assert.rejects(fetchDayAheadPrices('x', 0, 1, fakeFetch('', 500)), /HTTP 500/);
});
