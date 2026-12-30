export const jerseys = ['#21866f', '#d45848', '#377cc3', '#df9c2e'];
export const outfits = [
  { id: '', name: 'Conjunto inicial', price: 0, color: '', line: 'Todos' },
  { id: 'blossom', name: 'Flor de cerezo', price: 10, color: '#e95e90', line: 'Chica' },
  { id: 'lilac', name: 'Amanecer lila', price: 15, color: '#9961d4', line: 'Chica' },
  { id: 'sea', name: 'Azul de Pekín', price: 10, color: '#129ee1', line: 'Chico' },
  { id: 'night', name: 'Noche de gala', price: 15, color: '#363463', line: 'Chico' },
  { id: 'panda', name: 'Panda', price: 50, color: '#f6f0da', line: 'Especial' },
  { id: 'jade', name: 'Dragón de Jade', price: 30, color: '#119e79', line: 'Especial' },
];

export const sections = {
  top: 'Polos y casacas',
  bottom: 'Pantalones y faldas',
  shoes: 'Zapatillas',
  hair: 'Peinados',
  bag: 'Mochilas',
  hat: 'Gorros',
  eyes: 'Lentes',
  neck: 'Accesorios',
};
export type Slot = keyof typeof sections | 'set';
export const slots: Slot[] = ['set', ...(Object.keys(sections) as (keyof typeof sections)[])];
export type Piece = { id: string; name: string; color: string; price: number; slot: Slot; line?: string };
function piece(slot: Slot, id: string, name: string, color: string, price: number): Piece {
  return { slot, id, name, color, price };
}
export const catalog: Piece[] = [
  ...outfits.map((o): Piece => ({ ...o, slot: 'set' })),
  piece('top', 'coral', 'Polo coral', '#df553c', 10),
  piece('top', 'tea', 'Polo de jade', '#265f55', 10),
  piece('top', 'honey', 'Casaca de miel', '#f6aa36', 40),
  piece('top', 'silk', 'Camisa de seda', '#8554ac', 30),
  piece('bottom', 'denim', 'Jeans índigo', '#344f99', 20),
  piece('bottom', 'chino', 'Pantalón de lino', '#c09160', 20),
  piece('bottom', 'pleat', 'Falda ciruela', '#873c68', 20),
  piece('shoes', 'red', 'Zapatillas rojas', '#c63637', 25),
  piece('shoes', 'blue', 'Zapatillas azules', '#2263ba', 25),
  piece('shoes', 'milk', 'Zapatillas crema', '#ffedc7', 25),
  piece('hair', 'crop', 'Corto negro', '#241b2e', 5),
  piece('hair', 'bob', 'Melena castaña', '#813b2b', 10),
  piece('hair', 'twins', 'Dos moños', '#34202c', 15),
  piece('bag', 'nobag', 'Sin mochila', '#c2dcd5', 0),
  piece('bag', 'pack', 'Mochila de viaje', '#188971', 30),
  piece('bag', 'pouch', 'Bandolera de sol', '#eba52e', 20),
  piece('bag', 'bear', 'Mochila de panda', '#fff5e2', 50),
  piece('hat', 'nohat', 'Sin gorro', '#c2dcd5', 0),
  piece('hat', 'visor', 'Gorra de mar', '#1f7484', 15),
  piece('hat', 'wool', 'Gorro de lana', '#f4ad39', 15),
  piece('eyes', 'clear', 'Sin lentes', '#c2dcd5', 0),
  piece('eyes', 'sun', 'Lentes de sol', '#211f33', 15),
  piece('eyes', 'round', 'Lentes dorados', '#ffbd52', 10),
  piece('neck', 'scarf', 'Bufanda granate', '#ba2334', 15),
  piece('neck', 'tie', 'Corbatín', '#206389', 10),
  piece('neck', 'gem', 'Colgante de jade', '#2abc89', 10),
];
const byId = new Map(catalog.map((o) => [o.id, o]));
type Look = Partial<Record<Slot, Piece>>;

// Single-piece IDs from early releases remain valid, as do empty starter looks.
// One part per category, in a stable order, keeps network payloads unambiguous.
function decode(id: unknown): Look | null {
  if (typeof id !== 'string' || id.length > 92) return null;
  const look: Look = {};
  if (!id) return look;
  let last = -1;
  for (const key of id.split('+')) {
    const item = byId.get(key);
    if (!key || !item || slots.indexOf(item.slot) <= last) return null;
    last = slots.indexOf(item.slot);
    look[item.slot] = item;
  }
  return look;
}
export const validOutfit = (id: unknown): id is string => !!decode(id);
export const lookFor = (id: unknown): Look => decode(id) ?? {};
export function tryOn(id: string, slot: Slot, item: string) {
  if (slot === 'set') return byId.get(item)?.slot === 'set' ? item : id;
  const look = lookFor(id);
  const next = byId.get(item);
  if (!item) delete look[slot];
  else if (next?.slot === slot) look[slot] = next;
  return slots
    .map((slot) => look[slot]?.id)
    .filter(Boolean)
    .join('+');
}
// The original panda set included its backpack. Buying either unlocks both
// ways to wear it, including mixing the backpack with another shirt.
export function inWardrobe(id: string, owned: readonly string[]) {
  return (
    !id ||
    owned.includes(id) ||
    (id === 'bear' && owned.includes('panda')) ||
    (id === 'panda' && owned.includes('bear'))
  );
}
export function quote(id: string, owned: readonly string[]) {
  const look = decode(id);
  if (!look) return null;
  const due = Object.values(look).filter(
    (p) => p.price > 0 && !inWardrobe(p.id, owned) && !(p.id === 'bear' && look.set?.id === 'panda'),
  );
  return { price: due.reduce((sum, p) => sum + p.price, 0), items: due.map((p) => p.id) };
}
export function kit(avatar: number, id?: string) {
  const look = lookFor(id);
  return look.top?.color || look.set?.color || jerseys[avatar] || jerseys[0];
}
