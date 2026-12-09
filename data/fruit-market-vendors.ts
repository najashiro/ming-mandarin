import type { FruitId, VendorId } from '@/data/fruit-market';

export type VendorProfile = {
  gender: 'female';
  greeting: { hanzi: string; pinyin: string; es: string; en: string; audioSrc: string };
  trait: { zh: string; es: string; en: string };
  description: { zh: string; es: string; en: string };
  /** Presentation only: actual prices depend on the stock in the market engine. */
  specialties: readonly FruitId[];
};

/** Original characters; every greeting reproduces DLG-L7-1, turn 1 (book p.185). */
export const VENDOR_PROFILES: Record<VendorId, VendorProfile> = {
  lin: {
    gender: 'female',
    greeting: {
      hanzi: '您好，您要什么？', pinyin: 'Nín hǎo, nín yào shénme?',
      es: 'Hola, ¿qué desea?', en: 'Hello, what would you like?',
      audioSrc: '/audio/mandarin/l7-681237b959d8f5c6.mp3',
    },
    trait: { zh: '耐心', es: 'Paciente', en: 'Patient' },
    description: { zh: '慢慢选，不着急。', es: 'Te ayuda a elegir con paciencia y sin prisas.', en: 'She helps you choose patiently, without rushing.' },
    specialties: ['apple', 'banana'],
  },
  mei: {
    gender: 'female',
    greeting: {
      hanzi: '您好，您要什么？', pinyin: 'Nín hǎo, nín yào shénme?',
      es: 'Hola, ¿qué desea?', en: 'Hello, what would you like?',
      audioSrc: '/audio/fruit-market-vendors/fmv-mei-greeting-v2.mp3',
    },
    trait: { zh: '活泼', es: 'Alegre', en: 'Playful' },
    description: { zh: '笑着聊水果。', es: 'Te recibe con una sonrisa y curiosidad por tus gustos.', en: 'She welcomes you with a smile and asks about your tastes.' },
    specialties: ['strawberry', 'cherry'],
  },
  chen: {
    gender: 'female',
    greeting: {
      hanzi: '您好，您要什么？', pinyin: 'Nín hǎo, nín yào shénme?',
      es: 'Hola, ¿qué desea?', en: 'Hello, what would you like?',
      audioSrc: '/audio/fruit-market-vendors/fmv-chen-greeting-v2.mp3',
    },
    trait: { zh: '爽快', es: 'Directa', en: 'Straightforward' },
    description: { zh: '说话简短、干脆。', es: 'Va al grano y habla con claridad.', en: 'She gets to the point and speaks clearly.' },
    specialties: ['blueberry', 'grape'],
  },
  lan: {
    gender: 'female',
    greeting: {
      hanzi: '您好，您要什么？', pinyin: 'Nín hǎo, nín yào shénme?',
      es: 'Hola, ¿qué desea?', en: 'Hello, what would you like?',
      audioSrc: '/audio/fruit-market-vendors/fmv-lan-greeting-v2.mp3',
    },
    trait: { zh: '温和', es: 'Serena', en: 'Calm' },
    description: { zh: '轻声招呼，慢慢看。', es: 'Te invita con calma a mirar la fruta.', en: 'She gently invites you to take a look at the fruit.' },
    specialties: ['mango', 'orange', 'watermelon'],
  },
};
