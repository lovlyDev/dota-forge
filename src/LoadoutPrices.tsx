import { useEffect, useState } from 'react';
import { ArrowSquareOutIcon } from '@phosphor-icons/react/dist/csr/ArrowSquareOut';
import { Button } from './ui/Controls';
import { useLang, type L } from './i18n';
import { currencies, fetchPrices, marketplaces, totalFor, type Currency, type PriceResponse } from './media/marketPrices';
import { ForgeSelect } from './ForgeSelect';
import { useStored } from './library';
import type { useForge } from './useForge';

export function LoadoutPrices({ forge, hero, onBack }: { forge: ReturnType<typeof useForge>; hero?: L; onBack(): void }) {
  const { lang, t } = useLang();
  const copy = (ru: string, en: string) => t({ ru, en });
  const [result, setResult] = useState<{ key: string; data: PriceResponse | null }>();
  const [retry, setRetry] = useState(0);
  const [preferredCurrency, setCurrency] = useStored<Currency>('pricesCurrency', 'USD');
  const outfit = Object.entries(forge.activeWorn).flatMap(([slot, worn]) => {
    if (!worn) return [];
    const item = forge.catalog?.items[worn[0]];
    if (!item || item.default) return [];
    return [{
      slot,
      item,
      slotName: forge.catalog?.slots.find(entry => entry.name === slot)?.text,
      style: item.styles.find(entry => entry.index === worn[1]) ?? item.styles[0],
    }];
  });
  const hasItems = outfit.length > 0;
  const canCompare = hasItems && forge.ready;
  const query = new URLSearchParams([...new Set(outfit.map(row => row.item.name.en))].sort().map(name => ['item', name])).toString();
  const requestKey = query + ':' + retry;
  useEffect(() => {
    if (!canCompare) return;
    const controller = new AbortController();
    fetchPrices(query, controller.signal).then(
      data => { if (!controller.signal.aborted) setResult({ key: requestKey, data }); },
      () => { if (!controller.signal.aborted) setResult({ key: requestKey, data: null }); },
    );
    return () => controller.abort();
  }, [canCompare, query, requestKey]);

  const current = result?.key === requestKey ? result : undefined;
  const sources = current?.data?.markets;
  const exchange = current?.data?.exchange;
  const currency = currencies.includes(preferredCurrency) && exchange?.rates[preferredCurrency] ? preferredCurrency : 'USD';
  const rate = currency === 'USD' ? 1 : exchange?.rates[currency] ?? 1;

  const locale = lang === 'ru' ? 'ru-RU' : 'en-US';
  const decimals = { style: 'currency', currency, currencyDisplay: 'narrowSymbol' } as const;
  const standardMoney = new Intl.NumberFormat(locale, decimals);
  const preciseMoney = new Intl.NumberFormat(locale, { ...decimals, minimumFractionDigits: 3 });
  const money = (amount: number) => {
    const converted = amount / 1000 * rate;
    return (currency === 'USD' ? amount % 10 : converted < 0.01 ? 1 : 0)
      ? preciseMoney.format(converted) : standardMoney.format(converted);
  };
  const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const marketOffers = marketplaces.map(market => new Map(sources?.[market.id]?.offers));
  const rows = outfit.map(entry => {
    const offers = marketOffers.map(offers => offers.get(entry.item.name.en));
    const minimum = Math.min(...offers.map(offer => offer?.amount ?? Infinity));
    return { ...entry, offers, minimum: Number.isFinite(minimum) ? minimum : undefined };
  });
  const loading = !current;
  const failures = !!current && marketplaces.some(market => !sources?.[market.id]);
  const totalLabel = ({ total, found }: ReturnType<typeof totalFor>) => found ? money(total) : '—';
  const coverage = ({ found }: ReturnType<typeof totalFor>) => copy(
    `Оценено ${found} из ${rows.length}`, `${found} of ${rows.length} priced`,
  );
  const mixed = totalFor(rows.map(row => row.minimum));

  return <main className="df-prices" aria-labelledby="prices-title">
    <div className="df-prices-content">
      <header className="df-prices-heading">
        <div>
          <h1 id="prices-title">{copy('Стоимость сборки', 'Loadout cost')}</h1>
          {hero && <p>{t(hero)} · {copy('Текущая экипировка', 'Current equipment')}</p>}
        </div>
        {canCompare && <ForgeSelect aria-label={copy('Валюта', 'Currency')} value={currency} onChange={event => setCurrency(event.target.value as Currency)}>
          <option value="USD">USD · {copy('Доллар США', 'US dollar')}</option>
          {currencies.filter(code => code !== 'USD').map(code => <option key={code} value={code} disabled={!exchange?.rates[code]}>
            {code} · {copy({ RUB: 'Рубль', UAH: 'Гривна', EUR: 'Евро', KZT: 'Тенге' }[code], { RUB: 'Ruble', UAH: 'Hryvnia', EUR: 'Euro', KZT: 'Tenge' }[code])}
          </option>)}
        </ForgeSelect>}
      </header>
      {forge.busy || (!forge.ready && !forge.error && !forge.rosterError)
        ? <p className="df-prices-empty" role="status">{copy('Загружаем экипировку…', 'Loading equipment…')}</p>
        : !forge.ready
          ? <p className="df-prices-empty" role="status">{copy('Не удалось загрузить экипировку героя.', 'Could not load the hero’s equipment.')}</p>
          : !hasItems
            ? <div className="df-prices-empty"><h2>{copy('Нет косметических предметов', 'No cosmetics equipped')}</h2>
              <p>{copy('Надень предметы в Арсенале, чтобы сравнить цены.', 'Equip items in the Armory to compare prices.')}</p>
              <Button onClick={onBack}>{copy('Открыть Арсенал', 'Open Armory')}</Button></div>
            : <>
              <div className="df-prices-summaries" aria-label={copy('Итоги сравнения', 'Comparison totals')}>
                <div className="df-prices-summary" data-mixed>
                  <h2>{copy('Самая дешёвая корзина', 'Lowest combined cost')}</h2>
                  <strong>{totalLabel(mixed)}</strong>
                  <span>{coverage(mixed)} · {copy('по всем площадкам', 'across all markets')}</span>
                </div>
                {marketplaces.map((market, column) => {
                  const source = sources?.[market.id];
                  const sum = totalFor(rows.map(row => row.offers[column]?.amount));
                  return <div key={market.id} className="df-prices-summary">
                    <h2>{market.name}</h2>
                    <strong>{totalLabel(sum)}</strong>
                    <span>{loading ? copy('Загрузка…', 'Loading…') : source ? coverage(sum) : copy('Источник недоступен', 'Source unavailable')}</span>
                    {source && <time dateTime={new Date(source.asOf).toISOString()}>
                      {source.stale && copy('Из кэша · ', 'Cached · ')}{date.format(source.asOf)}
                    </time>}
                  </div>;
                })}
              </div>
              <div className="df-prices-section-heading">
                <h2>{copy('Предложения по предметам', 'Item offers')}</h2>
                <Button disabled={loading} onClick={() => setRetry(value => value + 1)}>
                  {failures ? copy('Повторить загрузку', 'Retry loading') : copy('Обновить', 'Refresh')}
                </Button>
              </div>
              {loading && <p className="df-prices-loading" role="status">{copy('Загружаем цены площадок…', 'Loading marketplace prices…')}</p>}
              <div className="df-prices-offers">
                <div className="df-prices-grid df-prices-columns" aria-hidden="true">
                  <span>{copy('Предмет', 'Item')}</span>
                  {marketplaces.map(market => <span key={market.id}>{market.name}</span>)}
                </div>
                <ul role="list">
                  {rows.map(row => <li className="df-prices-grid" key={row.slot}>
                    <div className="df-prices-item">
                      {row.style?.icon && <img src={row.style.icon} alt="" width="56" height="40" loading="lazy" />}
                      <div><h3>{t(row.item.name)}</h3>
                        <p>{[row.slotName && t(row.slotName), row.style?.name && t(row.style.name)].filter(Boolean).join(' · ')}</p></div>
                    </div>
                    {marketplaces.map((market, column) => {
                      const offer = row.offers[column];
                      const lowest = offer && offer.amount === row.minimum;
                      return <div className="df-prices-cell" key={market.id}>
                        <span className="df-prices-mobile-label">{market.name}</span>
                        {offer ? <a href={offer.url} target="_blank" rel="noopener noreferrer" data-lowest={lowest}
                          aria-label={`${market.name} · ${offer.name} · ${money(offer.amount)}${lowest ? copy(' · Минимальная цена', ' · Lowest price') : ''}`}>
                          <span>{money(offer.amount)}</span>
                          <ArrowSquareOutIcon aria-hidden="true" size={14} />
                        </a> : <span className="df-prices-no-offer" aria-label={market.name + ' · ' + copy('Нет данных о цене', 'No price available')}>—</span>}
                        {lowest && <span className="df-prices-lowest">{copy('Минимум', 'Lowest')}</span>}
                        {offer && offer.name !== row.item.name.en && <small>{offer.name}</small>}
                      </div>;
                    })}
                  </li>)}
                </ul>
              </div>
              <p className="df-prices-note">{copy(
                'Итоги включают только найденные предметы. Условия сделки, комиссии, стили и самоцветы уточняй на площадке.',
                'Totals include priced items only. Check availability, fees, styles and gems on the marketplace.',
              )}</p>
              {currency !== 'USD' && exchange && <p className="df-prices-note">
                {copy('Ориентировочная конвертация по курсу на', 'Estimated conversion at the rate dated')}{' '}
                <time dateTime={exchange.date}>{new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(exchange.date))}</time>
                {' · '}<a href="https://github.com/fawazahmed0/exchange-api" target="_blank" rel="noopener noreferrer">{copy('Источник курса', 'Rate source')}</a>
              </p>}
              {current?.data && !exchange && <p className="df-prices-note">{copy('Курс валют недоступен. Цены показаны в долларах США.', 'Exchange rates are unavailable. Prices are shown in US dollars.')}</p>}
            </>}
    </div>
  </main>;
}
