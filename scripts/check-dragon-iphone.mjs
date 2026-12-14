// Usage: node scripts/check-dragon-iphone.mjs [base URL] [capture directory] [easy,medium,hard]
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { webkit, devices, expect } from "@playwright/test";

const url = new URL("/study/l7/games/dragon-colors", process.argv[2] || "http://127.0.0.1:3188");
const output = process.argv[3] || join(tmpdir(), "ming-dragon-iphone-" + Date.now());
const levels = (process.argv[4] || "easy,medium,hard").split(",");
const stages = {
  easy: { label: "Easy", name: "bebé", stage: "hatchling", count: 3 },
  medium: { label: "Medium", name: "joven", stage: "young", count: 4 },
  hard: { label: "Hard", name: "maestro", stage: "master", count: 5 },
};
const colors = {
  红色: ["cinnabar", "#d63d31"],
  绿色: ["jade", "#299657"],
  白色: ["pearl", "#f6f3e8"],
  黑色: ["ink", "#25272d"],
  蓝色: ["lapis", "#326bce"],
};
const legacy = {
  variant: "river",
  paints: ["#123456", "#234567", "#345678", "#456789", "#56789a", "#6789ab"],
};
const key = "ming.dragon-colors.gallery.v1";
const errors = [],
  report = { url: url.href, device: "Emulación iPhone 13 · WebKit", levels: [], audio: [], screenshots: [] };
