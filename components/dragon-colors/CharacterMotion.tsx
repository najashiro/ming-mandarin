import { useState, useSyncExternalStore } from 'react';

type MotionMode = 'system' | 'animated' | 'still';
const storageKey = 'ming.dragon-colors.character-motion.v1';
const mediaQuery = '(prefers-reduced-motion: reduce)';

function readMode(): MotionMode {
  if (typeof window === 'undefined') return 'system';
  try {
    const value = window.localStorage.getItem(storageKey);
    if (value === 'animated' || value === 'still') return value;
  } catch { /* Storage is optional in private browsing. */ }
  return 'system';
}

function subscribeSystemMotion(notify: () => void) {
  const media = window.matchMedia(mediaQuery);
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
}

export function useCharacterMotion() {
  const [mode, setMode] = useState(readMode);
  const systemReduced = useSyncExternalStore(subscribeSystemMotion,
    () => window.matchMedia(mediaQuery).matches, () => false);

  function choose(next: MotionMode) {
    setMode(next);
    try { window.localStorage.setItem(storageKey, next); } catch { /* Keep the choice for this session. */ }
  }

  return { mode, choose, systemReduced, still: mode === 'system' ? systemReduced : mode === 'still' };
}

export type CharacterMotion = ReturnType<typeof useCharacterMotion>;

export function CharacterMotionSelect({ motion, disabled = false }: { motion: CharacterMotion; disabled?: boolean }) {
  return <label className="dc-motion-select">
    <span>Movimiento de los personajes</span>
    <select disabled={disabled} value={disabled ? 'system' : motion.mode}
      onChange={event => motion.choose(event.currentTarget.value as MotionMode)}>
      <option value="system">Automático · {motion.systemReduced ? 'en reposo' : 'animados'}</option>
      <option value="animated">Animados</option>
      <option value="still">En reposo</option>
    </select>
  </label>;
}
