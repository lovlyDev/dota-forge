import type { L } from '../i18n';

export type RosterHero = { id: string; name: L; attribute: string; roles: string[] };

const root = new URL(import.meta.env.BASE_URL + 'dota-assets/', document.baseURI);

export function heroPortrait(id: string) {
  return new URL('portraits/' + encodeURIComponent(id) + '.png', root).href;
}

export async function valveRoster(signal: AbortSignal): Promise<{ heroes: RosterHero[] }> {
  const response = await fetch(new URL('heroes/index.json', root), {signal});
  if (!response.ok) throw new Error('Valve roster: ' + response.status);
  return response.json();
}
