import { GearSixIcon } from '@phosphor-icons/react/dist/csr/GearSix';
import { IconButton, Tab } from './ui/Controls';
import { ArrowSquareOutIcon } from '@phosphor-icons/react/dist/csr/ArrowSquareOut';
import { GlobeIcon } from '@phosphor-icons/react/dist/csr/Globe';
import { useLang } from './i18n';
import { ForgeSelect } from './ForgeSelect';

export type ForgeTab = 'heroes' | 'builds' | 'collection';

export function ForgeTopBar({ tab, onTab, onSettings }: { onSettings(): void; tab: ForgeTab; onTab(tab: ForgeTab): void }) {
  const { lang, setLang, t } = useLang();
  const copy = (ru: string, en: string) => t({ ru, en });
  return (
    <header className="df-topbar">
      <a className="df-brand" href="./" aria-label="Dota Forge" onClick={event => {
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onTab('heroes');
      }}>
        <img className="df-emblem" src={import.meta.env.BASE_URL + 'brand-icon.svg'} alt="" width="34" height="30" />
        <img className="df-wordmark" src={import.meta.env.BASE_URL + 'wordmark.svg'} alt="" width="88" height="17" />
      </a>
      <nav className="df-nav" aria-label={copy('Разделы', 'Sections')}>
        {([['heroes','Герои','Heroes'],['builds','Мои сборки','My builds'],['collection','Коллекция','Collection']] as const).map(([id,ru,en]) =>
          <Tab key={id} aria-pressed={tab === id} onClick={() => onTab(id)}>{copy(ru,en)}</Tab>)}
      </nav>
      <div className="p-top-tools"><IconButton aria-label={copy('Настройки графики','Graphics settings')} onClick={onSettings}><GearSixIcon aria-hidden="true"/></IconButton><ForgeSelect className="df-lang" icon={GlobeIcon} aria-label={copy('Язык', 'Language')} value={lang} onChange={e => setLang(e.target.value as 'ru' | 'en')}>
        <option value="ru">RU</option><option value="en">EN</option>
      </ForgeSelect><a className="df-portfolio" href="https://lovlydev.ru/" aria-label={copy('Портфолио', 'Portfolio')} title={copy('Портфолио', 'Portfolio')}><span>{copy('Портфолио', 'Portfolio')}</span><ArrowSquareOutIcon aria-hidden="true" /></a></div>
    </header>
  );
}
