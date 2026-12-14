// Usage: node scripts/check-dragon-iphone-motion.mjs [base URL]
import assert from "node:assert/strict";
import { devices, expect, webkit } from "@playwright/test";

const url = new URL("/study/l7/games/dragon-colors", process.argv[2] || "http://127.0.0.1:3188");
const browser = await webkit.launch();
try {
  for (const profile of ["iPhone SE", "iPhone 13"]) {
    const context = await browser.newContext({ ...devices[profile], reducedMotion: "reduce" });
    const page = await context.newPage();
    // Three's observation event supplies the same scene and camera that WebKit renders.
    await page.addInitScript(() => {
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
          window.pedestrianFrame = { x, inView: Boolean(inView) };
        };
      });
    });
    const setting = page.getByRole("combobox", { name: "Movimiento de los personajes" });
    const button = name => page.getByRole("button", { name, exact: true });
    async function enter() {
      await button("Entrar en la aldea").tap();
      await page.waitForFunction(() => window.pedestrianFrame);
    }
    async function inPause(choice) {
      await button("Menú de partida").tap();
      await setting.selectOption(choice);
      await button("Seguir jugando").tap();
    }
    async function checkWalk(walking) {
      const sample = await page.evaluate(async () => {
        const xs = [];
        let visible = 0;
        const start = performance.now();
        while (performance.now() - start < 1500) {
          await new Promise(resolve => requestAnimationFrame(resolve));
          const frame = window.pedestrianFrame;
          xs.push(frame.x);
          visible += Number(frame.inView);
        }
        return { travel: Math.max(...xs) - Math.min(...xs), visibility: visible / xs.length };
      });
      assert(walking ? sample.travel > 0.25 : sample.travel < 0.01, JSON.stringify(sample));
      if (walking) assert(sample.visibility > 0.5, "Caminante fuera de vista en " + profile);
    }
    await page.goto(url.href);
    await expect(setting).toHaveValue("system");
    await expect(setting).toBeInViewport({ ratio: 1 });
    await expect(button("Entrar en la aldea")).toBeInViewport({ ratio: 1 });
    await enter();
    await checkWalk(false);
    await inPause("animated");
    await checkWalk(true);
    await page.reload();
    await expect(setting).toHaveValue("animated");
    await enter();
    await checkWalk(true);
    await inPause("still");
    await checkWalk(false);
    await inPause("system");
    await checkWalk(false);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await checkWalk(true);
    await context.close();
    console.log(profile + ": caminante visible, preferencia conservada y ajuste del dispositivo verificado.");
  }
} finally {
  await browser.close();
}
