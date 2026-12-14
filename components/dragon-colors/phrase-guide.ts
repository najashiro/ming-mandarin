import { COLORS } from './colors';
import { dragonLine, DRAGON_GRATITUDE, MARKET_THOUGHT } from './dialogue';

export type PhraseGuideEntry = {
  hanzi: string;
  pinyin: string;
  spanish: string;
  clips: string[];
  speaker?: string;
  swatch?: string;
};
export type PhraseGuideGroup = {
  id: string;
  title: string;
  note?: string;
  entries: PhraseGuideEntry[];
};


const glosses: Record<string, { pinyin: string; spanish: string }> = {
  红色: { pinyin: 'hóngsè', spanish: 'rojo' },
  绿色: { pinyin: 'lǜsè', spanish: 'verde' },
  白色: { pinyin: 'báisè', spanish: 'blanco' },
  黑色: { pinyin: 'hēisè', spanish: 'negro' },
  蓝色: { pinyin: 'lánsè', spanish: 'azul' },
};

// Keep the study examples identical for every learner, independent of the
// current order, the pigments offered in the shop, or any mistakes in the round.
export const PHRASE_GUIDE: PhraseGuideGroup[] = [
  {
    id: 'order', title: 'El encargo del maestro',
    note: 'Después del color, 的 (de) permite omitir el nombre del pigmento. Por ejemplo, 红色的 significa «el rojo».',
    entries: COLORS.map(color => ({
      ...dragonLine('order', color), speaker: 'Maestro',
      pinyin: `Qǐng qù mǎi ${glosses[color.hanzi].pinyin} de.`,
      spanish: `Por favor, ve a comprar el pigmento ${glosses[color.hanzi].spanish}.`,
    })),
  },
  {
    id: 'market', title: 'En el puesto de pigmentos',
    entries: [
      { ...dragonLine('shop'), speaker: 'Vendedora', pinyin: 'Nín hǎo, nín yào shénme?', spanish: 'Hola, ¿qué desea?' },
      { hanzi: MARKET_THOUGHT, speaker: 'Pensamiento del artista', pinyin: 'Lǎoshī yào shénme?', spanish: '¿Qué quiere el maestro?', clips: [] },
    ],
  },
  {
    id: 'correction', title: 'Cuando hay que corregir el color',
    entries: COLORS.map(color => ({
      ...dragonLine('wrong', color), speaker: 'Maestro',
      pinyin: `Bú shì zhège. Wǒ yào ${glosses[color.hanzi].pinyin} de.`,
      spanish: `Este no. Quiero el ${glosses[color.hanzi].spanish}.`,
    })),
  },
  {
    id: 'finish', title: 'Los aciertos y la última pincelada',
    entries: [
      { ...dragonLine('right'), speaker: 'Maestro', pinyin: 'Duì, hěn hǎo!', spanish: '¡Eso es, muy bien!' },
      { ...dragonLine('eye'), speaker: 'Maestro', pinyin: 'Hǎo, qǐng nǐ zài huà yíxià.', spanish: 'Bien, da otra pincelada, por favor.' },
      { ...DRAGON_GRATITUDE, speaker: 'Dragón', pinyin: 'Xièxie!', spanish: '¡Gracias!' },
      { ...dragonLine('won'), speaker: 'Maestro', pinyin: 'Tài hǎo le!', spanish: '¡Qué bien!' },
    ],
  },
  {
    id: 'colors', title: 'Los cinco colores',
    entries: COLORS.map(color => ({
      hanzi: color.hanzi, ...glosses[color.hanzi], swatch: color.hex, clips: [color.audio],
    })),
  },
];
