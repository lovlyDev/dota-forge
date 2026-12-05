import { ArrowArcLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowArcLeft';
import { ArrowArcRightIcon } from '@phosphor-icons/react/dist/csr/ArrowArcRight';
import { Button, Slider, IconButton, Separator, Switch } from './ui/Controls';
import { LoadingIndicator, Popover } from './ui/Surfaces';
import { animationLabel, animationGroup } from './media/animationLabel';
import { readBackdrop, saveBackdrop } from './media/customBackdrop';
import { SlidersHorizontalIcon } from '@phosphor-icons/react/dist/csr/SlidersHorizontal';
import { SunIcon } from '@phosphor-icons/react/dist/csr/Sun';
import { CameraIcon } from '@phosphor-icons/react/dist/csr/Camera';
import { EyeIcon } from '@phosphor-icons/react/dist/csr/Eye';
import { ImageIcon } from '@phosphor-icons/react/dist/csr/Image';
import { MagnifyingGlassPlusIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlassPlus';
import { PauseIcon } from '@phosphor-icons/react/dist/csr/Pause';
import { PlayIcon } from '@phosphor-icons/react/dist/csr/Play';
import { StarIcon } from '@phosphor-icons/react/dist/csr/Star';
import { UsersThreeIcon } from '@phosphor-icons/react/dist/csr/UsersThree';
import { SidebarSimpleIcon } from '@phosphor-icons/react/dist/csr/SidebarSimple';
import { RecordIcon } from '@phosphor-icons/react/dist/csr/Record';
import { StopIcon } from '@phosphor-icons/react/dist/csr/Stop';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLang } from './i18n';
import type { RosterHero, useForge } from './useForge';
import { Attribute } from './Roster';
import { ForgeSelect } from './ForgeSelect';
import { useStored } from './library';

export function HeroStage({ f, hero, rosterOpen, armoryOpen, favorite, visible, onFavorite, onOpenRoster, onOpenArmory, onRetry, setStatus }: {
  f: ReturnType<typeof useForge>; hero?: RosterHero; rosterOpen: boolean; armoryOpen: boolean; favorite: boolean; visible: boolean;
  onFavorite(): void; onOpenRoster(): void; onOpenArmory(): void; onRetry(): void; setStatus(text: string): void;
}) {
  const { lang, t } = useLang();
  const copy = (ru: string, en: string) => t({ ru, en });
  const animationOptions = useMemo(() => {
    const text = (ru: string, en: string) => lang === 'ru' ? ru : en;
    const groups = new Map<string, typeof f.animations>();
    const clipNames = new Set(f.animations.map(clip => clip.name.toLowerCase()));
    for (const clip of f.animations) {
      const group = animationGroup(clip.name, text);
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group)!.push(clip);
    }
    return [...groups].flatMap(([group, clips]) => clips.map(({ name }) => {
      const label = animationLabel(name, text);
      const alternate = /_anim$/i.test(name) && clipNames.has(name.toLowerCase().slice(0, -5));
      return <option data-group={group} key={name} value={name}
        data-trigger={label === name ? text('Техническая анимация', 'Technical animation') : undefined}>
        {label + (alternate && label !== name ? text(' · вариант', ' · variant') : '')}
      </option>;
    }));
  }, [f.animations, lang]);
  const stage = useRef<HTMLElement>(null);
  const [cinematic, setCinematic] = useState(false);
  const [studio, setStudio] = useStored<boolean>('studioLighting', true);
  const [pedestal, setPedestal] = useStored<boolean>('showPedestal', false);
  const [controls, setControls] = useState(true);
  const [recording, setRecording] = useState<'starting' | 'recording' | 'saving'>();
  const [seconds, setSeconds] = useState(0);
  const capture = useRef<AbortController | null>(null);
  const canRecord = typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;
  const recordingTime = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  const [background, setBackground] = useState(() => {
    try { return localStorage.getItem('forge.backdrop') || 'studio'; }
    catch { return 'studio'; }
  });
  useEffect(() => {
    try { localStorage.setItem('forge.backdrop',background); } catch { /* session-only backdrop */ }
  },[background]);
  const [customBackground, setCustomBackground] = useState('');
  const uploadVersion = useRef(0);
  const backgroundInput = useRef<HTMLInputElement>(null);
  useEffect(() => { f.studioLighting(studio); }, [studio]);
  useEffect(() => { f.showPedestal(pedestal); }, [pedestal]);

  useEffect(() => () => { if (customBackground) URL.revokeObjectURL(customBackground); }, [customBackground]);

  useEffect(() => {
    let active = true;
    const version = uploadVersion.current;
    void readBackdrop().catch(() => undefined).then(blob => {
      if (!active || version !== uploadVersion.current) return;
      if (blob) setCustomBackground(URL.createObjectURL(blob));
      else setBackground(current => current === 'custom' ? 'studio' : current);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!visible || !f.ready) capture.current?.abort();
  }, [visible, f.ready]);

  useEffect(() => {
    const stopWhenHidden = () => { if (document.hidden) capture.current?.abort(); };
    document.addEventListener('visibilitychange', stopWhenHidden);
    return () => {
      document.removeEventListener('visibilitychange', stopWhenHidden);
      const current = capture.current;
      capture.current = null;
      current?.abort();
    };
  }, []);

  async function toggleRecording() {
    if (capture.current) {
      setRecording('saving');
      capture.current.abort();
      return;
    }
    if (!f.canvas.current || !stage.current) return;
    const canvas = f.canvas.current;
    const element = stage.current;
    const session = new AbortController();
    capture.current = session;
    setSeconds(0);
    setRecording('starting');
    try {
      const { recordScene, downloadSceneVideo } = await import('./media/recordScene');
      await recordScene({
        canvas, stage: element, subscribe: f.subscribeFrame, signal: session.signal,
        onTime: setSeconds,
        onFinish: file => {
          if (capture.current !== session) return;
          capture.current = null;
          setRecording(undefined);
          if (file) downloadSceneVideo(file, f.hero);
          setStatus(file ? copy('Видео сохранено', 'Video saved') : copy('Не удалось записать видео', 'Could not record video'));
        },
      });
      if (!session.signal.aborted) setRecording('recording');
    } catch {
      if (capture.current !== session) return;
      capture.current = null;
      setRecording(undefined);
      if (!session.signal.aborted) setStatus(copy('Не удалось начать запись', 'Could not start recording'));
    }
  }

  async function loadBackground(file?: File) {
    if (!file) return;
    const version = ++uploadVersion.current;
    if (!/^image\/(png|jpeg|webp|gif|avif)$/.test(file.type) || file.size > 15 * 1024 * 1024) {
      setStatus(copy('Выберите PNG, JPG, WebP, GIF или AVIF до 15 МБ', 'Choose a PNG, JPG, WebP, GIF or AVIF up to 15 MB'));
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const picture = new Image();
      picture.src = url;
      await picture.decode();
      if (version !== uploadVersion.current) { URL.revokeObjectURL(url); return; }
      setCustomBackground(url);
      setBackground('custom');
      setStatus('');
      void saveBackdrop(file).catch(() => {
        if (version === uploadVersion.current) setStatus(copy('Фон доступен до закрытия страницы', 'This backdrop is available until the page closes'));
      });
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
      <section ref={stage} data-background={background} data-controls={controls && !cinematic} className={'df-stage' + (cinematic ? ' df-cinematic' : '')} aria-label={copy('3D-сцена', '3D stage')}
        onCopy={event => event.preventDefault()} onDragStart={event => event.preventDefault()}>
        <div className="df-stage-light" aria-hidden="true" />
        {background === 'custom' && customBackground && <img className="df-custom-background" src={customBackground} alt="" />}
        <header className="df-stage-head">
          {!rosterOpen && !cinematic && <IconButton onClick={onOpenRoster} aria-label={copy('Развернуть героев', 'Expand heroes')}><UsersThreeIcon aria-hidden="true" /></IconButton>}
          <div className="df-stage-title">
            <div className="df-hero-heading">
              {hero && <Attribute id={hero.attribute} />}
              <h1>{hero ? t(hero.name) : copy('3D-сцена', '3D stage')}</h1>
              {hero && <IconButton className="df-icon df-star" aria-pressed={favorite} aria-label={copy('Избранный герой', 'Favorite hero')} onClick={onFavorite}><StarIcon aria-hidden="true" weight={favorite ? 'fill' : 'regular'} /></IconButton>}
            </div>
            {!cinematic && f.previewing && <p className="df-preview" role="status">{copy('Предпросмотр предмета', 'Item preview')}</p>}
            {!cinematic && !f.previewing && f.limitedOutfit && <p className="df-preview" role="status">{copy('Часть ресурсов сборки недоступна в этой сцене', 'Some loadout assets are unavailable in this scene')}</p>}
          </div>
          <div className="df-stage-actions">
            {!armoryOpen && !cinematic && <IconButton onClick={onOpenArmory} aria-label={copy('Развернуть правую панель', 'Expand right panel')}><SidebarSimpleIcon aria-hidden="true" className="df-flip" /></IconButton>}
            {!cinematic && <IconButton aria-label={copy('Управление сценой','Scene controls')} aria-pressed={controls} onClick={() => setControls(!controls)}><SlidersHorizontalIcon aria-hidden="true"/></IconButton>}
            <Button className="df-record" data-recording={recording === 'recording'}
              aria-label={recording === 'recording' ? copy('Остановить запись', 'Stop recording') : copy('Записать видео', 'Record video')}
              title={canRecord ? copy('Запись 3D-сцены до 60 секунд', 'Record the 3D stage for up to 60 seconds') : copy('Браузер не поддерживает запись', 'Recording is unavailable in this browser')}
              disabled={!canRecord || recording === 'starting' || recording === 'saving' || (!recording && (!f.ready || f.busy))} onClick={() => void toggleRecording()}>
              {recording === 'recording' ? <><StopIcon weight="fill" aria-hidden="true" /><span>{recordingTime}</span></> : <RecordIcon aria-hidden="true" />}
            </Button>
            <button className="df-action df-cinema-trigger" onClick={() => void cinemode()} aria-pressed={cinematic}
              aria-label={cinematic ? copy('Выйти из кинорежима', 'Exit cinematic mode') : 'Cinematic mode'} title={cinematic ? copy('Выйти из кинорежима', 'Exit cinematic mode') : 'Cinematic mode'}>
              <EyeIcon aria-hidden="true" /><span>{cinematic ? copy('Выйти', 'Exit') : 'Cinematic'}</span>
            </button>
          </div>
        </header>
        <div className="df-viewport" data-ready={f.ready}>
          <canvas ref={f.canvas} aria-label={copy('Модель героя. Перетяните для поворота', 'Hero model. Drag to rotate')} />
          <div ref={f.sceneInteraction} className="df-scene-interaction" aria-hidden="true" />
          {!f.ready && <div className="df-scene-status" role="status">
            {f.error === 'scene' ? <>
              <p>{f.sceneTimedOut
                ? copy('Сервер ресурсов не успел загрузить модель. Попробуйте ещё раз или выберите другого героя.', 'The model download timed out. Try again or choose another hero.')
                : copy('Не удалось загрузить модель. Попробуйте ещё раз или выберите другого героя.', 'Could not load the model. Try again or choose another hero.')}</p>
              <Button onClick={onRetry}>{copy('Повторить', 'Retry')}</Button>
            </> : <LoadingIndicator>{f.rosterError ? copy('Каталог недоступен', 'Catalog unavailable') : copy('Загрузка модели…', 'Loading model…')}</LoadingIndicator>}
          </div>}
        </div>
        <div className="df-camera" data-geometry="console">
          <div className="p-console-group" role="group" aria-label={copy('Камера','Camera')}>
          <IconButton disabled={!f.ready} aria-label={copy('Повернуть влево', 'Rotate left')} onClick={() => f.rotate(-Math.PI / 6)}><ArrowArcLeftIcon aria-hidden="true" /></IconButton>
          <IconButton disabled={!f.ready} aria-label={copy('Повернуть вправо', 'Rotate right')} onClick={() => f.rotate(Math.PI / 6)}><ArrowArcRightIcon aria-hidden="true" /></IconButton>
          <label className="df-zoom"><MagnifyingGlassPlusIcon aria-hidden="true" weight="bold" /><Slider min=".6" max="2.4" step=".01" value={f.zoomLevel} disabled={!f.ready} aria-label={copy('Масштаб героя', 'Hero zoom')}
            onChange={e => f.zoom(Number(e.target.value))} /></label>
          <ForgeSelect icon={CameraIcon} aria-label={copy('Камера', 'Camera')} value="" disabled={!f.ready} onChange={e => {
            if (!e.target.value) return; f.camera(Number(e.target.value));
          }}>
            <option value="">{copy('Камера', 'Camera')}</option>
            <option value="0">{copy('Спереди', 'Front')}</option><option value="1.5708">{copy('Сбоку', 'Side')}</option><option value="3.1416">{copy('Сзади', 'Back')}</option>
          </ForgeSelect>
          </div>
          <Separator />
          <div className="p-console-group" role="group" aria-label={copy('Движение','Motion')}>
          <ForgeSelect searchLabel={copy('Поиск анимации','Find animation')} icon={PlayIcon} aria-label={copy('Анимация', 'Animation')} disabled={!f.ready || f.busy}
            value={f.animations.some(a => a.name === f.animation) ? f.animation : ''} onChange={e => f.play(e.target.value)}>
            <option value="">{copy('Анимация', 'Animation')}</option>
            {animationOptions}
          </ForgeSelect>
          <IconButton disabled={!f.ready} aria-pressed={f.paused} aria-label={f.paused ? copy('Продолжить', 'Resume') : copy('Пауза', 'Pause')} onClick={f.togglePause}>{f.paused ? <PlayIcon aria-hidden="true" weight="fill" /> : <PauseIcon aria-hidden="true" weight="fill" />}</IconButton>
          </div>
          <Separator />
          <div className="p-console-group" role="group" aria-label={copy('Окружение','Environment')}>
          <ForgeSelect icon={ImageIcon} aria-label={copy('Фон сцены', 'Scene backdrop')} value={background} disabled={!!recording} onChange={e => {
            if (e.target.value === 'upload') backgroundInput.current?.click();
            else { uploadVersion.current++; setBackground(e.target.value); }
          }}>
            <option value="studio">{copy('Студия','Studio')}</option>
            <option value="studio-classic">{copy('Студия с фоном','Studio backdrop')}</option>
            <option value="forge">{copy('Каменная кузница','Stone forge')}</option><option value="radiant">{copy('Храм Света','Radiant temple')}</option>
            <option value="dire">{copy('Зал Тьмы','Dire hall')}</option><option value="rim">{copy('Тёмная арена','Dark arena')}</option>
            <option value="mist">{copy('Дымка', 'Mist')}</option><option value="cold">{copy('Холодный', 'Cold')}</option><option value="neutral">{copy('Нейтральный', 'Neutral')}</option>
            <option value="sanctuary">{copy('Каменное святилище','Stone sanctuary')}</option>
            <option value="vault">{copy('Кузница', 'Forge vault')}</option>
            {customBackground && <option value="custom">{copy('Мой фон', 'My backdrop')}</option>}
            <option value="upload">{copy('Загрузить свой фон…', 'Upload a backdrop…')}</option>
          </ForgeSelect>
          <Popover label={copy('Освещение и подставка','Lighting and pedestal')} icon={<SunIcon aria-hidden="true"/>}>
            <Switch checked={studio} onChange={event => setStudio(event.target.checked)}>{copy('Студийный свет', 'Studio lighting')}</Switch>
            <Switch checked={pedestal} onChange={event => setPedestal(event.target.checked)}>{copy('Показывать подставку', 'Show pedestal')}</Switch>
          </Popover>
          </div>
          <input ref={backgroundInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" hidden onChange={e => {
            void loadBackground(e.currentTarget.files?.[0]); e.currentTarget.value = '';
          }} />
        </div>
      </section>
  );
}
