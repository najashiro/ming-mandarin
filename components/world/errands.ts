// Practice prompts from Míng's clock, campus map and lesson 6. Times
// are rendered numerically in the help layer, as on the city clock.
export const errandLines = {
  askHour: {
    zh: '现在几点？',
    py: 'xiànzài jǐ diǎn',
    es: '¿Qué hora es?',
    src: '/audio/world/npc/askHour.mp3',
  },
  at415: {
    zh: '现在四点一刻',
    py: 'xiànzài sì diǎn yí kè',
    es: 'Son las 4:15.',
    src: '/audio/world/player/at415.mp3',
  },
  at430: {
    zh: '现在四点半',
    py: 'xiànzài sì diǎn bàn',
    es: 'Son las 4:30.',
    src: '/audio/world/player/at430.mp3',
  },
  at445: {
    zh: '现在四点四十五分',
    py: 'xiànzài sì diǎn sì shí wǔ fēn',
    es: 'Son las 4:45.',
    src: '/audio/world/player/at445.mp3',
  },
  at500: { zh: '现在五点', py: 'xiànzài wǔ diǎn', es: 'Son las 5:00.', src: '/audio/world/player/at500.mp3' },
  at515: {
    zh: '现在五点一刻',
    py: 'xiànzài wǔ diǎn yí kè',
    es: 'Son las 5:15.',
    src: '/audio/world/player/at515.mp3',
  },
  at530: {
    zh: '现在五点半',
    py: 'xiànzài wǔ diǎn bàn',
    es: 'Son las 5:30.',
    src: '/audio/world/player/at530.mp3',
  },
  at545: {
    zh: '现在五点四十五分',
    py: 'xiànzài wǔ diǎn sì shí wǔ fēn',
    es: 'Son las 5:45.',
    src: '/audio/world/player/at545.mp3',
  },
  at600: {
    zh: '现在六点',
    py: 'xiànzài liù diǎn',
    es: 'Son las 6:00.',
    src: '/audio/world/player/at600.mp3',
  },
  at615: {
    zh: '现在六点一刻',
    py: 'xiànzài liù diǎn yí kè',
    es: 'Son las 6:15.',
    src: '/audio/world/player/at615.mp3',
  },
  askCanteen: {
    zh: '你好，请问食堂在哪儿？',
    py: 'Nǐ hǎo, qǐngwèn shítáng zài nǎr?',
    es: 'Hola, disculpa, ¿dónde está el comedor?',
    src: '/audio/world/npc/askCanteen.mp3',
  },
  askLibrary: {
    zh: '图书馆在哪儿？',
    py: 'Túshūguǎn zài nǎr?',
    es: '¿Dónde está la biblioteca?',
    src: '/audio/world/npc/askLibrary.mp3',
  },
  gratitude: { zh: '谢谢你。', py: 'Xièxie nǐ.', es: 'Gracias.', src: '/audio/world/npc/gratitude.mp3' },
  canteen: {
    zh: '食堂在校门右边。',
    py: 'Shítáng zài xiàomén yòubian.',
    es: 'El comedor está a la derecha de la entrada del campus.',
    src: '/audio/world/player/canteen.mp3',
  },
  library: {
    zh: '图书馆在食堂北边。',
    py: 'Túshūguǎn zài shítáng běibian.',
    es: 'La biblioteca está al norte del comedor.',
    src: '/audio/world/player/library.mp3',
  },
  gym: {
    zh: '图书馆西边是体育馆。',
    py: 'Túshūguǎn xībian shì tǐyùguǎn.',
    es: 'Al oeste de la biblioteca está el gimnasio.',
    src: '/audio/world/player/gym.mp3',
  },
  office: {
    zh: '食堂旁边是办公楼。',
    py: 'Shítáng pángbiān shì bàngōnglóu.',
    es: 'Al lado del comedor está el edificio de oficinas.',
    src: '/audio/world/player/office.mp3',
  },
} as const;
