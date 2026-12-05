import { useEffect, useState, type RefObject } from 'react';
import { useLang } from '../i18n';
import { Dialog } from './Surfaces';
import { Button, Checkbox, Radio, Slider } from './Controls';

const levels = ['Performance','Standard','Cinematic'] as const;
type Quality = typeof levels[number];
type Graphics = { quality:Quality; motion:boolean; intensity:number; bloom:number };
const defaults: Graphics = { quality:'Standard', motion:true, intensity:.7, bloom:.22 };

export function useGraphics() {
  const [values,setValues] = useState<Graphics>(() => {
    try {
      const v = JSON.parse(localStorage.getItem('forge.graphics') || '{}');
      return {quality:levels.includes(v.quality) ? v.quality : defaults.quality,
        intensity:Number.isFinite(v.intensity) ? Math.min(1,Math.max(0,v.intensity)) : defaults.intensity,
        motion:typeof v.motion === 'boolean' ? v.motion : defaults.motion,
        bloom:Number.isFinite(v.bloom) ? Math.min(.6, Math.max(0,v.bloom)) : defaults.bloom};
    } catch { return defaults; }
  });
  useEffect(() => {
    try { localStorage.setItem('forge.graphics',JSON.stringify(values)); } catch { /* session-only preferences */ }
  },[values]);
  return {...values,update:(patch:Partial<Graphics>)=>setValues(prev=>({...prev,...patch}))};
}

export function GraphicsSettings({settings,dialogRef}:{
  settings:ReturnType<typeof useGraphics>; dialogRef:RefObject<HTMLDialogElement|null>;
}) {
  const {t}=useLang();
  return <Dialog ref={dialogRef} aria-labelledby="graphics-title" className="df-dialog p-graphics">
    <form method="dialog">
      <h2 id="graphics-title">{t({ru:'Настройки графики',en:'Graphics settings'})}</h2>
      <fieldset><legend>{t({ru:'Разрешение рендера',en:'Render resolution'})}</legend>
        {levels.map(level=><Radio key={level} name="ui-quality" checked={settings.quality===level}
          onChange={()=>settings.update({quality:level})}>{t({
            ru: {Performance:'Низкое', Standard:'Стандартное', Cinematic:'Высокое'}[level],
            en: {Performance:'Low', Standard:'Standard', Cinematic:'High'}[level],
          })}</Radio>)}
      </fieldset>
      <Checkbox checked={settings.motion} onChange={e=>settings.update({motion:e.target.checked})}>{t({ru:'Анимации интерфейса',en:'Interface animations'})}</Checkbox>
      <label>{t({ru:'Заполняющий свет студии',en:'Studio fill light'})} · {Math.round(settings.intensity*100)}%
        <Slider min="0" max="1" step=".05" value={settings.intensity} onChange={e=>settings.update({intensity:Number(e.target.value)})}/>
      </label>
      <label>{t({ru:'Яркость свечения материалов',en:'Material emissive intensity'})} · {Math.round(settings.bloom*100)}%
        <Slider min="0" max=".6" step=".01" value={settings.bloom} onChange={e=>settings.update({bloom:Number(e.target.value)})}/>
      </label>
      <Button type="submit" className="df-primary">{t({ru:'Готово',en:'Done'})}</Button>
    </form>
  </Dialog>;
}
