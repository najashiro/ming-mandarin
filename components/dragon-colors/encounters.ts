import type { NeighborId } from './neighbor-audio';

// Wait for a real approach, then let the main dialogue finish before greeting.
export function neighborEncounters(tryGreeting: (id: NeighborId) => boolean) {
  const lastGreeting = new Map<NeighborId, number>();
  let visitor: NeighborId | null = null;
  let greeted = false;
  let nextAttempt = 0;

  return function update(id: NeighborId | null, seconds: number) {
    if (visitor !== id) {
      visitor = id;
      greeted = false;
      const lastVisit = id ? lastGreeting.get(id) : undefined;
      nextAttempt = Math.max(seconds + 0.4, (lastVisit ?? -Infinity) + 12);
    }
    if (!id || greeted || seconds < nextAttempt) return;
    nextAttempt = seconds + 0.4;
    if (tryGreeting(id)) {
      greeted = true;
      lastGreeting.set(id, seconds);
    }
  };
}
