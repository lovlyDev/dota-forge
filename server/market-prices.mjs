const refreshInterval = 2 * 60_000;
const failureBackoff = 30_000;
const maxStaleAge = 3 * 60 * 60_000;
const scaled = dollars => Math.round(Number(dollars) * 1000);
const waxPath = name => name.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const marketKey = name => name.normalize('NFKC').replace(/[‘’]/g, "'").replace(/[‐‑–—]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase();
const qualityPrefixes = ['Inscribed ', 'Autographed ', 'Exalted '];
const hasQuality = /^(?:Inscribed|Autographed|Exalted|Genuine|Corrupted|Frozen|Elder|Heroic|Unusual|Legacy|Cursed|Auspicious) /i;

const providers = {
  lis: {
    origin: 'https://lis-skins.com',
    url: 'https://lis-skins.com/market_export_json/dota2.json',
    rows: data => data.filter(row => row.count > 0).map(row => [row.name, scaled(row.price), row.url]),
  },
  market: {
    origin: 'https://market.dota2.net',
    url: 'https://market.dota2.net/api/v2/prices/class_instance/USD.json',
    time: data => Number(data.time) * 1000,
    rows: data => {
      if (!data.success || data.currency !== 'USD') throw new Error('Invalid Market Dota 2 response');
      return Object.entries(data.items).map(([id, row]) => [
        row.market_hash_name,
        scaled(row.price),
        /^\d+_\d+$/.test(id) && row.market_hash_name
          ? `/en/item/${id.replace('_', '-')}-${encodeURIComponent(row.market_hash_name.replace(/ /g, '+'))}` : '',
      ]);
    },
  },
  wax: {
    origin: 'https://waxpeer.com',
    url: 'https://api.waxpeer.com/v1/prices?game=dota2&minified=1',
    rows: data => {
      if (!data.success) throw new Error('Invalid Waxpeer response');
      return data.items.filter(row => row.count > 0).map(row => {
        const slug = waxPath(row.name);
        return [row.name, Number(row.min), slug ? `/dota2/${slug}/item` : ''];
      });
    },
  },
};

async function loadProvider(provider) {
  const response = await fetch(provider.url, { signal: AbortSignal.timeout(12_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  const offers = new Map();
  for (const [name, amount, path] of provider.rows(data)) {
    if (typeof name !== 'string' || !name.trim() || !Number.isSafeInteger(amount) || amount <= 0 || !path) continue;
    const url = URL.parse(path, provider.origin);
    if (url?.origin !== provider.origin) continue;
    const key = marketKey(name);
    const current = offers.get(key);
    if (!current || amount < current.amount) offers.set(key, { name, amount, url: url.href });
  }
  const asOf = provider.time ? provider.time(data) : Date.now();
  if (!Number.isFinite(asOf) || asOf <= 0 || !offers.size) throw new Error('No valid price data');
  return { asOf, offers };
}

const markets = Object.entries(providers).map(([id, provider]) => ({
  id, provider, data: undefined, pending: undefined, next: 0, failed: false,
}));

async function getProvider(market) {
  if (market.pending) return market.pending;
  if (Date.now() < market.next) return market.data;
  market.pending = loadProvider(market.provider).then(data => {
    market.data = data;
    market.failed = false;
    market.next = Date.now() + refreshInterval;
    return data;
  }, error => {
    market.failed = true;
    market.next = Date.now() + failureBackoff;
    console.warn(`Prices: ${market.id}: ${error.message}`);
    return market.data;
  }).finally(() => { market.pending = undefined; });
  return market.pending;
}

function bestOffer(offers, name) {
  const names = hasQuality.test(name) ? [name] : [name, ...qualityPrefixes.map(prefix => prefix + name)];
  let best;
  for (const candidate of names) {
    const offer = offers.get(marketKey(candidate));
    if (offer && (!best || offer.amount < best.amount)) best = offer;
  }
  return best;
}

const allowedOrigins = new Set((process.env.MARKET_CORS_ORIGINS ??
  'https://dota.lovlydev.ru,http://dota.lovlydev.ru,https://lovlydev.github.io').split(',').map(origin => origin.trim()));

let exchange;
let exchangeRequest;
let nextExchangeRefresh = 0;

async function getExchange() {
  if (exchangeRequest) return exchangeRequest;
  if (Date.now() < nextExchangeRefresh) return exchange;
  exchangeRequest = (async () => {
    try {
      const response = await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json', {
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)) throw new Error('Invalid rate date');
      const rates = Object.fromEntries(['RUB', 'UAH', 'EUR', 'KZT'].flatMap(code => {
        const rate = data.usd?.[code.toLowerCase()];
        return Number.isFinite(rate) && rate > 0 ? [[code, rate]] : [];
      }));
      if (!Object.keys(rates).length) throw new Error('No supported exchange rates');
      exchange = { date: data.date, rates };
      nextExchangeRefresh = Date.now() + 60 * 60_000;
    } catch (error) {
      console.warn('Exchange rates:', error.message);
      nextExchangeRefresh = Date.now() + 60_000;
    }
    return exchange;
  })().finally(() => { exchangeRequest = undefined; });
  return exchangeRequest;
}

export async function marketPricesMiddleware(request, response, next) {
  const url = new URL(request.url, 'http://localhost');
  if (url.pathname !== '/api/prices') { next(); return; }
  const origin = request.headers.origin;
  response.setHeader('Vary', 'Origin');
  if (origin && allowedOrigins.has(origin)) response.setHeader('Access-Control-Allow-Origin', origin);
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Content-Type', 'application/json; charset=utf-8');

  const send = (status, data) => {
    response.statusCode = status;
    response.end(JSON.stringify(data));
  };
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    send(405, { error: 'method_not_allowed' });
    return;
  }
  const names = [...new Set(url.searchParams.getAll('item').map(item => item.trim()))];
  if (!names.length || names.length > 32 || names.some(name => !name || name.length > 160)) {
    send(400, { error: 'invalid_items' });
    return;
  }
  const prices = Promise.all(markets.map(async market => {
    const data = await getProvider(market);
    if (!data || Date.now() - data.asOf > maxStaleAge) return [market.id, null];
    return [market.id, {
      asOf: data.asOf,
      stale: market.failed,
      offers: names.flatMap(name => {
        const offer = bestOffer(data.offers, name);
        return offer ? [[name, offer]] : [];
      }),
    }];
  }));
  const [results, conversion] = await Promise.all([prices, getExchange()]);
  send(200, { markets: Object.fromEntries(results), exchange: conversion ?? null });
}
