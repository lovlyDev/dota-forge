const names: Record<string, [string,string]> = {
  loadout_default:['Демонстрация героя','Hero showcase'], idle_reverse:['Ожидание · обратный цикл','Idle · reverse'], run_chase:['Бег · преследование','Run · chase'],
  loadout:['Демонстрация героя','Hero showcase'],
  loadout_idle:['Ожидание на витрине','Showcase idle'], portrait:['Портрет','Portrait'],
  loadout_default_spawn:['Выход на витрину','Showcase entrance'],
  idle: ['Ожидание','Idle'], idle_rare: ['Редкая анимация ожидания','Rare idle'],
  run: ['Бег','Run'], walk: ['Ходьба','Walk'], attack: ['Атака','Attack'],
  death: ['Гибель','Death'], spawn: ['Появление','Spawn'], taunt: ['Насмешка','Taunt'],
  victory: ['Победа','Victory'], flail: ['Падение','Flail'], stun: ['Оглушение','Stunned'],
  attack_omni_cast: ['Применение Омнислэша','Cast Omnislash'],
  healing_ward: ['Лечащий тотем','Healing Ward'],
  taunt_face_me: ['Насмешка · вызов','Taunt · challenge'],
  taunt_loser: ['Насмешка · за смерть и честь','Taunt · For Death and Honor'],
  taunt_sharp_blade: ['Насмешка · острый клинок','Taunt · Sharp Blade'],
  cast6_requiem_arcana: ['Реквием душ · Аркана','Requiem of Souls · Arcana'],
  cast1_shadowraze_a: ['Shadowraze · ближний','Shadowraze · near'],
  cast1_shadowraze_b: ['Shadowraze · средний','Shadowraze · medium'],
  cast1_shadowraze_c: ['Shadowraze · дальний','Shadowraze · far'],
  taunt_fiendish_swag: ['Насмешка · Fiendish Swag','Taunt · Fiendish Swag'],
  teleport: ['Телепортация','Teleport'],
};
export function animationLabel(name: string, copy: (ru: string,en: string)=>string) {
  if (/^tiny_\d+_idle_tree_loadout$/i.test(name)) return copy('Демонстрация с деревом', 'Tree showcase');
  const key = name.toLowerCase().replace(/_anim$/, '');
  const match = key.match(/^([a-z_]+?)(?:_?(\d+))?$/);
  const label = names[key] ?? (match && names[match[1]]);
  if (!label) return name.replace(/_anim$/i, '').replace(/_+/g, ' ').replace(/^./, char => char.toUpperCase());
  const number = Number(match?.[2]);
  return copy(...label) + (number ? ' ' + (['','I','II','III','IV','V','VI'][number] ?? number) : '');
}

export function animationGroup(name:string, copy:(ru:string,en:string)=>string) {
  const key = name.toLowerCase().replace(/_anim$/, '');
  const tokens = key.split(/[^a-z]+/);
  if (tokens.some(t=>['idle','portrait','loadout'].includes(t))) return copy('Ожидание','Idle');
  if (tokens.some(t=>['walk','run','turn'].includes(t))) return copy('Движение','Movement');
  if (/^(?:cast\d|attack_omni_cast|healing_ward)/.test(key)) return copy('Способности','Abilities');
  if (tokens.some(t=>['attack','cast','death','flail','stun'].includes(t))) return copy('Бой','Combat');
  if (tokens.some(t=>['spawn','victory','taunt'].includes(t))) return copy('Появление и жесты','Spawn and gestures');
  return copy('Технические анимации','Technical animations');
}
