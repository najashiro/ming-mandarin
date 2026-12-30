// Wheel, 3D actions and remote reactions accept only this fixed vocabulary.
export const gestures = [
  ['wave', '👋', 'Saludar'],
  ['bow', '🙇', 'Gracias'],
  ['laugh', '😄', 'Reír'],
  ['wink', '😉', 'Guiño'],
  ['like', '👍', 'Aprobar'],
  ['heart', '🫶', 'Cariño'],
  ['pose', '✌️', 'Posar'],
] as const;

export type Gesture = (typeof gestures)[number][0];
export const gestureMs = 2400;

export function isGesture(value: unknown): value is Gesture {
  return gestures.some(([id]) => id === value);
}

// One reusable badge per visible character, outside the WebGL render pass.
// A later reaction replaces the previous one instead of stacking over the name.
export function createReaction() {
  const badge = document.createElement('span');
  badge.className = 'mw-reaction';
  badge.setAttribute('role', 'img');
  badge.hidden = true;
  function show(id: Gesture | undefined, who: string) {
    if (id === badge.dataset.gesture) return;
    if (!id) {
      badge.hidden = true;
      delete badge.dataset.gesture;
      return;
    }
    const [, emoji, label] = gestures.find(([key]) => key === id)!;
    badge.dataset.gesture = id;
    badge.textContent = emoji;
    badge.setAttribute('aria-label', who + ' · ' + label);
    badge.hidden = false;
    // Replace the animation when another gesture is chosen mid-flight.
    for (const animation of badge.getAnimations()) animation.currentTime = 0;
  }
  return { badge, show };
}
