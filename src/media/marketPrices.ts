export const marketplaces = [
  { id: 'lis', name: 'LIS-SKINS' },
  { id: 'market', name: 'Market Dota 2' },
  { id: 'wax', name: 'Waxpeer' },
] as const;

export const currencies = ['USD', 'RUB', 'UAH', 'EUR', 'KZT'] as const;
export type Currency = typeof currencies[number];
type MarketplaceId = typeof marketplaces[number]['id'];
type Offer = { amount: number; url: string; name: string };
type MarketPrices = { asOf: number; stale: boolean; offers: [string, Offer][] };
export type PriceResponse = {
  markets: Record<MarketplaceId, MarketPrices | null>;
  exchange: { date: string; rates: Partial<Record<Currency, number>> } | null;
};

export async function fetchPrices(items: string, signal: AbortSignal): Promise<PriceResponse> {
  const endpoint = import.meta.env.VITE_MARKET_API_URL || '/api/prices';
  const url = new URL(endpoint, location.origin);
  url.search = items;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Prices API unavailable');
  const payload = await response.json() as PriceResponse;
  if (!payload.markets) throw new Error('Invalid prices response');
  return payload;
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
