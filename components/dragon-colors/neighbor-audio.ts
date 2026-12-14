// These encounters reuse the recorded Mandarin from the lesson named on each line.
export const NEIGHBOR_AUDIO = {
  pedestrian: '/audio/mandarin/l1-g-nihao.mp3', // 你好！ · L1, dialogue 1, turn 1
  taichi: '/audio/mandarin/l4-abd174b84b01f906.mp3', // 你累不累？ · L4, dialogue 1, turn 5
  calligrapher: '/audio/mandarin/l5-24416fd09c0574e9.mp3', // 我写汉字。 · L5, example for 写
  porter: '/audio/mandarin/l7-c9c421384f3278f2.mp3', // 您可以尝一下。 · L7, dialogue 1, turn 11
  potter: '/audio/mandarin/l7-e772f96ac451f577.mp3', // 您看这件怎么样？ · L7, dialogue 2, turn 10
} as const;

export type NeighborId = keyof typeof NEIGHBOR_AUDIO;
