import { describe, expect, it } from 'vitest';
import { verticalFov } from '@/components/world/camera';

function horizontalFov(width: number, height: number) {
  const aspect = width / height;
  const radians = (verticalFov(aspect, false) * Math.PI) / 180;
  return (360 / Math.PI) * Math.atan(aspect * Math.tan(radians / 2));
}

describe('Míng World · cámara al girar la pantalla', () => {
  it('conserva la vista vertical, la vista de tableta y los primeros planos', () => {
    expect(verticalFov(393 / 710, false)).toBe(75);
    expect(verticalFov(393 / 710, true)).toBe(75);
    expect(verticalFov(4 / 3, false)).toBe(62);
    expect(verticalFov(852 / 294, true)).toBe(48);
  });

  it('mantiene la escala de la calle al aparecer las barras de Safari', () => {
    expect(horizontalFov(852, 393)).toBeCloseTo(96);
    expect(horizontalFov(852, 294)).toBeCloseTo(horizontalFov(852, 393));
    expect(horizontalFov(1280, 442)).toBeCloseTo(96);
  });
});