await mkdir(output, { recursive: true });
const browser = await webkit.launch();
const context = await browser.newContext({
  ...devices["iPhone 13"],
  reducedMotion: "reduce",
  serviceWorkers: "block",
  // A disposable browser profile with one v1 entry that predates dragon ages.
  storageState: {
    cookies: [],
    origins: [{ origin: url.origin, localStorage: [{ name: key, value: JSON.stringify([legacy]) }] }],
  },
});
await context.addInitScript(() => {
  const urls = new WeakMap(),
    buffers = new WeakMap();
  const probe = (window.dragonAudioProbe = { voices: [], music: [] });
  const bytes = Response.prototype.arrayBuffer;
  Response.prototype.arrayBuffer = async function (...args) {
    const data = await bytes.apply(this, args);
    urls.set(data, new URL(this.url).pathname);
    return data;
  };
  const decode = AudioContext.prototype.decodeAudioData;
  AudioContext.prototype.decodeAudioData = function (data, ...args) {
    const result = decode.call(this, data, ...args);
    result.then(
      (buffer) => buffers.set(buffer, urls.get(data)),
      () => {},
    );
    return result;
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    const result = start.apply(this, args);
    if (this.buffer) {
      const samples = this.buffer.getChannelData(0);
      let peak = 0;
      for (let i = 0; i < samples.length; i += 79) peak = Math.max(peak, Math.abs(samples[i]));
      probe.voices.push({
        path: buffers.get(this.buffer),
        duration: this.buffer.duration,
        peak,
        state: this.context.state,
      });
    }
    return result;
  };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    const result = play.apply(this, args);
    result.then(
      () => {
        if (!probe.music.includes(this)) probe.music.push(this);
      },
      () => {},
    );
    return result;
  };
});
const page = await context.newPage();
page.setDefaultTimeout(15000);
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});
page.on("response", (res) => {
  if (res.status() >= 400 && /\/audio\/|\/games\/dragon-colors|\/_next\/static\//.test(res.url()))
    errors.push(res.status() + " " + new URL(res.url()).pathname);
});
const button = (name, root = page) => root.getByRole("button", { name });
const dialog = page.getByRole("dialog");
const street = page.locator(".dc-street-speech");
const comic = (root, speaker, mood) =>
  root.locator('.dc-comic[data-speaker="' + speaker + '"][data-mood="' + mood + '"] [lang="zh-CN"]');
async function capture(name) {
  await page.screenshot({ path: join(output, name + ".png") });
  report.screenshots.push(name + ".png");
}
async function checkJoystick() {
  const stick = page.locator(".dc-joystick");
  const knob = stick.locator(".dc-joystick-knob");
  await expect(stick).toBeVisible();
  const base = await stick.boundingBox();
  const rest = await knob.boundingBox();
  assert(base && rest);
  const centerX = base.x + base.width / 2;
  const centerY = base.y + base.height / 2;
  await page.mouse.move(centerX, centerY);
  await page.mouse.down();
  try {
    await expect(stick).toHaveAttribute("data-active", "true");
    await page.mouse.move(centerX + base.width, centerY - base.height, { steps: 3 });
    await expect.poll(async () => {
      const dragged = await knob.boundingBox();
      return Boolean(dragged && dragged.x > rest.x + 3 && dragged.y < rest.y - 3);
    }, { message: "El joystick no siguió la diagonal" }).toBe(true);
  } finally {
    await page.mouse.up();
  }
  await expect.poll(async () => {
    const returned = await knob.boundingBox();
    return returned ? Math.hypot(returned.x - rest.x, returned.y - rest.y) : Infinity;
  }).toBeLessThan(1);
}
async function voice(file) {
  await page.waitForFunction(
    (file) =>
      window.dragonAudioProbe.voices.some(
        (v) => v.path?.endsWith("/" + file) && v.duration > 0.1 && v.peak > 0.003 && v.state === "running",
      ),
    file,
  );
}
function countPigment(canvas, hex) {
  return canvas.evaluate((el, hex) => {
    const pixels = el.getContext("2d").getImageData(0, 0, el.width, el.height).data;
    const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    let count = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (
        Math.abs(pixels[i] - rgb[0]) <= 2 &&
        Math.abs(pixels[i + 1] - rgb[1]) <= 2 &&
        Math.abs(pixels[i + 2] - rgb[2]) <= 2
      )
        count++;
    }
    return count;
  }, hex);
}
async function checkGallery(expectedCount) {
  await button("Mis dragones (" + expectedCount + ")").tap();
  await expect(dialog.locator("figure")).toHaveCount(expectedCount);
  await expect(dialog.getByText("Dragón del río", { exact: true })).toBeVisible();
  const preview = dialog.getByRole("img", { name: /Dragón del río con/ });
  await expect
    .poll(() => preview.evaluate((c) => c.getContext("2d").getImageData(10, 10, 1, 1).data[3]))
    .toBe(255);
  await button("Cerrar galería", dialog).tap();
}
async function play(level, first) {
  const stage = stages[level];
  assert(stage, "Nivel desconocido: " + level);
  const levelButton = button(new RegExp("^" + stage.label));
  await expect(levelButton).toContainText(stage.count + " colores");
  await levelButton.tap();
  await button(/Entrar en la aldea/).tap();
  await expect(page.locator(".dc-session strong")).toContainText("Dragón " + stage.name);
  await expect(street.locator('[lang="zh-CN"]')).toBeVisible();
  const canvas = dialog.locator(".dc-painting canvas");
  let wrong,
    wrongPixels = 0,
    lives = 3,
    repeatMove = false;
  const seen = new Set();
  for (let round = 0; round < 6; ) {
    const speech = comic(street, "master", repeatMove ? "annoyed" : "stern");
    await expect(speech).toBeVisible({ timeout: 15000 });
    await expect(speech).toHaveText(/[红绿白黑蓝]色的。$/);
    const request = (await speech.textContent()).trim();
    const word = Object.keys(colors).find((word) => request.includes(word));
    assert(word, "Sin encargo en " + request);
    const [id, hex] = colors[word];
    seen.add(id);
    if (!repeatMove) {
      await expect(comic(street, "master", "stern")).toHaveText("请去买" + word + "的。");
      await voice("order-" + id + ".mp3");
    }
    if (round === 0 && !repeatMove) {
      await capture(level + "-maestro");
      if (first) {
        await page.waitForFunction(() =>
          window.dragonAudioProbe.music.some((el) => !el.paused && el.currentTime > 0.1),
        );
        report.musicPlayed = true;
        await checkJoystick();
        const initialCount = await page.evaluate(() => window.dragonAudioProbe.voices.length);
        await button(/Volver a escuchar al maestro/, street).tap();
        await page.waitForFunction((count) => window.dragonAudioProbe.voices.length > count, initialCount);
      }
    }
    await button(/Caminar al mercado/).tap();
    await expect(comic(street, "vendor", "welcoming")).toHaveText("您好，您要什么？", { timeout: 15000 });
    await expect(comic(street, "vendor", "welcoming")).toBeVisible({ timeout: 15000 });
    await voice("fmv-chen-greeting-v2.mp3");
    if (first && round === 0 && !repeatMove) {
      // Allow the last steps and the follow camera to settle in the market.
      await page.waitForTimeout(850);
      await expect(comic(street, "vendor", "welcoming")).toBeInViewport({ ratio: 0.96 });
      await capture("calle-vendedora");
    }
    await button(/Elegir pigmento/).tap();
    await expect(dialog.locator("[data-pigment]")).toHaveCount(stage.count);
    if (first && round === 0 && !repeatMove) {
      await capture("puesto-vendedora");
      await button("Escuchar el encargo del maestro", dialog).tap();
      await expect(comic(dialog, "master", "stern")).toHaveText("请去买" + word + "的。");
      await button("Escuchar a la vendedora", dialog).tap();
      await expect(comic(dialog, "vendor", "welcoming")).toBeVisible();
    }
    const fail = first && round === 0 && !repeatMove;
    const bowl = dialog
      .locator(fail ? '[data-pigment]:not([data-pigment="' + id + '"])' : '[data-pigment="' + id + '"]')
      .first();
    if (fail) {
      const picked = await bowl.getAttribute("data-pigment");
      wrong = Object.values(colors).find(([name]) => name === picked);
      assert(wrong);
    }
    await bowl.tap();
    await expect(page.locator('.dc-life [data-lit="true"]')).toHaveCount(lives);
    await button(/Caminar al mural/).tap();
    await button(/Acercarse a pintar/).tap();
    if (repeatMove)
      assert.equal(
        await countPigment(canvas, wrong[1]),
        wrongPixels,
        "La pincelada equivocada debe seguir al regresar",
      );
    const before = await countPigment(canvas, fail ? wrong[1] : hex);
    await dialog.locator(".dc-stroke").tap();
    if (fail) {
      lives--;
      await expect(comic(dialog, "master", "annoyed")).toHaveText("不是这个。我要" + word + "的。");
      await voice("wrong-" + id + ".mp3");
      await expect(dialog.locator('[data-lit="true"]')).toHaveCount(lives);
      wrongPixels = await countPigment(canvas, wrong[1]);
      assert(wrongPixels > before + 50, "Falta el pigmento equivocado en el mural");
      await capture("pincelada-incorrecta");
      await button("Volver a la calle", dialog).tap();
      await expect(comic(street, "master", "annoyed")).toBeVisible();
      repeatMove = true;
      continue;
    }
    await expect(comic(dialog, "master", "pleased")).toHaveText("对，很好！");
    await voice("right.mp3");
    await expect(dialog.locator('[data-lit="true"]')).toHaveCount(lives);
    assert(
      (await countPigment(canvas, hex)) > before + 6,
      "El pigmento pedido no aparece en la zona " + round,
    );
    if (repeatMove) {
      assert(
        (await countPigment(canvas, wrong[1])) < wrongPixels - 50,
        "La pintura correcta debe cubrir el error",
      );
      await capture("pincelada-corregida");
      repeatMove = false;
    }
    round++;
    await button(round === 6 ? "Preparar la última pincelada" : "Siguiente encargo", dialog).tap();
  }
  assert.equal(seen.size, stage.count);
  await expect(comic(dialog, "master", "pleased")).toHaveText("好，请你再画一下。");
  await voice("eye.mp3");
  await capture(level + "-pupila");
  await button("Pintar pupila", dialog).tap();
  await expect(page.getByText("El dragón ha despertado", { exact: true })).toBeVisible();
  await voice("won.mp3");
  const departure = await page.screenshot();
  // At this point the head has left the paper and cleared the upper edge of the mural.
  await page.waitForTimeout(2300);
  await expect(dialog).toHaveCount(0);
  const airborne = await page.screenshot({ path: join(output, level + "-vuelo.png") });
  assert(!departure.equals(airborne), "El escenario no cambió durante el vuelo");
  report.screenshots.push(level + "-vuelo.png");
  await expect(dialog.getByRole("heading", { name: "El dragón ha despertado" })).toBeVisible({
    timeout: 10000,
  });
  await expect(comic(dialog, "master", "pleased")).toHaveText("太好了！");
  await button("Elegir nivel", dialog).tap();
  const stored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
  assert(stored.some((a) => a.stage === stage.stage && a.paints.length === 6));
  assert(stored.some((a) => JSON.stringify(a) === JSON.stringify(legacy)));
  report.levels.push({ level, stage: stage.stage, colors: [...seen], lives });
  console.log(stage.label + " completado: " + stage.count + " colores, 6 zonas, pupila, vuelo y galería");
}
try {
  await page.goto(url.href);
  await checkGallery(1);
  for (const [i, level] of levels.entries()) await play(level, i === 0);
  const clips = await page.evaluate(() =>
    window.dragonAudioProbe.voices.map((v) => v.path?.split("/").at(-1)),
  );
  report.audio = [...new Set(clips)];
  await page.reload();
  await checkGallery(1 + levels.length);
  await button("Mis dragones (" + (1 + levels.length) + ")").tap();
  for (const level of levels)
    await expect(
      dialog.locator("figcaption").filter({ hasText: "Dragón " + stages[level].name }),
    ).toHaveCount(1);
  await capture("galeria-guardada");
  assert.deepEqual(errors, []);
  await writeFile(join(output, "resultados.json"), JSON.stringify(report, null, 2));
  console.log("WebKit sin errores. Evidencia en", output);
} catch (error) {
  await capture("fallo").catch(() => {});
  console.error(
    "Estado visible:",
    (
      await page
        .locator("body")
        .innerText()
        .catch(() => "")
    ).slice(-1550),
    errors,
  );
  throw error;
} finally {
  await browser.close();
}
