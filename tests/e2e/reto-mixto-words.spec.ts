import { expect, test } from '@playwright/test';
import { approvedVocabularyMedia } from './helpers/vocabulary-media';

const wordAudio = '/audio/hide-and-seek/hide-5bdb0c20d333ea94.mp3';
const cardPath = `/study/l6/vocabulary?card=${encodeURIComponent('v-后边')}`;

const cases = [
  { width: 320, outcome: 'correct', withSupport: false },
  { width: 320, outcome: 'incorrect', withSupport: false },
  { width: 390, outcome: 'correct', withSupport: false },
  { width: 390, outcome: 'incorrect', withSupport: false },
  { width: 390, outcome: 'correct', withSupport: true },
] as const;

for (const { width, outcome, withSupport } of cases) {
  test(`Reto Mixto: 后边 conserva palabra, audio y tarjeta · ${width}px · ${outcome}${withSupport ? ' · apoyo visual' : ''}`, async ({ page, context }, info) => {
    await page.setViewportSize({ width, height: 844 });
    // Nonquiz diagrams support feedback; they never reveal a listening answer.
    const media = withSupport ? approvedVocabularyMedia.filter(image => image.wordId === 'v-后边') : [];
    if (withSupport) expect(media).toHaveLength(1);
    await context.route('**/api/vocabulary/images', route => route.fulfill({ json: media }));
    await page.addInitScript(() => {
      const NativeAudio = window.Audio;
      window.Audio = function (src?: string) {
        const audio = new NativeAudio(src);
        (window as typeof window & { mixedWordAudio?: HTMLAudioElement }).mixedWordAudio = audio;
        return audio;
      } as unknown as typeof Audio;
    });
    await page.goto('/study/l6/games?game=reto-mixto');
    await expect(page.locator('.arcade-root')).toHaveAttribute('data-hydrated', 'true');
    await expect(page.getByRole('button', { name: 'Comenzar reto', exact: true })).toBeEnabled();
    await page.evaluate(() => {
      let state = 682;
      Math.random = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 2 ** 32; };
    });
    await page.getByRole('button', { name: 'Comenzar reto', exact: true }).click();
    const game = page.locator('.mixed-challenge.playing');
    await expect(game.locator('.mixed-progress-head .eyebrow')).toHaveText('Audio → palabra');
    const options = game.locator('.mixed-text-options');
    await expect(options.getByRole('button')).toHaveCount(4);
    await expect(options.getByRole('button', { name: '后边', exact: true })).toBeVisible();
    await expect(options.getByRole('button', { name: '后', exact: true })).toHaveCount(0);
    await expect(game.locator('[lang="zh-Latn-pinyin"]')).toHaveCount(0);
    await expect(game.getByRole('img')).toHaveCount(0);
    await game.getByRole('button', { name: 'Escuchar audio de la pregunta', exact: true }).click();
    await expect.poll(() => page.evaluate(() => {
      const audio = (window as typeof window & { mixedWordAudio?: HTMLAudioElement }).mixedWordAudio;
      return audio?.src ? new URL(audio.src).pathname : '';
    })).toBe(wordAudio);
    await expect.poll(() => page.evaluate(() => (window as typeof window & { mixedWordAudio?: HTMLAudioElement }).mixedWordAudio?.currentTime ?? 0)).toBeGreaterThan(0);

    await options.getByRole('button', { name: outcome === 'correct' ? '后边' : '北边', exact: true }).click();
    const feedback = game.locator(`.mixed-feedback.${outcome}`);
    await expect(feedback).toBeVisible();
    await expect(feedback.locator(':scope > strong')).toHaveText('后边');
    await expect(feedback.locator('h3')).toHaveText('hòubian');
    await expect(feedback.locator('.mixed-correction-meaning')).toHaveText('atrás; detrás; posterior');
    await expect(feedback.locator('.mixed-usage-example')).toContainText('饭馆后边有一条胡同。');
    await expect(feedback.getByRole('link', { name: 'Hanzi ↗', exact: true })).toHaveCount(0);
    const link = feedback.getByRole('link', { name: 'Ver tarjeta ↗', exact: true });
    await expect(link).toHaveAttribute('href', cardPath);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    const round = await game.locator('.mixed-hud h2').textContent();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    if (withSupport) {
      const picture = feedback.getByRole('img', { name: /Apoyo visual de/ });
      await expect(picture).toBeVisible();
      await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
      await expect.poll(() => feedback.evaluate(element => {
        const actions = element.querySelector('.mixed-correction-actions')!.getBoundingClientRect();
        const picture = element.querySelector('.mixed-prompt-image')!.getBoundingClientRect();
        const nav = document.querySelector('.mobile-nav');
        const bottom = nav && getComputedStyle(nav).display !== 'none' ? nav.getBoundingClientRect().top : innerHeight;
        const header = document.querySelector('.topbar')!.getBoundingClientRect().bottom;
        return actions.bottom < picture.top && actions.top >= header && actions.bottom <= bottom;
      })).toBe(true);
    }
    await expect(feedback).toHaveCSS('opacity', '1');
    await page.screenshot({ path: info.outputPath(`houbian-${width}-${outcome}${withSupport ? '-image' : ''}.png`), fullPage: true, animations: 'disabled' });
    if (withSupport) await page.screenshot({ path: info.outputPath('houbian-viewport.png'), animations: 'disabled' });

    const popupPromise = page.waitForEvent('popup');
    await link.click();
    const popup = await popupPromise;
    await expect(popup).toHaveURL(new URL(cardPath, page.url()).href);
    const card = popup.getByRole('article', { name: 'Ficha de 后边', exact: true });
    await expect(card).toBeVisible();
    await expect(card.locator('.vocabulary-word')).toHaveText('后边');
    await expect(card.locator('.word-pinyin')).toHaveText('hòubian');
    await expect(card.locator('.vocabulary-translation')).toHaveText('atrás; detrás; posterior');
    await card.getByRole('button', { name: 'Ver ejemplo: 后边', exact: true }).click();
    await expect(card.locator('.vocabulary-example-text')).toContainText('饭馆后边有一条胡同。');
    await popup.close();
    await expect(game.locator('.mixed-hud h2')).toHaveText(round!);
    await expect(feedback).toBeVisible();
    await feedback.getByRole('button', { name: 'Continuar →', exact: true }).click();
    await expect(game.locator('.mixed-hud h2')).toContainText('Ronda 2 /');
  });
}
