/** Weapon components and earned progression, shared by local and authoritative simulation. */
import { WEAPONS, type Item, type WeaponBase } from './data';
import { canUpgrade, upgrade, hasCost, payCost, type Cost } from './weapon-wear';

export const PRACTICE = { first: 250, cooldown: .2, maxSlots: 2 } as const;
export function practiceNeeded(item: Item) { return PRACTICE.first * ((item.wlvl ?? 0) + 1) ** 2; }
/** Only confirmed direct weapon impacts award practice, at most one per 0.2 seconds. */
export function practiceWeapon(item: Item, time: number, damage: number) {
  if (item.kind !== 'weapon' || !item.base || item.practiceDisabled || !canUpgrade(item) || !Number.isFinite(time) || !Number.isFinite(damage) || damage <= 0) return false;
  if (item.practiceAt !== undefined && time >= item.practiceAt && time - item.practiceAt < PRACTICE.cooldown - 1e-6) return false;
  item.practiceAt = time;
  item.practiceXp = Math.max(0, Math.floor(item.practiceXp ?? 0)) + 1;
  if (item.practiceXp < practiceNeeded(item)) return false;
  const dur = item.dur;
  upgrade(item); // Same level and bonuses as material upgrades; never a second multiplier.
  if (dur !== undefined) item.dur = dur; // Practice is not free repair.
  item.practiceXp = 0;
  return true;
}
export interface WeaponComponent { id: string; name: string; slot: 'body' | 'utility'; types: readonly string[]; desc: string; cost: Cost; apply: (b: WeaponBase) => void }
export const COMPONENTS: WeaponComponent[] = [
  { id: 'edge', name: 'Filo templado', slot: 'body', types: ['ESPADA','HACHA','DAGA','GUADAÑA','MANDOBLE'], desc: '+1 cara de daño; ataques 10% más lentos', cost: { chatarra: 6, brasa: 2 }, apply: b => { b.dice = [b.dice[0], b.dice[1]+1]; b.rate *= 1.1; } },
  { id: 'grip', name: 'Empuñadura ligera', slot: 'utility', types: ['ESPADA','DAGA','LANZA','BASTON','MARTILLO','HACHA','MANDOBLE'], desc: 'Ataques 10% más rápidos; −0,1 alcance', cost: { hueso: 5, hierba: 3 }, apply: b => { b.rate *= .9; b.range -= .1; } },
  { id: 'barrel', name: 'Cañón largo', slot: 'body', types: ['PISTOLA','REVOLVER','RIFLE','FUSIL','SUBFUSIL'], desc: '+20% alcance; disparos 10% más lentos', cost: { chatarra: 8, polvora: 3 }, apply: b => { b.range *= 1.2; b.rate *= 1.1; } },
  { id: 'drum', name: 'Cargador ampliado', slot: 'utility', types: ['PISTOLA','RIFLE','FUSIL','SUBFUSIL','AMETRALLADORA','ESCOPETA'], desc: '+50% capacidad; recarga 20% más lenta', cost: { chatarra: 10, polvora: 4 }, apply: b => { b.magazine = Math.ceil((b.magazine ?? 1)*1.5); b.reloadTime = (b.reloadTime ?? 1)*1.2; } },
  { id: 'prism', name: 'Prisma perforante', slot: 'body', types: ['FOCO'], desc: 'Atraviesa enemigos; cadencia 20% más lenta', cost: { fragmento: 8, brasa: 5 }, apply: b => { b.rate *= 1.2; } },
  { id: 'limbs', name: 'Arco reforzado', slot: 'body', types: ['ARCO','BALLESTA'], desc: '+2 alcance y +1 Break; ataques 10% más lentos', cost: { hueso: 8, chatarra: 4 }, apply: b => { b.range += 2; b.breakB += 1; b.rate *= 1.1; } },
];
export const componentsFor = (item: Item) => COMPONENTS.filter(c => !!item.base && c.types.includes(item.base.type));
export function canInstall(item: Item, id: string) {
  const c = componentsFor(item).find(c => c.id === id);
  return !!c && !(item.components ?? []).includes(id) && !(item.components ?? []).some(x => COMPONENTS.find(c => c.id === x)?.slot === c.slot) && (item.components?.length ?? 0) < PRACTICE.maxSlots;
}
function rebuild(item: Item) {
  if (!item.componentBase) return;
  const b = { ...item.componentBase, dice: [...item.componentBase.dice] as [number,number] };
  for (const id of item.components ?? []) COMPONENTS.find(c => c.id === id)?.apply(b);
  item.base = b;
  if (b.ranged) { item.magMax = b.magazine ?? 0; item.mag = Math.min(item.mag ?? 0, item.magMax); }
}
export function installComponent(item: Item, id: string, mats: Record<string,number>) {
  const c = componentsFor(item).find(c => c.id === id);
  if (!c || !item.base || !canInstall(item,id) || !hasCost(mats,c.cost)) return false;
  if (!item.componentBase) item.componentBase = { ...item.base, dice: [...item.base.dice] };
  payCost(mats,c.cost); item.components = [...(item.components ?? []),id]; rebuild(item); return true;
}
export function removeComponent(item: Item, id: string) {
  if (!item.components?.includes(id) || !item.componentBase) return false;
  item.components = item.components.filter(x => x !== id); rebuild(item); return true;
}
export const CRAFTABLE_WEAPONS = ['DAGA','ESPADA','LANZA','MARTILLO','PISTOLA','ARCO','BALLESTA','FOCO'] as const;
export function weaponRecipe(type: string): { base: WeaponBase; cost: Cost } | null {
  const b = WEAPONS.find(b => b.type === type);
  if (!b || !CRAFTABLE_WEAPONS.some(t => t === type)) return null;
  return { base: b, cost: { chatarra: 12, hueso: 8, ...(b.ranged && b.ammo ? { polvora: 5 } : {}), ...(type==='FOCO' ? { fragmento: 6, brasa: 4 } : {}) } };
}
