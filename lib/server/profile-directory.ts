import 'server-only';

import { arcadeGames } from '@/data/arcade-games';
import { lessonName } from '@/lib/analytics/presentation';
import { supabaseRest } from '@/lib/supabase/rest';
import { isHanziUnitId } from '@/seed/characters';
import { curriculumScopes, getCurriculum, isCurriculumScope, scopeDefinitions } from '@/seed/curriculum';

export type Filters = {
  search: string;
  status: 'all' | 'active' | 'inactive' | 'empty';
  order: 'newest' | 'recent' | 'frequency' | 'xp' | 'name';
  page: number;
  hideSelf: boolean;
};

type ProfileRecord = {
  name: string;
  self: boolean;
  guest: boolean | null;
  createdAt: string;
  lastAt: string | null;
  days: number[];
  status: Exclude<Filters['status'], 'all'>;
  xp: number;
  streak: number;
  attempts: number;
  correct: number;
  hanzi: number;
  completed: number;
  exams: number;
  best: number | null;
  exerciseIds: string[];
  scopes: string[];
  gameIds: string[];
};

type DirectoryResponse = {
  today: string;
  total: number;
  newProfiles: number;
  active: number;
  returning: number;
  matches: number;
  pageSize: number;
  rows: ProfileRecord[];
};

// Un ejercicio puede aparecer en repasos. Mostrar su lección de origen
// sólo cuando el catálogo la identifica de forma inequívoca.
const lessonByExercise = new Map<string, string | null>();
for (const scope of curriculumScopes) {
  if (scopeDefinitions[scope].lessonIds.length !== 1) continue;
  for (const exercise of getCurriculum(scope).exercises) {
    lessonByExercise.set(exercise.id, lessonByExercise.has(exercise.id) ? null : lessonName(scope));
  }
}

function examLabel(value: string) {
  const scope = value.replace(/^lesson-([1-7])$/, 'l$1');
  if (isHanziUnitId(scope)) return 'Hanzi ' + scope;
  if (!isCurriculumScope(scope)) return null;
  return scope.includes('-') ? 'Repaso ' + scopeDefinitions[scope].shortLabel : lessonName(scope);
}

function uniqueLabels(labels: Array<string | undefined | null>) {
  return [...new Set(labels.filter((s): s is string => Boolean(s)))].sort();
}

function presentProfile(row: ProfileRecord) {
  const { exerciseIds, scopes, gameIds } = row;
  return {
    name: row.name, self: row.self, guest: row.guest, createdAt: row.createdAt, lastAt: row.lastAt,
    days: row.days, status: row.status, xp: row.xp, streak: row.streak, attempts: row.attempts, correct: row.correct,
    hanzi: row.hanzi, completed: row.completed, exams: row.exams, best: row.best,
    lessons: uniqueLabels(exerciseIds.map(id => lessonByExercise.get(id))),
    examScopes: uniqueLabels(scopes.map(examLabel)),
    games: uniqueLabels(gameIds.map(id => id.startsWith('workbook-') ? 'Cuaderno de ejercicios'
      : arcadeGames.find(game => game.id === id)?.name)),
  };
}

export async function getProfileDirectory(viewerId: string, filters: Filters) {
  const response = await supabaseRest<DirectoryResponse>('rpc/admin_profile_directory', {
    method: 'POST',
    body: {
      p_viewer: viewerId, p_hide_self: filters.hideSelf === true, p_search: filters.search.trim().slice(0, 40),
      p_status: filters.status, p_order: filters.order, p_page: filters.page,
    },
  });
  const { today, total, newProfiles, active, returning, matches, pageSize } = response;
  return { today, total, newProfiles, active, returning, matches, pageSize, rows: response.rows.map(presentProfile) };
}

export type ProfileDirectory = Awaited<ReturnType<typeof getProfileDirectory>>;
export type DirectoryEntry = ProfileDirectory['rows'][number];
