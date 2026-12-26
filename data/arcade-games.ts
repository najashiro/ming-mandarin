import type { CurriculumScope } from './types';

export const arcadeGames = [
  { id: 'reto-mixto', name: 'Reto Mixto', description: 'Relaciona imágenes, sonidos y palabras. Revisa tus errores al terminar.', kind: 'mixed', skill: 'Imágenes · Sonidos · Palabras', cover: null },
  { id: 'vocabulario-mix', name: 'Vocabulario Mix', description: 'Recuerda una palabra antes de revelarla y decide si necesitas volver a practicarla.', kind: 'vocabulary', skill: 'Recuerda · Revela · Repasa', cover: null },
  { id: 'hora', name: '¿Qué hora es?', description: 'Lee el reloj y construye la hora en chino. Empieza sin cronómetro.', kind: 'time', skill: 'Práctica de horarios', cover: '/images/games/covers/que-hora-es.webp' },
  { id: 'escondites', name: '¿Dónde se escondió?', description: 'Sigue pistas en chino, encuentra animales y llega a 100 puntos. Dos intentos, cuatro amigos y un jardín por explorar.', kind: 'hide-and-seek', skill: 'Ubicaciones · Lección 06', cover: '/images/games/covers/escondites.svg' },
  { id: 'direcciones', name: 'Una llamada, mil vueltas', description: 'Tu amigo se ha perdido. Guíalo en chino por seis laberintos, esquiva agujeros y encuentra su destino.', kind: 'directions', skill: 'Direcciones · Lección 06', cover: '/images/games/covers/directions.svg' },
  { id: 'gramatica', name: 'Práctica gramatical', description: 'Ordena las palabras y construye frases. Consulta la ayuda de la lección y el tema que estás practicando.', kind: 'grammar', skill: 'Frases · Lecciones 01–07', cover: null },
  { id: 'ojo-del-dragon', name: 'El ojo del dragón', description: 'Escucha al maestro, busca los pigmentos en la aldea y despierta al dragón con la última pincelada.', kind: 'dragon-colors', skill: '3D · Colores · Lección 07', cover: '/images/games/covers/dragon-colors.webp' },
  { id: 'mercado-frutas', name: 'El mercado de frutas de Ming', description: 'Recorre un mercado 3D entre montañas, compara cuatro puestos y regatea en chino. Los clientes cambian las existencias y los precios.', kind: 'fruit-market', skill: '3D · Compras · Lección 07', cover: '/images/games/covers/fruit-market-3d.png' },
  { id: 'conversacion', name: 'Conversación', description: 'Asume un papel y completa el diálogo en una misión guiada. Practica con opciones, bloques o de memoria.', kind: 'conversation', skill: 'Roles y comunicación', cover: null },
  { id: 'hanzi-lab', name: 'Hanzi Lab', description: 'Escucha, reconoce y escribe caracteres. Revisa tus errores y distingue la práctica guiada del recuerdo.', kind: 'hanzi', skill: 'Caracteres y escritura', cover: null },
  { id: 'cumpleanos', name: 'Organiza el cumpleaños', description: 'Practica fechas, regalos y felicitaciones. Reconoce, construye y recuerda las frases de la lección 5.', kind: 'birthday', skill: 'Fechas y comunicación', cover: null },
  { id: 'lianxi', name: 'Lianxi · Ejercicios', description: 'Practica vocabulario y explora las actividades del libro y del cuaderno a tu ritmo.', kind: 'lianxi', skill: 'Vocabulario · Lectura · Producción', cover: null },
] as const;
export const ARCADE_GAME_COUNT = arcadeGames.length;
export type ArcadeGame = (typeof arcadeGames)[number];
export type ArcadeGameId = ArcadeGame['id'];

export function isArcadeGameAvailable(game: ArcadeGame, scope: CurriculumScope) {
  if (game.kind === 'fruit-market' || game.kind === 'dragon-colors') return scope.split('-').includes('l7');
  if (game.kind === 'directions' || game.kind === 'hide-and-seek') return scope.split('-').includes('l6');
  if (game.kind === 'birthday') return scope.split('-').includes('l5');
  return game.kind !== 'conversation' || scope !== 'l4';
}

export function getArcadeGame(scope: CurriculumScope, id: string | undefined) {
  return arcadeGames.find(game => game.id === id && isArcadeGameAvailable(game, scope));
}

const gamePages: Partial<Record<ArcadeGame['kind'], string>> = {
  'fruit-market': 'fruit-market',
  'dragon-colors': 'dragon-colors',
  directions: 'directions',
  grammar: 'grammar',
  lianxi: 'lianxi',
  vocabulary: 'vocabulary-mix',
};

export function hasArcadeGamePage(game: ArcadeGame) {
  return Boolean(gamePages[game.kind]);
}

export function getArcadeGamePath(scope: CurriculumScope, game: ArcadeGame) {
  const base = `/study/${scope}/games`;
  const page = gamePages[game.kind];
  return page ? `${base}/${page}` : `${base}?game=${game.id}`;
}
