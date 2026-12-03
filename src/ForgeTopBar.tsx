import { ArrowSquareOutIcon } from '@phosphor-icons/react/dist/csr/ArrowSquareOut';
import { GlobeIcon } from '@phosphor-icons/react/dist/csr/Globe';
import { useLang } from './i18n';
import { ForgeSelect } from './ForgeSelect';
import forgeLogo from './forge-logo.png';

export type ForgeTab = 'heroes' | 'builds' | 'collection';

export function ForgeTopBar({ tab, onTab }: { tab: ForgeTab; onTab(tab: ForgeTab): void }) {
  const { lang, setLang, t } = useLang();
  const copy = (ru: string, en: string) => t({ ru, en });
  return (
    <header className="df-topbar">
      <a className="df-brand" href="./" aria-label="Dota Forge">
        <span className="df-wordmark"><img src={forgeLogo} alt="" decoding="async" /></span>
        <span className="df-emblem"><img src={forgeLogo} alt="" decoding="async" /></span>
      </a>
      <nav className="df-nav" aria-label={copy('Разделы', 'Sections')}>
        {([['heroes','Герои','Heroes'],['builds','Мои сборки','My builds'],['collection','Коллекция','Collection']] as const).map(([id,ru,en]) =>
          <button key={id} aria-pressed={tab === id} onClick={() => onTab(id)}>{copy(ru,en)}</button>)}
      </nav>
      <a className="df-portfolio" href="https://lovlydev.ru/">{copy('Портфолио', 'Portfolio')} <ArrowSquareOutIcon aria-hidden="true" /></a>
      <ForgeSelect className="df-lang" icon={GlobeIcon} aria-label={copy('Язык', 'Language')} value={lang} onChange={e => setLang(e.target.value as 'ru' | 'en')}>
        <option value="ru">RU</option><option value="en">EN</option>
      </ForgeSelect>
    </header>
  );
}
