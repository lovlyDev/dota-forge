import { mkdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const scaled = dollars => Math.round(Number(dollars) * 1000);
const waxPath = name => name.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function lisUrl(url) {
  const parsed = URL.parse(url);
  return parsed?.origin === 'https://lis-skins.com' && parsed.pathname.startsWith('/market/dota2/')
    ? parsed.pathname : '';
}

const providers = {
  lis: {
    url: 'https://lis-skins.com/market_export_json/dota2.json',
    rows: data => data.filter(row => row.count > 0).map(row => [row.name, scaled(row.price), lisUrl(row.url)]),
  },
  market: {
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

const target = process.argv[2] ?? 'public/market-prices';
await mkdir(target, { recursive: true });

async function download(provider) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(provider.url, { signal: AbortSignal.timeout(55_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      if (attempt === 1) throw error;
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
}

const results = await Promise.allSettled(Object.entries(providers).map(async ([id, provider]) => {
  const data = await download(provider);
  const offers = new Map();
  for (const [name, price, path] of provider.rows(data)) {
    if (typeof name !== 'string' || !name.trim() || !Number.isSafeInteger(price) || price <= 0 || !path) continue;
    const current = offers.get(name);
    if (!current || price < current[0]) offers.set(name, [price, path]);
  }
  const asOf = provider.time ? provider.time(data) : Date.now();
  if (!Number.isFinite(asOf) || asOf <= 0 || !offers.size) throw new Error(`${id}: no valid price data`);
  const file = join(target, id + '.json');
  await writeFile(file + '.tmp', JSON.stringify({ asOf, offers: [...offers] }));
  await rename(file + '.tmp', file);
  console.log(`${id}: ${offers.size} items, ${new Date(asOf).toISOString()}`);
}));

for (const [index, result] of results.entries()) {
  if (result.status === 'rejected') console.warn(Object.keys(providers)[index] + ': ' + result.reason.message);
}
if (results.every(result => result.status === 'rejected')) process.exitCode = 1;
