import { gestures, isGesture } from '@/components/world/gestures';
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
  it('limita la rueda a gestos conocidos y vuelve a abrir el ojo después del guiño', () => {
    expect(new Set(gestures.map(([key]) => key)).size).toBe(gestures.length);
    for (const [key] of gestures) expect(isGesture(key)).toBe(true);
    for (const unknown of [null, ['wink'], {}, 'pose1', 'constructor'])
      expect(isGesture(unknown)).toBe(false);
    for (const i of [0, 1, 2, 3]) {
      const avatar = createWalker(i, false, kit(i, ''));
      const eye = avatar.group.getObjectByName('wink-eye')!;
      const open = eye.scale.y;
      avatar.update(0, false, false, 0, 'wink');
      expect(eye.scale.y).toBeLessThan(open / 4);
      avatar.update(1, false, false, 0, 'wave');
      expect(eye.scale.y).toBe(open);
      avatar.dispose();
    }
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
      for (const gesture of [...gestures.map(([key]) => key), '']) {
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
