import { test, expect } from '@playwright/test';
import media from '../../data/lesson4-media.json' with { type: 'json' };
import { normalizePinyinForComparison } from '../../lib/pinyin';

test('L4: nuevas fotografías y diagramas se muestran en tarjetas móviles', async ({ page }, info) => {
  test.setTimeout(60_000);
  await page.route('**/api/vocabulary/images', route => route.fulfill({ json: media }));
  for (const [width, word] of [[320,'v-跑步'],[390,'v-午饭'],[390,'v-明天'],[390,'v-刻'],[430,'v-起床'],[390,'v-学校'],[320,'v-女生'],[430,'v-运动'],[390,'v-手机']] as const) {
    await page.setViewportSize({width,height:844});
    await page.goto(`/study/l4/vocabulary?card=${encodeURIComponent(word)}`);
    await page.waitForLoadState('networkidle');
    const card=page.locator('.vocabulary-card');
    await expect(card).toHaveCount(1);
    await expect(card.locator('img')).toBeVisible();
    await expect.poll(()=>card.locator('img').evaluate((image:HTMLImageElement)=>image.complete&&image.naturalWidth>0)).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
    await card.screenshot({path:info.outputPath(`${width}-${word}.png`)});
  }
});

test('L4: reto mixto incluye imágenes y construcción, y retira aprobaciones ocultas', async ({ page }, info) => {
  test.setTimeout(60_000);
  await page.route('**/api/vocabulary/images', route => route.fulfill({ json: media }));
  await page.goto('/study/l4/games');
  await expect(page.locator('.arcade-root')).toHaveAttribute('data-hydrated', 'true');
  await page.locator('[data-game="reto-mixto"]').getByRole('button', { name: /Jugar/ }).click();
  await page.evaluate(() => { Math.random = () => .42; });
  await page.getByRole('button', { name: 'Comenzar reto', exact: true }).click();
  const seen=new Set<string>();
  for(let i=0;i<5;i++) {
    seen.add((await page.locator('.mixed-progress-head .eyebrow').textContent())!);
    const images=page.locator('.mixed-prompt-image img, .mixed-image-options img');
    const questionImageCount = await images.count();
    if(questionImageCount) {
      await expect.poll(()=>images.first().evaluate((image:HTMLImageElement)=>image.complete&&image.naturalWidth>0)).toBe(true);
      await page.screenshot({path:info.outputPath(`l4-mixed-${i}.png`),fullPage:true});
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
    if(await page.locator('.mixed-token-bank').count()) {
      while(await page.locator('.mixed-token-bank button').count()) await page.locator('.mixed-token-bank button').first().click();
      await page.getByRole('button',{name:'Comprobar',exact:true}).click();
    } else await page.locator('.mixed-text-options button, .mixed-image-options button').first().click();
    const feedback = page.locator('.mixed-feedback');
    await expect(feedback).toBeVisible();
    if (questionImageCount) {
      await expect(feedback.locator('img')).toHaveCount(0);
      await expect(images).toHaveCount(questionImageCount);
    }
    await page.getByRole('button',{name:'Continuar →',exact:true}).click();
  }
  expect(seen.size).toBeGreaterThanOrEqual(4);
  expect([...seen].some(mode=>mode.includes('imagen')||mode.includes('Imagen'))).toBe(true);
  expect(seen.has('Construir respuesta')).toBe(true);
  await page.route('**/api/vocabulary/images', route => route.fulfill({ json: [] }));
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await expect(page.locator('.mixed-prompt-image img, .mixed-image-options img')).toHaveCount(0);
});

test('Reto mixto conserva el apoyo visual después de responder una pregunta de audio', async ({ page }) => {
  await page.route('**/api/vocabulary/images', route => route.fulfill({ json: media.filter(image => image.wordId === 'v-刻') }));
  await page.goto('/study/l4/games?game=reto-mixto');
  await expect(page.locator('.arcade-root')).toHaveAttribute('data-hydrated', 'true');
  await page.evaluate(() => {
    let state = 786;
    Math.random = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 2 ** 32; };
  });
  await page.getByRole('button', { name: 'Comenzar reto' }).click();
  const game = page.locator('.mixed-challenge.playing');
  await expect(game.locator('.mixed-progress-head .eyebrow')).toHaveText('Audio → palabra');
  await expect(game.getByRole('img')).toHaveCount(0);
  await game.locator('.mixed-text-options').getByRole('button', { name: '刻', exact: true }).click();
  await expect(game.locator('.mixed-feedback.correct').getByRole('img', { name: /Apoyo visual de/ })).toBeVisible();
});

