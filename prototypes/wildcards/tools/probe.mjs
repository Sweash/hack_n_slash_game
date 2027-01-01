// The auto mode plays every game. Prints how the runs end and how long a step and a picture take.
// node tools/probe.mjs [game ...]   SHOTS=folder saves pictures at UNTIL seconds   PHONE=1 uses a narrow view
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch();
const problems = new Set();
async function open() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  page.on("pageerror", error => problems.add(error.stack));
  await page.goto(new URL("../index.html", import.meta.url).href);
  await page.waitForFunction(() => self.Probe && Probe.play);
  return page;
}
const first = await open();
const names = process.argv.slice(2).length ? process.argv.slice(2) : await first.evaluate(() => Games.map(game => game.id));
const waiting = [...names];
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
async function work(page) {
  while (waiting.length) {
    const name = waiting.shift();
    const rows = await page.evaluate(({ name, runs, until, width }) => {
      const game = Games.find(entry => entry.id === name);
      const size = { width, height: 600 };
      const canvas = document.createElement("canvas");
      canvas.id = "shot";
      canvas.width = width;
      canvas.height = 600;
      canvas.style.cssText = `position:fixed;inset:0;z-index:99;width:${width}px;height:600px`;
      document.getElementById("shot")?.remove();
      document.body.append(canvas);
      const paint = canvas.getContext("2d");
      const rows = [];
      for (let run = 0; run < runs; run += 1) {
        const play = new game.Play(size, { auto: true });
        const marks = [];
        let steps = 0;
        let taken = 0;
        const end = run === runs - 1 && until ? until : 240;
        while (!play.over && play.time < end) {
          const begin = performance.now();
          play.tick(1 / 60);
          taken += performance.now() - begin;
          steps += 1;
          if (steps % 900 === 0) marks.push(play.score);
          if (steps % 120 === 0) {
            paint.setTransform(1, 0, 0, 1, 0, 0);
            play.draw(paint);
          }
        }
        const begin = performance.now();
        for (let round = 0; round < 5; round += 1) play.draw(paint);
        const broken = Object.entries(play).filter(([, value]) => typeof value === "number" && !Number.isFinite(value)).map(([key]) => key);
        const covered = [...Object.getOwnPropertyNames(game.Play.prototype), ...Object.getOwnPropertyNames(Play.prototype)].filter(key => Object.hasOwn(play, key));
        rows.push(`${Math.round(play.time)}s ${marks.join("/")} ${play.over ? `${play.over.score} ${play.over.title}` : "alive " + play.score} step ${(taken / steps).toFixed(2)}ms draw ${((performance.now() - begin) / 5).toFixed(1)}ms ${broken.length ? "BROKEN " + broken : ""}${covered.length ? " COVERED " + covered : ""}`);
      }
      return rows;
    }, { name, runs: Number(process.env.RUNS || 3), until: shots ? Number(process.env.UNTIL || 30) : 0, width: process.env.PHONE ? 450 : 960 });
    console.log(`${name}\n  ${rows.join("\n  ")}`);
    if (shots) await page.locator("#shot").screenshot({ path: `${shots}/${name}.png` });
  }
}
await Promise.all([work(first), ...[1, 2, 3].map(async () => work(await open()))]);
console.log(problems.size ? `Problems:\n${[...problems].join("\n")}` : "No script errors");
await browser.close();
