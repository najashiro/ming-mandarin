import { describe, it, expect } from 'vitest';
import { catalog, kit, lookFor, outfits, quote, tryOn, validOutfit } from '../../components/world/outfits';
import { createWalker } from '../../components/world/market';
import { Box3 } from 'three';

describe('Armario del multijugador', () => {
  it('mantiene las compras anteriores y aplica solo el coste adicional', () => {
    for (const item of outfits) {
      expect(validOutfit(item.id)).toBe(true);
      expect(quote(item.id, [item.id])).toEqual({ price: 0, items: [] });
      expect(quote(item.id, [])?.price).toBe(item.price);
    }
    expect(quote('blossom+red+bob+clear', ['blossom', 'red'])).toEqual({ price: 10, items: ['bob'] });
    expect(quote('bear', ['panda'])).toEqual({ price: 0, items: [] });
    expect(quote('panda+bear', [])).toEqual({ price: 50, items: ['panda'] });
    expect(quote('nobag+nohat+clear', [])).toEqual({ price: 0, items: [] });
  });
  it('superpone, sustituye y retira piezas sin alterar el conjunto original', () => {
    let id = tryOn('night', 'neck', 'gem');
    id = tryOn(id, 'top', 'coral');
    id = tryOn(id, 'eyes', 'round');
    id = tryOn(id, 'top', 'tea');
    expect(id).toBe('night+tea+round+gem');
    expect(kit(1, id)).toBe(lookFor(id).top?.color);
    id = tryOn(id, 'top', '');
    expect(kit(1, id)).toBe(kit(1, 'night'));
    expect(tryOn(id, 'set', 'jade')).toBe('jade');
  });
  it('rechaza identificadores desconocidos o no canónicos', () => {
    for (const id of [
      'panda+night',
      'night+night',
      'red+red',
      '+',
      'panda+',
      'red+tea',
      'missing',
      '__proto__',
    ]) {
      expect(validOutfit(id)).toBe(false);
      expect(quote(id, [])).toBeNull();
    }
    expect(new Set(catalog.map((x) => x.id)).size).toBe(catalog.length);
  });
  it('mantiene el avatar sobre el suelo y anima todas las combinaciones, gestos y bicicleta', () => {
    for (const [i, outfit] of [
      '',
      'panda+pleat+red+bob+bear+visor+sun+gem',
      'honey+denim+milk+twins+pack+wool+round+scarf',
      'jade+silk+chino+blue+crop+pouch+nohat+clear+tie',
    ].entries()) {
      const model = createWalker(i, false, kit(i, outfit), outfit);
      model.update(0, false);
      const size = new Box3().setFromObject(model.group);
      expect(size.min.y).toBeGreaterThan(-0.1);
      expect(size.max.y).toBeGreaterThan(1.5);
      for (const gesture of ['wave', 'bow', 'laugh', 'like', 'pose', 'heart', '']) {
        model.update(1, true, false, 0, gesture, false, true);
        model.update(2, true, false, 0, '', true);
        const next = new Box3().setFromObject(model.group);
        expect(next.max.z - next.min.z).toBeGreaterThan(1.35);
        expect(next.max.y).toBeLessThan(2.2);
      }
      model.dispose();
    }
  });
});
