import type { NeighborId } from './neighbor-audio';

// Wait for a real approach, then let the main dialogue finish before greeting.
export function neighborEncounters<Id extends string = NeighborId>(tryGreeting: (id: Id) => boolean) {
  const lastGreeting = new Map<Id, number>();
  let visitor: Id | null = null;
  let greeted = false;
  let nextAttempt = 0;

  return function update(id: Id | null, seconds: number) {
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