test('L4: navegación, módulos, diálogos canónicos y regresión L1–L3', async ({ page }) => {
  test.setTimeout(60_000);
  async function visit(path: string) {
    await page.goto(path);
    // Let prefetches settle before deliberately replacing the whole document.
    await page.waitForLoadState('networkidle');
  }
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await visit('/');
  await expect(page.getByRole('link', { name: /LECCIÓN 04/ })).toBeVisible();
  await page.locator('a[href="/study/l4"]').click();
  await page.waitForURL('**/study/l4');
  await page.waitForLoadState('networkidle');
  for (const section of ['vocabulary','dialogues','grammar','hanzi','readings','exercises','radicals','games','exam']) {
    await visit(`/study/l4/${section}`);
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('main')).not.toContainText('Application error');
    await expect(page.locator('body')).not.toContainText(/source_refs|lesson4_selection|grammar_id|phrase_evidence_id/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  }
  await visit('/study/l4/dialogues');
  await expect(page.locator('.dialogue-turn')).toHaveCount(27);
  await expect(page.getByRole('heading', { name: '4.1 你几点有课？' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '4.2 你们班有多少人？' })).toBeVisible();
  await visit('/study/l4/readings');
  await expect(page.locator('.corpus-dialogue')).toHaveCount(6);
  await visit('/study/l4/exercises');
  await expect(page.locator('.documentary-activity')).toHaveCount(62);
  for (const lesson of [1,2,3]) {
    await visit(`/study/l${lesson}/vocabulary`);
    await expect(page.locator('.vocabulary-card').first()).toBeVisible();
    await visit(`/study/l${lesson}/dialogues`);
    expect(await page.locator('.dialogue-turn').count()).toBeGreaterThan(0);
  }
  expect(errors).toEqual([]);
});

