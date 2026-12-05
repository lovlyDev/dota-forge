export const marketplaces = [
  { id: 'lis', name: 'LIS-SKINS', origin: 'https://lis-skins.com' },
  { id: 'market', name: 'Market Dota 2', origin: 'https://market.dota2.net' },
  { id: 'wax', name: 'Waxpeer', origin: 'https://waxpeer.com' },
] as const;

export type Marketplace = typeof marketplaces[number];
export type MarketSnapshot = { asOf: number; offers: Map<string, Offer> };
type Offer = { amount: number; url: string; name: string };

function marketKey(name: string) {
  return name.normalize('NFKC').replace(/[‘’]/g, "'").replace(/[‐‑–—]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase();
}

export async function fetchMarket(market: Marketplace, signal: AbortSignal): Promise<MarketSnapshot> {
  const response = await fetch(import.meta.env.BASE_URL + 'market-prices/' + market.id + '.json', { signal });
  if (!response.ok) throw new Error('Price list unavailable');
  const snapshot = await response.json() as { asOf: number; offers: [string, [number, string]][] };
  if (!Number.isFinite(snapshot.asOf) || !Array.isArray(snapshot.offers)) throw new Error('Invalid price list');
  const offers = new Map<string, Offer>();
  for (const [name, [amount, path]] of snapshot.offers) {
    if (typeof name !== 'string' || typeof path !== 'string' || !Number.isSafeInteger(amount) || amount <= 0) continue;
    const url = new URL(path, market.origin);
    if (url.origin !== market.origin) continue;
    const key = marketKey(name);
    const current = offers.get(key);
    if (!current || amount < current.amount) offers.set(key, { name, amount, url: url.href });
  }
  if (!offers.size) throw new Error('Empty price list');
  return { asOf: snapshot.asOf, offers };
}

const qualityPrefixes = ['Inscribed ', 'Autographed ', 'Exalted '];
const hasQuality = /^(?:Inscribed|Autographed|Exalted|Genuine|Corrupted|Frozen|Elder|Heroic|Unusual|Legacy|Cursed|Auspicious) /i;

export function bestOffer(snapshot: MarketSnapshot | undefined, name: string) {
  if (!snapshot) return;
  const names = hasQuality.test(name) ? [name] : [name, ...qualityPrefixes.map(prefix => prefix + name)];
  let best: Offer | undefined;
  for (const candidate of names) {
    const offer = snapshot.offers.get(marketKey(candidate));
    if (offer && (!best || offer.amount < best.amount)) best = offer;
  }
  return best;
}

export function totalFor(amounts: (number | undefined)[]) {
  let total = 0;
  let found = 0;
  for (const amount of amounts) {
    if (amount === undefined) continue;
    total += amount;
    found++;
  }
  return { total, found };
}
