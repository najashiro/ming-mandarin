import { lines } from './lines';

// Mandarin turns and glosses from L7 (DLG-L7-2, PH-L7-40e448eeb2e66320),
// L2–3 drinks and L4 plans. Shopkeepers keep their original Míng recordings.
export const counter = {
  ...lines,
  fitting: {
    zh: '您看这件怎么样？',
    py: 'Nín kàn zhè jiàn zěnmeyàng?',
    es: '¿Qué le parece este?',
    src: '/audio/mandarin/l7-e772f96ac451f577.mp3',
  },
  fits: {
    zh: '这件不错。',
    py: 'Zhè jiàn búcuò.',
    es: 'Esta está bastante bien.',
    src: '/audio/mandarin/l7-d4074f7403c560aa.mp3',
  },
  expensive: {
    zh: '太贵了！',
    py: 'Tài guì le!',
    es: '¡Es demasiado caro!',
    src: '/audio/mandarin/l7-e6921dc9b41f1965.mp3',
  },
  drink: {
    zh: '你要什么饮料？',
    py: 'Nǐ yào shénme yǐnliào?',
    es: '¿Qué bebida quieres?',
    src: '/audio/mandarin/example-d7cf68ed3445e3d4.mp3',
  },
  tea: { zh: '我要茶。', py: 'Wǒ yào chá.', es: 'Quiero té.', src: '/audio/mandarin/l3-s-5cd849192f.mp3' },
  coffee: {
    zh: '我要咖啡。',
    py: 'wǒ yào kāfēi.',
    es: 'Quiero café.',
    src: '/audio/mandarin/vocab-7ed07f99e762857a8aaa.mp3',
  },
};
export const options = {
  shop: ['fitting', 'fits', 'expensive'],
  film: ['goToMovie', 'greatIdea', 'noTime'],
  cafe: ['drink', 'tea', 'coffee'],
} as const;
export type Answer = (typeof options)[keyof typeof options][1 | 2];
