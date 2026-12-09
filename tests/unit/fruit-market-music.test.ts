import { describe, expect, it } from 'vitest';
import { createMarketMusicScore, MARKET_MUSIC_SECONDS } from '@/lib/fruit-market-music';

describe('original fruit market music arrangement', () => {
  it('stays in the promised pentatonic scale with a sparse, bounded score', () => {
    expect(MARKET_MUSIC_SECONDS).toBeGreaterThan(40);
    expect(MARKET_MUSIC_SECONDS).toBeLessThan(60);
    for (const variation of [0, 1, 2]) {
      const score = createMarketMusicScore(variation);
      expect(new Set(score.map(note => note.instrument))).toEqual(new Set(['string', 'flute', 'bell']));
      for (const [index, note] of score.entries()) {
        expect([2, 4, 6, 9, 11]).toContain(note.midi % 12);
        expect(note.time).toBeGreaterThanOrEqual(index ? score[index - 1].time : 0);
        expect(note.time).toBeLessThan(MARKET_MUSIC_SECONDS);
        expect(note.duration).toBeGreaterThan(0);
        expect(note.duration).toBeLessThan(5);
        expect(note.velocity).toBeGreaterThan(0);
        expect(note.velocity).toBeLessThan(.6);
        expect(Math.abs(note.pan)).toBeLessThanOrEqual(1);
      }
      // No random wall of notes: at most three onsets in any 100ms window.
      for (const note of score) expect(score.filter(other => other.time >= note.time && other.time < note.time + .1).length).toBeLessThanOrEqual(3);
    }
  });

  it('arranges repeatable variations without replacing the melody with random notes', () => {
    expect(createMarketMusicScore(0)).not.toEqual(createMarketMusicScore(1));
    expect(createMarketMusicScore(1)).not.toEqual(createMarketMusicScore(2));
    expect(createMarketMusicScore(3)).toEqual(createMarketMusicScore(0));
    expect(createMarketMusicScore(-1)).toEqual(createMarketMusicScore(2));
  });
});
