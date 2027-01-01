// Plays every prototype with its own auto mode and prints how the runs develop.
// node tools/probe.mjs [loop ...]   SHOTS=1 also renews the preview pictures (needs cwebp or Pillow afterwards)
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = new URL("..", import.meta.url);
const browser = await chromium.launch();
const problems = [];
async function open() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  page.on("pageerror", error => problems.push(error.stack));
  page.on("console", message => message.type() === "error" && problems.push(message.text()));
  await page.goto(new URL("index.html", root).href);
  await page.waitForFunction(() => self.Probe && Probe.stage);
  return page;
}
const page = await open();
const names = process.argv.slice(2).length ? process.argv.slice(2) : await page.evaluate(() => Loops.map(loop => loop.id));
const waiting = [...names];
async function measure() {
  const own = await open();
  while (waiting.length) await play(own, waiting.shift());
  await own.close();
}
async function play(own, name) {
  const rows = await own.evaluate(({ name, runs }) => {
    const loop = Loops.find(entry => entry.id === name);
    return Array.from({ length: runs }, () => {
      const stage = new Stage(loop, { auto: true });
      const marks = [];
      const begin = performance.now();
      let steps = 0;
      while (!stage.over && stage.time < 360 && steps < 60 * 500) {
        stage.step(1 / 60);
        steps += 1;
        if (steps % 3600 === 0) marks.push(stage.foes.length);
      }
      const broken = ![stage.hero.health, stage.hero.x, stage.stats.damage].every(Number.isFinite);
      const covered = Object.getOwnPropertyNames(Stage.prototype).filter(key => Object.hasOwn(stage, key));
      return `${Math.round(stage.time)}s kills ${stage.kills} crowd ${marks.join("/")} score ${stage.over ? Math.round(stage.over.score) + " " + stage.over.title : "alive"} ${((performance.now() - begin) / steps).toFixed(2)}ms${broken ? " BROKEN NUMBERS" : ""}${covered.length ? ` COVERED METHODS ${covered}` : ""}`;
    });
  }, { name, runs: Number(process.env.RUNS || 4) });
  console.log(`\n${name}\n  ${rows.join("\n  ")}`);
}
if (!process.env.ONLY_SHOTS) await Promise.all(Array.from({ length: 4 }, measure));
if (process.env.SHOTS) {
  const folder = process.env.SHOTS;
  mkdirSync(folder, { recursive: true });
  for (const name of names) {
    const page = await open();
    await page.evaluate(({ name, until }) => {
      const loop = Loops.find(entry => entry.id === name);
      let stage = null;
      for (let attempt = 0; attempt < 12; attempt += 1) {
        stage = new Stage(loop, { auto: true });
        while (!stage.over && stage.time < until) stage.step(1 / 60);
        for (let count = 0; stage.pending && count < 600; count += 1) stage.step(1 / 60);
        for (let count = 0; count < 260 && !stage.over && !stage.pending; count += 1) stage.step(1 / 60);
        if (!stage.over) break;
      }
      const canvas = document.createElement("canvas");
      canvas.width = 1280;
      canvas.height = 800;
      canvas.id = "shot";
      canvas.style.cssText = "position:fixed;inset:0;z-index:99;width:1280px;height:800px";
      document.getElementById("shot")?.remove();
      document.body.append(canvas);
      stage.follow(1);
      const paint = canvas.getContext("2d");
      stage.draw(paint, 1280, 800);
      stage.follow(1);
      stage.draw(paint, 1280, 800);
    }, { name, until: Number(process.env.UNTIL || 75) });
    await page.locator("#shot").screenshot({ path: `${folder}/${name}.png` });
    await page.close();
  }
}
console.log(problems.length ? `\nProblems:\n${[...new Set(problems)].join("\n")}` : "\nNo script errors");
await browser.close();
