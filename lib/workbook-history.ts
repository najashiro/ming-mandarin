/** Device-local practice memory, shared by lesson and general-review sessions. */
export type WorkbookHistory = Record<string, { lastSeen: number; correct: boolean }>;
export const WORKBOOK_HISTORY_KEY = 'ming:workbook-history:v1';

export function readWorkbookHistory(): WorkbookHistory {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(WORKBOOK_HISTORY_KEY) ?? '{}');
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
    return Object.fromEntries(Object.entries(saved).filter(([, value]) =>
      value && typeof value === 'object' && typeof value.correct === 'boolean'
      && typeof value.lastSeen === 'number' && Number.isFinite(value.lastSeen) && value.lastSeen >= 0));
  } catch { return {}; }
}

export function rememberWorkbookAnswer(history: WorkbookHistory, id: string, correct: boolean, now = Date.now()): WorkbookHistory {
  const updated = Object.fromEntries(Object.entries({ ...history, [id]: { lastSeen: now, correct } })
    .sort((a, b) => b[1].lastSeen - a[1].lastSeen).slice(0, 2000));
  try { window.localStorage.setItem(WORKBOOK_HISTORY_KEY, JSON.stringify(updated)); } catch { /* Practice still works without storage. */ }
  return updated;
}
