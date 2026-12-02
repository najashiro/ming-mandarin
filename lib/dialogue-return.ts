/** Only known dialogue screens can be used as vocabulary return destinations. */
export function dialogueReturnPath(value: string | null | undefined): string | undefined {
  if (!value?.startsWith('/') || value.startsWith('//')) return undefined;
  try {
    const url = new URL(value, 'https://ming.local');
    if (url.origin !== 'https://ming.local' || !/^\/(?:study\/l[1-7](?:-l[1-7])*\/dialogues|lesson\/1\/dialogues)$/.test(url.pathname)) return undefined;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch { return undefined; }
}

export const dialogueReturnStorageKey = 'ming-dialogue-return';
