import type { Chapter, Encounter } from './mission';

// Metres on the same continuous street. A destination moves the player to a
// viewpoint on a walkable path, leaving the final interaction up to them.
export const arrivals: Record<Chapter, readonly [number, number, number, number]> = {
  intro: [0, -17.6, 0, 0.055],
  plaza: [8, -29, -Math.PI / 2, 0.022],
  visit: [0.1, -7.75, -0.32, 0.06],
  call: [0, 8, 0, -0.074],
  market: [0, 7.6, -0.35, -0.074],
  door: [-4.65, -6.5, Math.PI / 2, -0.07],
  time: [-0.5, 2.95, 0.31, -0.035],
  directions: [-5.8, -23, 0, -0.006],
};
export const neighbours = ['intro', 'plaza', 'visit', 'directions', 'time', 'door'] as const;
export type Neighbour = Exclude<Encounter, 'market'>;
export const residents: Record<Neighbour, readonly [number, number, number, number]> = {
  // x, z, facing angle, character
  intro: [0, -26, 0, 5],
  plaza: [16, -29, -Math.PI / 2, 6],
  visit: [2.2, -14.5, -0.54, 4],
  directions: [-5.8, -30, 0, 10],
  time: [-2.35, -3, 0.32, 7],
  door: [-12.78, -6.42, Math.PI / 2, 3],
};