test('L4: audio real, imagen transparente, fallback y cambio de lección', async ({ page }, info) => {
  // Model the existing approved-media endpoint; no production DB writes.
  await page.route('**/api/vocabulary/images', route => route.fulfill({ json: media }));
  await page.addInitScript(() => {
    const NativeAudio = window.Audio;
    window.Audio = function(src?: string) {
      const audio = new NativeAudio(src);
      (window as typeof window & { lastStudyAudio?: HTMLAudioElement }).lastStudyAudio = audio;
      return audio;
    } as unknown as typeof Audio;
  });
  await page.goto('/study/l4/vocabulary?card=v-%E7%94%B5%E8%A7%86');
  await page.waitForLoadState('networkidle');
  const card = page.locator('.vocabulary-card');
  await expect(card).toHaveCount(1);
  await expect(card.locator('img')).toBeVisible();
  await expect.poll(() => card.locator('img').evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  await card.getByRole('button', { name: 'Escuchar: 电视', exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as typeof window & { lastStudyAudio?: HTMLAudioElement }).lastStudyAudio?.currentTime ?? 0)).toBeGreaterThan(0);
  await page.screenshot({ path: `test-results/lesson4-${info.project.name}.png`, fullPage: true });
  const imageSrc = await card.locator('img').getAttribute('src');
  expect(imageSrc).toContain('television');
  const selectedImage = await card.locator('img').evaluate((image: HTMLImageElement) => image.currentSrc);
  await page.route(selectedImage, route => route.abort());
  await page.route(new URL(imageSrc!, page.url()).href, route => route.abort());
  await page.reload();
  await expect(card).toBeVisible();
  await expect(card.locator('img')).toHaveCount(0);
  await expect(card).toContainText('televisión; TV');
  await page.getByRole('combobox', { name: 'Lección', exact: true }).selectOption('l3');
  await expect(page).toHaveURL(/\/study\/l3\/vocabulary/);
  await expect(page.locator('.vocabulary-card').first()).toBeVisible();
  await page.goto(`/study/l4/vocabulary?card=${encodeURIComponent('v-睡觉')}`);
  await expect(card.locator('img')).toBeVisible();
  await expect.poll(() => card.locator('img').evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  await page.screenshot({ path: `test-results/lesson4-sleep-${info.project.name}.png`, fullPage: true });
});


test('L4: gira ejemplos globales con pinyin y traducción completos', async ({ page }) => {
  await page.goto('/study/l4/vocabulary');
  const tired = page.getByRole('article', { name: 'Ficha de 累', exact: true });
  await tired.getByRole('button', { name: 'Ver ejemplo: 累', exact: true }).click();
  await expect(tired.locator('.vocabulary-example-text')).toBeVisible();
  await expect(tired.locator('.word-pinyin')).toBeVisible();
  await expect(tired.locator('.vocabulary-example-translation')).toBeVisible();
  await tired.getByRole('button', { name: 'Ver palabra: 累', exact: true }).click();
  await expect(tired.locator('.vocabulary-example')).toHaveCount(0);
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  const half = page.getByRole('article', { name: 'Ficha de 半', exact: true });
  await half.getByRole('button', { name: 'Ver ejemplo: 半', exact: true }).click();
  await expect(half.locator('.vocabulary-example-text')).toBeVisible();
  await expect(half.locator('.word-pinyin')).not.toBeEmpty();
  await expect(half.locator('.vocabulary-example-translation')).not.toBeEmpty();
  await expect(half).not.toContainText(/undefined|null/);
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await page.getByRole('button', { name: 'Anterior', exact: true }).click();
  await expect(half.locator('.vocabulary-example')).toHaveCount(0);
});

test('L4: tarjetas recuperadas y lecturas tienen apoyos completos sin desbordarse', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 320, height: 844 });
  for (const [hanzi, pinyin, spanish] of [
    ['手机', 'shǒujī', 'teléfono celular'],
    ['昨天', 'zuótiān', 'ayer'],
    ['语文', 'yǔwén', 'lengua y literatura'],
    ['里卡多帕尔玛大学孔子学院', "Lǐkǎduō Pà'ěrmǎ Dàxué Kǒngzǐ Xuéyuàn", 'Instituto Confucio de la Universidad Ricardo Palma'],
  ]) {
    await page.goto(`/study/l4/vocabulary?card=${encodeURIComponent(`v-${hanzi}`)}`);
    const card = page.getByRole('article', { name: `Ficha de ${hanzi}`, exact: true });
    await expect(card).toBeVisible();
    expect(normalizePinyinForComparison((await card.locator('.word-pinyin').textContent())!)).toBe(normalizePinyinForComparison(pinyin));
    await expect(card.locator('.vocabulary-translation')).toHaveText(spanish);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  }
  await page.goto('/study/l4/readings');
  const readings = page.locator('.corpus-dialogue');
  await expect(readings).toHaveCount(6);
  for (const reading of await readings.all()) {
    await expect(reading.locator('.pinyin-text')).not.toBeEmpty();
    await expect(reading.locator(':scope > p').nth(2)).not.toBeEmpty();
  }
});

test('L4: 回 y universidad muestran sus ejemplos completos; 下 sigue exceptuada', async ({ page }) => {
  for (const [word, hanzi, spanish] of [
    ['回', '七点半我回学校，我们班有活动。', 'Regresaré a la escuela a las siete y media. Nuestra clase tiene una actividad.'],
    ['里卡多帕尔玛大学', '我是里卡多帕尔玛大学孔子学院的学生。', 'Soy estudiante del Instituto Confucio de la Universidad Ricardo Palma.'],
  ]) {
    await page.goto(`/study/l4/vocabulary?card=${encodeURIComponent(`v-${word}`)}`);
    const card = page.getByRole('article', { name: `Ficha de ${word}`, exact: true });
    await card.getByRole('button', { name: `Ver ejemplo: ${word}`, exact: true }).click();
    await expect(card.locator('.vocabulary-example-text')).toHaveText(hanzi);
    await expect(card.locator('.word-pinyin')).not.toBeEmpty();
    await expect(card.locator('.vocabulary-example-translation')).toHaveText(spanish);
    await card.getByRole('button', { name: `Ver palabra: ${word}`, exact: true }).click();
    await expect(card.locator('.vocabulary-example')).toHaveCount(0);
  }
  await page.goto(`/study/l4/vocabulary?card=${encodeURIComponent('v-下')}`);
  const card = page.getByRole('article', { name: 'Ficha de 下', exact: true });
  await expect(card).toBeVisible();
  await expect(card.getByRole('button', { name: 'Ver ejemplo: 下', exact: true })).toHaveCount(0);
});
