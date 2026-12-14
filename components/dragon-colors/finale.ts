export const FINALE = { roar: 0.45, landed: 2.8, thanks: 3.45, takeoff: 6.9, end: 10.4 } as const;
export type FinaleSound = 'roar' | 'thanks';
export type FinaleMoment = 'bow' | 'flight' | 'finished';

// The renderer advances this clock only while the scene is visible and playing.
// A delayed recording may hold the pose; a voice interrupted by pause can resume on return.
export function awakeningSequence(
  play: (cue: FinaleSound) => Promise<boolean>,
  show: (moment: FinaleMoment) => void,
) {
  const cues = [
    { name: 'roar', at: FINALE.roar, hold: FINALE.landed },
    { name: 'thanks', at: FINALE.thanks, hold: FINALE.takeoff - 0.3 },
  ] as const;
  let time = 0, next = 0, playing = false;
  let bowed = false, flying = false;
  return (delta: number) => {
    if (time >= FINALE.end) return time;
    const cue = cues[next];
    time = Math.min(time + delta, cue?.hold ?? FINALE.end);
    if (cue && time >= cue.at && !playing) {
      if (cue.name === 'thanks' && !bowed) { bowed = true; show('bow'); }
      playing = true;
      void play(cue.name).then(finished => { if (finished) next++; }, () => { next++; })
        .finally(() => { playing = false; });
    }
    if (time >= FINALE.takeoff && !flying) { flying = true; show('flight'); }
    if (time >= FINALE.end) show('finished');
    return time;
  };
}
