// Usage: node scripts/check-dragon-iphone-motion.mjs [base URL]
import assert from "node:assert/strict";
import { devices, expect, webkit } from "@playwright/test";

const url = new URL("/study/l7/games/dragon-colors", process.argv[2] || "http://127.0.0.1:3188");
const browser = await webkit.launch();
try {
  for (const profile of ["iPhone SE", "iPhone 13"]) {
    const context = await browser.newContext({
      ...devices[profile],
      reducedMotion: "reduce",
      // An installation that used the former resting-characters option.
      storageState: { cookies: [], origins: [{ origin: url.origin, localStorage: [
        { name: "ming.dragon-colors.character-motion.v1", value: "still" },
      ] }] },
    });
    const page = await context.newPage();
    // Three's observation event supplies the same scene and camera that WebKit renders.
    await page.addInitScript(() => {
      const bytePaths = new WeakMap(), audioPaths = new WeakMap();
      window.petSounds = [];
      const read = Response.prototype.arrayBuffer, decode = AudioContext.prototype.decodeAudioData;
      Response.prototype.arrayBuffer = async function (...args) {
        const data = await read.apply(this, args);
        bytePaths.set(data, new URL(this.url).pathname);
        return data;
      };
      AudioContext.prototype.decodeAudioData = function (bytes, ...args) {
        return decode.call(this, bytes, ...args).then(buffer => {
          audioPaths.set(buffer, bytePaths.get(bytes));
          return buffer;
        });
      };
      const play = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        const result = play.apply(this, args);
        const file = audioPaths.get(this.buffer);
        if (/\/(cat|dog)\.mp3$/.test(file)) window.petSounds.push(file.split("/").at(-1));
        return result;
      };
      window.__THREE_DEVTOOLS__ = new EventTarget();
      window.__THREE_DEVTOOLS__.addEventListener("observe", ({ detail: scene }) => {
        if (!scene.isScene) return;
        const rendered = scene.onAfterRender;
        scene.onAfterRender = function (renderer, scene, camera) {
          rendered.call(this, renderer, scene, camera);
          const pedestrian = scene.getObjectByName("pedestrian");
          if (!pedestrian) return;
          const position = pedestrian.getWorldPosition(pedestrian.position.clone());
          const x = position.x;
          position.y += 1.1;
          position.project(camera);
          const bounds = renderer.domElement.getBoundingClientRect();
          const sx = bounds.left + (1 + position.x) * bounds.width / 2;
          const sy = bounds.top + (1 - position.y) * bounds.height / 2;
          const hit = document.elementFromPoint(sx, sy);
          const inView = hit && !hit.closest(".dc-comic,.dc-session,.dc-action,.dc-joystick,.dc-life,dialog");
          const apprentice = scene.getObjectByName("apprentice");
          window.walkFrame = { x, inView: Boolean(inView), player: apprentice?.position.toArray() };
        };
      });
    });
    const setting = page.getByRole("combobox", { name: "Movimiento de los personajes" });
    const button = name => page.getByRole("button", { name, exact: true });
    async function checkWalk() {
      const sample = await page.evaluate(async () => {
        const xs = [];
        let visible = 0;
        const start = performance.now();
        while (performance.now() - start < 1500) {
          await new Promise(resolve => requestAnimationFrame(resolve));
          xs.push(window.walkFrame.x);
          visible += Number(window.walkFrame.inView);
        }
        return { travel: Math.max(...xs) - Math.min(...xs), visibility: visible / xs.length };
      });
      assert(sample.travel > 0.25 && sample.visibility > 0.5,
        "La repartidora debe caminar frente al mural: " + JSON.stringify(sample));
    }
    async function walkTo(axis, target) {
      const index = axis === "x" ? 0 : 2;
      const from = await page.evaluate(i => window.walkFrame.player[i], index);
      if (Math.abs(target - from) < 0.05) return;
      const direction = Math.sign(target - from);
      const key = axis === "x" ? (direction > 0 ? "ArrowRight" : "ArrowLeft")
        : (direction > 0 ? "ArrowDown" : "ArrowUp");
      await page.keyboard.down(key);
      try {
        await page.waitForFunction(({ index, target, direction }) =>
          (window.walkFrame.player[index] - target) * direction >= -0.04, { index, target, direction });
      } finally { await page.keyboard.up(key); }
    }
    await page.goto(url.href);
    await expect(setting).toHaveCount(0);
    await expect(button("Entrar en la aldea")).toBeInViewport({ ratio: 1 });
    await button("Entrar en la aldea").tap();
    await page.waitForFunction(() => window.walkFrame?.player);
    await checkWalk();
    assert.deepEqual(await page.evaluate(() => window.petSounds), [], "Sonó una mascota lejos del aprendiz");
    await button("Menú de partida").tap();
    await expect(setting).toHaveCount(0);
    const frozen = await page.evaluate(() => window.walkFrame.x);
    await page.waitForTimeout(360);
    assert.equal(await page.evaluate(() => window.walkFrame.x), frozen, "La pausa dejó avanzar al peatón");
    await button("Seguir jugando").tap();
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await checkWalk();
    await walkTo("x", -1.65);
    await walkTo("z", 1.37);
    await page.waitForFunction(() => window.petSounds.includes("cat.mp3"));
    await page.waitForTimeout(650);
    assert.deepEqual(await page.evaluate(() => window.petSounds), ["cat.mp3"]);
    await walkTo("z", 1.8);
    await walkTo("x", 4.15);
    await walkTo("z", 2.62);
    await page.waitForFunction(() => window.petSounds.includes("dog.mp3"));
    await page.waitForTimeout(650);
    assert.deepEqual(await page.evaluate(() => window.petSounds), ["cat.mp3", "dog.mp3"]);
    await button("Menú de partida").tap();
    await button("Salir de la partida").tap();
    await expect(button("Entrar en la aldea")).toBeVisible();
    await context.close();
    console.log(profile + ": peatón visible con movimiento reducido, pausa y saludos cercanos de las dos mascotas verificados.");
  }
} finally {
  await browser.close();
}
