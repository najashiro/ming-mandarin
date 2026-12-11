import { dialogueReturnPath } from '@/lib/dialogue-return';

/** Vocabulary cards can return to a known dialogue or grammar study screen. */
export function vocabularyReturnPath(value: string | null | undefined): string | undefined {
  const dialogue = dialogueReturnPath(value);
  if (dialogue) return dialogue;
  if (!value?.startsWith('/') || value.startsWith('//')) return undefined;
  try {
    const url = new URL(value, 'https://ming.local');
    if (url.origin !== 'https://ming.local' || !/^\/(?:study\/l[1-7](?:-l[1-7])*\/grammar|lesson\/1\/grammar)$/.test(url.pathname)) return undefined;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch { return undefined; }
}
