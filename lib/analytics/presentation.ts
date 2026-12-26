const counts = new Intl.NumberFormat('es-PE');
const ratio = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', timeZone: 'America/Lima' });

export const number = (n: number) => counts.format(n);
export const percent = (n: number, total: number) => total > 0 ? ratio.format(n * 100 / total) + ' %' : '—';
export const shortDate = (day: string) => date.format(new Date(day + 'T12:00:00-05:00'));

const modules: Record<string, string> = {
  home: 'Inicio', other: 'Otras páginas', vocabulary: 'Vocabulario', dialogues: 'Diálogos', games: 'Juegos', exercises: 'Ejercicios',
  grammar: 'Gramática', hanzi: 'Hanzi', exam: 'Examen', exams: 'Exámenes', course: 'Lecciones',
  study: 'Estudio', practice: 'Práctica', community: 'Comunidad', profile: 'Perfil', login: 'Acceso',
  readings: 'Lecturas', radicals: 'Radicales', progress: 'Progreso', errors: 'Repasos', leaderboard: 'Ranking',
};
export const moduleName = (id: string) => Object.hasOwn(modules, id) ? modules[id] : id;
export function lessonName(id: string) {
  if (/^l?\d+$/.test(id)) return 'Lección ' + id.replace(/^l/, '').padStart(2, '0');
  if (/^l\d+(-l\d+)+$/.test(id)) return id.toUpperCase().split('-').join(' · ');
  return id;
}
