// Compact snapshot for the first-person game. Keep full curriculum and audio
// indexes in the verification test, outside the client bundle.
export type Line = { zh: string; py: string; es: string; src: string };

export const lines = {
  // DLG-L6-2
  l6t1: { zh: "宋华，你家在哪儿？", py: "Sòng Huá, nǐ jiā zài nǎr?", es: "Song Hua, ¿dónde está tu casa?", src: "/audio/mandarin/l6-dialogue-3dc00d24f490df7d.mp3" },
  l6t2: { zh: "别着急，林小姐。你现在在什么地方？", py: "Bié zháojí, Lín xiǎojie. Nǐ xiànzài zài shénme dìfang?", es: "No te preocupes, señorita Lin. ¿Dónde estás ahora?", src: "/audio/mandarin/l6-dialogue-7e5297271aa4cccd.mp3" },
  l6t3: { zh: "我也不知道。对了，我在一个超市前边。", py: "Wǒ yě bù zhīdào. Duì le, wǒ zài yí ge chāoshì qiánbian.", es: "Yo tampoco lo sé. Ah, estoy delante de un supermercado.", src: "/audio/mandarin/l6-dialogue-826f105b208f48d2.mp3" },
  l6t4: { zh: "对面有没有一个饭馆？", py: "Duìmiàn yǒu méiyǒu yí ge fànguǎn?", es: "¿Hay un restaurante enfrente?", src: "/audio/mandarin/example-797db1479e80f02a.mp3" },
  l6t5: { zh: "有。有一个很大的饭馆。", py: "Yǒu. Yǒu yí ge hěn dà de fànguǎn.", es: "Sí. Hay un restaurante muy grande.", src: "/audio/mandarin/l6-dialogue-71b982396d0b2fc0.mp3" },
  l6t6: { zh: "你先过马路。饭馆后边有一条胡同。", py: "Nǐ xiān guò mǎlù. Fànguǎn hòubian yǒu yì tiáo hútòng.", es: "Cruza primero la calle. Detrás del restaurante hay un callejón.", src: "/audio/mandarin/l6-dialogue-8152800eacf058be.mp3" },
  l6t7: { zh: "等一下，你说什么？", py: "Děng yíxià, nǐ shuō shénme?", es: "Espera un momento, ¿qué dices?", src: "/audio/mandarin/game-1ba9b61aae7944da.mp3" },
  l6t8: { zh: "饭馆后边有一条胡同，对吗？", py: "Fànguǎn hòubian yǒu yì tiáo hútòng, duì ma?", es: "Detrás del restaurante hay un callejón, ¿verdad?", src: "/audio/mandarin/game-f4d57975c626d2b7.mp3" },
  l6t9: { zh: "什么叫“胡同”？", py: "Shénme jiào “hútòng”?", es: "¿Qué significa «hutong»?", src: "/audio/mandarin/game-5462183e034de429.mp3" },
  l6t10: { zh: "就是小街道。", py: "Jiù shì xiǎo jiēdào.", es: "Es una calle pequeña.", src: "/audio/mandarin/game-a67cd2261cd908c4.mp3" },
  l6t11: { zh: "对，这儿有一条胡同。", py: "Duì, zhèr yǒu yì tiáo hútòng.", es: "Sí, aquí hay un callejón.", src: "/audio/mandarin/l6-dialogue-d3cda0c997f5959e.mp3" },
  l6t12: { zh: "我家就在这条胡同里，是35号。", py: "Wǒ jiā jiù zài zhè tiáo hútòng li, shì sānshíwǔ hào.", es: "Mi casa está justo en este callejón, en el número 35.", src: "/audio/mandarin/l6-dialogue-5492270c25ca60df.mp3" },
  l6t13: { zh: "好的，谢谢你。这条街真小。", py: "Hǎo de, xièxie nǐ. Zhè tiáo jiē zhēn xiǎo.", es: "De acuerdo, gracias. Esta calle es realmente pequeña.", src: "/audio/mandarin/l6-dialogue-be6f08c47e8315b5.mp3" },
  l6t14: { zh: "这就是老北京的胡同。", py: "Zhè jiù shì lǎo Běijīng de hútòng.", es: "Así son los callejones del antiguo Pekín.", src: "/audio/mandarin/l6-dialogue-16f1873ad120a04d.mp3" },

  // DLG-L7-1
  l7t1: { zh: "您好，您要什么？", py: "Nín hǎo, nín yào shénme?", es: "Hola, ¿qué desea?", src: "/audio/mandarin/l7-681237b959d8f5c6.mp3" },
  l7t2: { zh: "我想买点儿苹果。", py: "Wǒ xiǎng mǎi diǎnr píngguǒ.", es: "Quisiera comprar unas manzanas.", src: "/audio/mandarin/l7-f11e1ed95905c33d.mp3" },
  l7t3: { zh: "先生，您的汉语真好。", py: "Xiānsheng, nín de Hànyǔ zhēn hǎo.", es: "Señor, su chino es muy bueno.", src: "/audio/mandarin/l7-aec8a641c6e9ac15.mp3" },
  l7t4: { zh: "哪里，我的汉语不太好。苹果多少钱一斤？", py: "Nǎli, wǒ de Hànyǔ bú tài hǎo. Píngguǒ duōshao qián yì jīn?", es: "Qué va, mi chino no es muy bueno. ¿Cuánto cuesta medio kilo de manzanas?", src: "/audio/mandarin/l7-b6881d39515929e9.mp3" },
  l7t5: { zh: "五块五一斤。", py: "Wǔ kuài wǔ yì jīn.", es: "Cinco yuanes con cincuenta por medio kilo.", src: "/audio/mandarin/l7-d4987112d5e986f9.mp3" },
  l7t6: { zh: "这个……我问您一个问题：这个汉语怎么说？", py: "Zhège… wǒ wèn nín yí ge wèntí: zhège Hànyǔ zěnme shuō?", es: "Esto… le hago una pregunta: ¿cómo se dice esto en chino?", src: "/audio/mandarin/l7-1cbf0b1d195b60b8.mp3" },
  l7t7: { zh: "这叫“草莓”。", py: "Zhè jiào “cǎoméi”.", es: "Esto se llama «fresa».", src: "/audio/mandarin/l7-c3e35c0708645461.mp3" },
  l7t8: { zh: "草莓怎么卖？", py: "Cǎoméi zěnme mài?", es: "¿A cuánto vende las fresas?", src: "/audio/mandarin/l7-533515735d7a7427.mp3" },
  l7t9: { zh: "十六块一斤。", py: "Shíliù kuài yì jīn.", es: "Dieciséis yuanes por medio kilo.", src: "/audio/mandarin/l7-d39052a65689eac0.mp3" },
  l7t10: { zh: "您的草莓真贵。", py: "Nín de cǎoméi zhēn guì.", es: "Sus fresas son muy caras.", src: "/audio/mandarin/l7-282f6fcfe44e4643.mp3" },
  l7t11: { zh: "不贵，我的草莓好吃。您可以尝一下。", py: "Bú guì, wǒ de cǎoméi hǎochī. Nín kěyǐ cháng yíxià.", es: "No son caras; mis fresas son ricas. Puede probarlas.", src: "/audio/mandarin/l7-1713b054a581210c.mp3" },
  l7t12: { zh: "便宜点儿吧，十四块一斤，好吗？", py: "Piányi diǎnr ba, shísì kuài yì jīn, hǎo ma?", es: "Baje un poco el precio: catorce yuanes por medio kilo, ¿le parece?", src: "/audio/mandarin/l7-04b1122145bb723c.mp3" },
  l7t13: { zh: "三十块两斤。", py: "Sānshí kuài liǎng jīn.", es: "Treinta yuanes por un kilo.", src: "/audio/mandarin/l7-7ecfe2cdda6d5f0e.mp3" },
  l7t14: { zh: "好吧。我要两斤草莓和四斤苹果。", py: "Hǎo ba. Wǒ yào liǎng jīn cǎoméi hé sì jīn píngguǒ.", es: "Está bien. Quiero un kilo de fresas y dos kilos de manzanas.", src: "/audio/mandarin/l7-f884f2b30d0b2038.mp3" },
  l7t15: { zh: "一共五十二块钱。我送您两个草莓。您还要什么？", py: "Yígòng wǔshí'èr kuài qián. Wǒ sòng nín liǎng ge cǎoméi. Nín hái yào shénme?", es: "Son cincuenta y dos yuanes en total. Le regalo dos fresas. ¿Qué más desea?", src: "/audio/mandarin/l7-70d380ac826f8446.mp3" },
  l7t16: { zh: "不要了，谢谢。给您钱。", py: "Bú yào le, xièxie. Gěi nín qián.", es: "Nada más, gracias. Aquí tiene el dinero.", src: "/audio/mandarin/l7-74441fa58d741f06.mp3" },
  l7t17: { zh: "好，您给我六十，我找您八块。好吃您再来。", py: "Hǎo, nín gěi wǒ liùshí, wǒ zhǎo nín bā kuài. Hǎochī nín zài lái.", es: "Bien, me da sesenta y le devuelvo ocho yuanes. Si le gustan, vuelva.", src: "/audio/mandarin/l7-09c22500414d1683.mp3" },

  // Short alternatives and closing scene.
  where: { zh: "你现在在什么地方？", py: "Nǐ xiànzài zài shénme dìfang?", es: "¿Dónde estás ahora?", src: "/audio/mandarin/example-5a7a6ab6bf077bb0.mp3" },
  location: { zh: "我在超市前边。", py: "Wǒ zài chāoshì qiánbian.", es: "Estoy delante del supermercado.", src: "/audio/mandarin/example-2cfc2f549173fb21.mp3" },
  behind: { zh: "饭馆后边有一条胡同。", py: "Fànguǎn hòubian yǒu yì tiáo hútòng.", es: "Detrás del restaurante hay un callejón.", src: "/audio/mandarin/example-18d7e0114a6a6b2e.mp3" },
  dontKnow: { zh: "我不知道。", py: "Wǒ bù zhīdào.", es: "No lo sé.", src: "/audio/mandarin/example-619e57c10326dacd.mp3" },
  price: { zh: "苹果多少钱一斤？", py: "Píngguǒ duōshao qián yì jīn?", es: "¿Cuánto cuesta medio kilo de manzanas?", src: "/audio/mandarin/l7-027cc1bc05cbadc2.mp3" },
  cheaper: { zh: "便宜点儿吧。", py: "Piányi diǎnr ba.", es: "Baje un poco el precio, por favor.", src: "/audio/mandarin/l7-ecdf8117ad4d4da9.mp3" },
  pay: { zh: "我给您钱。", py: "Wǒ gěi nín qián.", es: "Le doy el dinero.", src: "/audio/mandarin/l7-3236700990c383f6.mp3" },
  order: { zh: "我买两斤草莓。", py: "Wǒ mǎi liǎng jīn cǎoméi.", es: "Compro un kilo de fresas.", src: "/audio/mandarin/l7-16db3ebbca5bd4d9.mp3" },
  welcome: { zh: "你们好，欢迎，欢迎！", py: "Nǐmen hǎo, huānyíng, huānyíng!", es: "¡Hola! ¡Bienvenidos, bienvenidos!", src: "/audio/mandarin/l5-2eaaed9b44e5da78.mp3" },
  birthday: { zh: "生日快乐！这是你的生日礼物。", py: "Shēngrì kuàilè! Zhè shì nǐ de shēngrì lǐwù.", es: "¡Feliz cumpleaños! Este es tu regalo de cumpleaños.", src: "/audio/mandarin/l5-5a6ee053aa73f0d0.mp3" },
  wish: { zh: "祝你生日快乐！", py: "Zhù nǐ shēngrì kuàilè!", es: "¡Te deseo un feliz cumpleaños!", src: "/audio/mandarin/l5-ffc32d99a97ed5e5.mp3" },
  shortWish: { zh: "生日快乐！", py: "Shēngrì kuàilè!", es: "¡Feliz cumpleaños!", src: "/audio/mandarin/l5-3b35d1d694fa64fb.mp3" },
  birthdayGift: { zh: "这是你的生日礼物。", py: "Zhè shì nǐ de shēngrì lǐwù.", es: "Este es tu regalo de cumpleaños.", src: "/audio/mandarin/l5-3b495a005559fa17.mp3" },
  youreWelcome: { zh: "不客气。", py: "Bú kèqi.", es: "De nada.", src: "/audio/mandarin/l5-9f224af7a563a939.mp3" },
  toast: { zh: "来，咱们干杯！", py: "Lái, zánmen gānbēi!", es: "¡Vamos, brindemos!", src: "/audio/mandarin/l5-63798cd048df43b6.mp3" },
  cheers: { zh: "干杯！祝林强生日快乐！", py: "Gānbēi! Zhù Lín Qiáng shēngrì kuàilè!", es: "¡Salud! ¡Feliz cumpleaños, Lin Qiang!", src: "/audio/mandarin/l5-8160bf3da9433b2a.mp3" },
  happy: { zh: "你们来，我特别高兴。", py: "Nǐmen lái, wǒ tèbié gāoxìng.", es: "Me alegra muchísimo que hayan venido.", src: "/audio/mandarin/l5-adb52ab59d36b3bd.mp3" },
  hi: { zh: "你好！", py: "Nǐ hǎo!", es: "¡Hola!", src: "/audio/mandarin/l1-g-nihao.mp3" },

  // Vocabulary on the street and in the bag.
  restaurant: { zh: "饭馆", py: "fànguǎn", es: "restaurante", src: "/audio/directions/directions-ac2fd54555348e38.mp3" },
  supermarket: { zh: "超市", py: "chāoshì", es: "supermercado", src: "/audio/mandarin/game-fc63db3dd42214b4.mp3" },
  lane: { zh: "胡同", py: "hútòng", es: "hutong; callejón", src: "/audio/mandarin/vocabulary-f54d8bb719cc6dbe.mp3" },
  apples: { zh: "苹果", py: "píngguǒ", es: "manzana", src: "/audio/mandarin/vocab-df57984c82294cfb1ac6.mp3" },
  berries: { zh: "草莓", py: "cǎoméi", es: "fresa", src: "/audio/mandarin/l7-0576b1b6993004c3.mp3" },
  gift: { zh: "礼物", py: "lǐwù", es: "regalo; obsequio", src: "/audio/mandarin/l5-8af0d033f8013535.mp3" },

  // L7 workbook adaptations and Míng market phrases, including its two-jin order.
  buy: { zh: "我想买点儿草莓。", py: "Wǒ xiǎng mǎi diǎnr cǎoméi.", es: "Quisiera comprar unas fresas.", src: "/audio/mandarin/l7-fa6fcd5fd3030e2f.mp3" },
  bargain: { zh: "可以便宜一点儿吗？", py: "Kěyǐ piányi yìdiǎnr ma?", es: "¿Puede bajar un poco el precio?", src: "/audio/mandarin/l7-ed884f740998ceae.mp3" },
  thanks: { zh: "谢谢！", py: "Xièxie!", es: "¡Gracias!", src: "/audio/mandarin/l1-s-thanks.mp3" },
  okay: { zh: "可以。", py: "Kěyǐ.", es: "De acuerdo.", src: "/audio/mandarin/l1-v-79176103e6.mp3" },
  buyTwo: { zh: "我要两斤草莓。", py: "Wǒ yào liǎng jīn cǎoméi.", es: "Quiero un kilo de fresas.", src: "/audio/fruit-market/fm-6fa97e5a219ec2.mp3" },
} satisfies Record<string, Line>;

export type LineId = keyof typeof lines;
