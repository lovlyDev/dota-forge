import { ArrowArcLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowArcLeft';
import { ArrowArcRightIcon } from '@phosphor-icons/react/dist/csr/ArrowArcRight';
import { CameraIcon } from '@phosphor-icons/react/dist/csr/Camera';
import { ImageIcon } from '@phosphor-icons/react/dist/csr/Image';
import { MagnifyingGlassPlusIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlassPlus';
import { PauseIcon } from '@phosphor-icons/react/dist/csr/Pause';
import { PlayIcon } from '@phosphor-icons/react/dist/csr/Play';
import { StarIcon } from '@phosphor-icons/react/dist/csr/Star';
import { UsersThreeIcon } from '@phosphor-icons/react/dist/csr/UsersThree';
import { useEffect, useRef, useState } from 'react';
import { useLang } from './i18n';
import type { RosterHero, useForge } from './useForge';
import { Attribute } from './Roster';
import { ForgeSelect } from './ForgeSelect';
import { sharedOutfit } from './library';

export function HeroStage({ f, hero, rosterOpen, favorite, onFavorite, onOpenRoster, onRetry, setStatus }: {
  f: ReturnType<typeof useForge>; hero?: RosterHero; rosterOpen: boolean; favorite: boolean;
  onFavorite(): void; onOpenRoster(): void; onRetry(address?: string): void; setStatus(text: string): void;
}) {
  const { t } = useLang();
  const copy = (ru: string, en: string) => t({ ru, en });
  const stage = useRef<HTMLElement>(null);
  const [cinematic, setCinematic] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [background, setBackground] = useState('mist');
  const [customBackground, setCustomBackground] = useState('');
  const backgroundInput = useRef<HTMLInputElement>(null);
  useEffect(() => { setZoom(1); f.zoom(1); }, [f.hero]);

  useEffect(() => () => { if (customBackground) URL.revokeObjectURL(customBackground); }, [customBackground]);

  async function loadBackground(file?: File) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif|avif)$/.test(file.type) || file.size > 15 * 1024 * 1024) {
      setStatus(copy('Выберите PNG, JPG, WebP, GIF или AVIF до 15 МБ', 'Choose a PNG, JPG, WebP, GIF or AVIF up to 15 MB'));
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const picture = new Image();
      picture.src = url;
      await picture.decode();
      setCustomBackground(url);
      setBackground('custom');
      setStatus('');
    } catch {
      URL.revokeObjectURL(url);
      setStatus(copy('Не удалось открыть изображение', 'Could not open the image'));
    }
  }

  useEffect(() => {
    const exit = () => { if (!document.fullscreenElement) setCinematic(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setCinematic(false); };
    document.addEventListener('fullscreenchange', exit);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('fullscreenchange', exit);
      document.removeEventListener('keydown', escape);
    };
  }, []);

  async function cinemode() {
    if (cinematic) {
      if (document.fullscreenElement === stage.current) await document.exitFullscreen();
      setCinematic(false);
    } else {
      setCinematic(true);
      try { await stage.current?.requestFullscreen?.(); } catch { /* use the viewport overlay */ }
    }
  }

  return (
      <section ref={stage} className={'df-stage' + (cinematic ? ' df-cinematic' : '')} aria-label={copy('3D-сцена', '3D stage')}>
        <header className="df-stage-head">
          <div className="df-hero-heading">
            {hero && <Attribute id={hero.attribute} />}
            <h1>{hero ? t(hero.name) : 'Juggernaut'}</h1>
            {hero && <button className="df-icon df-star" aria-pressed={favorite} aria-label={copy('Избранный герой', 'Favorite hero')} onClick={() => onFavorite()}><StarIcon aria-hidden="true" weight={favorite ? 'fill' : 'regular'} /></button>}
          </div>
          <div className="df-stage-actions">
            {!rosterOpen && !cinematic && <button className="df-action" onClick={() => onOpenRoster()}><UsersThreeIcon aria-hidden="true" />{copy('Герои', 'Heroes')}</button>}
            <button className="df-action" onClick={() => void cinemode()} aria-pressed={cinematic}><CameraIcon aria-hidden="true" />{cinematic ? copy('Выйти', 'Exit') : 'Cinematic'}</button>
          </div>
        </header>
        <div className="df-viewport" data-background={background}>
          <div className="df-stage-light" aria-hidden="true" />
          {background === 'custom' && customBackground && <img className="df-custom-background" src={customBackground} alt="" />}
          <canvas ref={f.canvas} aria-label={copy('Модель героя. Перетяните для поворота', 'Hero model. Drag to rotate')} />
          {!f.ready && <div className="df-scene-status" role="status">
            {f.error === 'scene' ? <>
              <p>{copy('Сцена недоступна. Проверьте WebGL и интернет.', 'Scene unavailable. Check WebGL and your connection.')}</p>
              <button onClick={() => { const saved = sharedOutfit(location.hash); onRetry(saved?.hero === f.hero ? saved.address : undefined); }}>{copy('Повторить', 'Retry')}</button>
            </> : <p>{f.rosterError ? copy('Каталог недоступен', 'Catalog unavailable') : copy('Загрузка модели…', 'Loading model…')}{f.progress !== undefined && ' ' + f.progress + '%'}</p>}
          </div>}
          {f.previewing && <p className="df-preview" role="status">{copy('Предпросмотр предмета', 'Item preview')}</p>}
        </div>
        <div className="df-camera">
          <button className="df-icon" disabled={!f.ready} aria-label={copy('Повернуть влево', 'Rotate left')} onClick={() => f.rotate(-Math.PI / 6)}><ArrowArcLeftIcon aria-hidden="true" weight="bold" /></button>
          <button className="df-icon" disabled={!f.ready} aria-label={copy('Повернуть вправо', 'Rotate right')} onClick={() => f.rotate(Math.PI / 6)}><ArrowArcRightIcon aria-hidden="true" weight="bold" /></button>
          <label className="df-zoom"><MagnifyingGlassPlusIcon aria-hidden="true" weight="bold" /><input type="range" min=".6" max="2.4" step=".1" value={zoom} disabled={!f.ready} aria-label={copy('Масштаб героя', 'Hero zoom')}
            onChange={e => { const value = Number(e.target.value); setZoom(value); f.zoom(value); }} /></label>
          <ForgeSelect icon={CameraIcon} aria-label={copy('Камера', 'Camera')} value="" disabled={!f.ready} onChange={e => {
            if (!e.target.value) return; f.camera(Number(e.target.value)); setZoom(1); f.zoom(1);
          }}>
            <option value="">{copy('Камера', 'Camera')}</option>
            <option value="0">{copy('Спереди', 'Front')}</option><option value="1.5708">{copy('Сбоку', 'Side')}</option><option value="3.1416">{copy('Сзади', 'Back')}</option>
          </ForgeSelect>
          <ForgeSelect icon={PlayIcon} aria-label={copy('Анимация', 'Animation')} disabled={!f.ready || f.busy}
            value={f.animations.some(a => a.name === f.animation) ? f.animation : ''} onChange={e => f.play(e.target.value)}>
            <option value="">{copy('Анимация', 'Animation')}</option>
            {f.animations.map(a => <option key={a.name} value={a.name}>{a.name.replaceAll('_', ' ')}</option>)}
          </ForgeSelect>
          <button className="df-icon" disabled={!f.ready} aria-pressed={f.paused} aria-label={f.paused ? copy('Продолжить', 'Resume') : copy('Пауза', 'Pause')} onClick={f.togglePause}>{f.paused ? <PlayIcon aria-hidden="true" weight="fill" /> : <PauseIcon aria-hidden="true" weight="fill" />}</button>
          <ForgeSelect icon={ImageIcon} aria-label={copy('Фон сцены', 'Scene backdrop')} value={background} onChange={e => {
            if (e.target.value === 'upload') backgroundInput.current?.click();
            else setBackground(e.target.value);
          }}>
            <option value="mist">{copy('Дымка', 'Mist')}</option><option value="cold">{copy('Холодный', 'Cold')}</option><option value="neutral">{copy('Нейтральный', 'Neutral')}</option>
            <option value="vault">{copy('Кузница', 'Forge vault')}</option>
            {customBackground && <option value="custom">{copy('Мой фон', 'My backdrop')}</option>}
            <option value="upload">{copy('Загрузить свой фон…', 'Upload a backdrop…')}</option>
          </ForgeSelect>
          <input ref={backgroundInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" hidden onChange={e => {
            void loadBackground(e.currentTarget.files?.[0]); e.currentTarget.value = '';
          }} />
        </div>
      </section>
  );
}
