import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const asModule = source => `data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText).toString('base64')}`;
const dataUrl = asModule(await readFile(path.join(root, 'data/fruit-market.ts'), 'utf8'));
const { FRUITS } = await import(dataUrl);
const engineSource = (await readFile(path.join(root, 'lib/fruit-market.ts'), 'utf8')).replaceAll("'@/data/fruit-market'", JSON.stringify(dataUrl));
const { createMarket, chineseMoney, quantityChinese } = await import(asModule(engineSource));
const prices = new Set(), totals = new Set();
for (let seed = 1; seed <= 9999; seed++) for (const item of createMarket(seed).items) for (const offer of Object.values(item.offers)) {
  for (let price = offer.floor; price <= offer.price; price += 50) { prices.add(price); totals.add(price * item.quantity); }
}
const clips = new Map();
function add(input, expectedPinyin, kind) {
  const key = `${input}|${expectedPinyin}`;
  const digest = createHash('sha256').update(key).digest('hex').slice(0, 14);
  clips.set(key, { id: `fm-${digest}`, file: `fm-${digest}.mp3`, input, expectedPinyin, kind });
}
add('欢迎来到明的水果市场。', 'Huānyíng lái dào Míng de shuǐguǒ shìchǎng.', 'welcome');
for (const text of [{ hanzi: '我要', pinyin: 'wǒ yào' }, { hanzi: '多少钱', pinyin: 'duōshao qián' }, { hanzi: '半斤', pinyin: 'bàn jīn' }, { hanzi: '五斤', pinyin: 'wǔ jīn' }]) add(text.hanzi, text.pinyin, 'word');
for (const fruit of FRUITS) {
  if (['blueberry', 'watermelon', 'mango'].includes(fruit.id)) add(fruit.hanzi, fruit.pinyin, 'fruit');
  // Full adapted turns keep the default narration natural instead of syllable splicing.
  add(`${fruit.hanzi}多少钱一斤？`, `${fruit.pinyin} duōshao qián yì jīn?`, 'question');
  const quantity = quantityChinese(fruit.quantity);
  add(`我要${quantity.hanzi}${fruit.hanzi}。`, `Wǒ yào ${quantity.pinyin} ${fruit.pinyin}.`, 'order');
}
for (const fen of [...prices].sort((a,b) => a-b)) {
  const money = chineseMoney(fen);
  add(`${money.hanzi}一斤。`, `${money.pinyin} yì jīn.`, 'price');
  add(`可以，${money.hanzi}一斤。`, `Kěyǐ, ${money.pinyin} yì jīn.`, 'accepted');
}
for (const fen of [...totals].sort((a,b) => a-b)) {
  const money = chineseMoney(fen);
  add(`一共${money.hanzi}。`, `Yígòng ${money.pinyin}.`, 'checkout');
}
for (const fen of [100, 125, 150, 175]) {
  const money = chineseMoney(fen);
  add(money.hanzi, money.pinyin, 'amount');
}
const manifest = { version: 1, origin: 'Míng editorial game audio; not original textbook recordings.', language: 'zh-CN', voice: 'marin', model: 'gpt-4o-mini-tts', fruitCount: FRUITS.length, pricesFen: [...prices].sort((a,b)=>a-b), totalsFen: [...totals].sort((a,b)=>a-b), clips: [...clips.values()] };
const target = path.join(root, 'data/fruit-market-audio.json');
const output = `${JSON.stringify(manifest, null, 2)}\n`;
if (process.argv.includes('--check')) {
  if (await readFile(target, 'utf8') !== output) throw new Error('Fruit market audio manifest is stale.');
} else await writeFile(target, output);
console.log(JSON.stringify({ clips: clips.size, fruits: FRUITS.length, prices: prices.size, totals: totals.size }));
