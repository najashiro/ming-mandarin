import { readFileSync } from 'node:fs';

// Offline approved assets make image rounds deterministic without remote review state.
const catalogs = [
  'vocabulary-media', 'lesson4-media', 'lesson5-media', 'lessons123-media',
  'lessons123-context-media', 'lessons123-generated-media', 'lessons123-pedagogy-media',
  'lessons123-geography-media', 'corpus-completion-media', 'corpus-completion-diagrams-media', 'lesson7-media',
];
type MediaFixture = { wordId: string; src: string; sha256: string; status: string; [key: string]: unknown };
export const approvedVocabularyMedia = [...new Map(catalogs.flatMap(name =>
  JSON.parse(readFileSync(`data/${name}.json`, 'utf8')) as MediaFixture[],
).map(entry => [entry.wordId, entry])).values()]
  .filter(entry => entry.status === 'approved')
  .map(entry => ({ ...entry, src: `${entry.src}?v=${entry.sha256}` }));
