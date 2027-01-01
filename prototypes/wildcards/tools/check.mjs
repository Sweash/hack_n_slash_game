// Uses the page like a person: keyboard, mouse and touch. node tools/check.mjs FOLDER
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const folder = process.argv[2] || "/tmp/check-wild";
mkdirSync(folder, { recursive: true });
const browser = await chromium.launch();
const failures = [];
const expect = (value, text) => value ? console.log(`ok   ${text}`) : failures.push(text) && console.log(`FAIL ${text}`);
async function open(options, hash = "") {
  const page = await (await browser.newContext(options)).newPage();
  page.on("pageerror", error => failures.push(error.message) && console.log(error.stack));
  await page.goto(new URL("../index.html", import.meta.url).href + hash);
  await page.waitForFunction(() => self.Probe && Probe.play);
  return page;
}
// Spot in the logical view of the game to a click on the page.
const click = async (page, left, top) => {
  const box = await page.locator("#field").boundingBox();
  const width = await page.evaluate(() => Probe.play.size.width);
  await page.mouse.click(box.x + left / width * box.width, box.y + top / 600 * box.height);
};
const actions = {
  ecke: async page => {
    const before = await page.evaluate(() => Probe.play.windows.map(pane => [pane.x, pane.y])[0]);
    const box = await page.locator("#field").boundingBox();
    const scale = box.height / 600;
    await page.mouse.move(box.x + (before[0] + 40) * scale, box.y + (before[1] + 14) * scale);
    await page.mouse.down();
    await page.mouse.move(box.x + (before[0] + 110) * scale, box.y + (before[1] + 64) * scale, { steps: 4 });
    await page.waitForTimeout(80);
    await page.mouse.up();
    return page.evaluate(left => Probe.play.windows.some(pane => Math.abs(pane.x - left - 70) < 6), before[0]);
  },
  bombe: async page => {
    await page.evaluate(() => Object.assign(Probe.play.hero, { x: 4.5, y: 12 }));
    await page.waitForTimeout(60);
    await page.keyboard.press("KeyE");
    await page.waitForTimeout(60);
    const planted = await page.evaluate(() => Probe.play.beds.some(bed => bed.state === "wächst"));
    await page.evaluate(() => {
      const { play } = Probe;
      const shoot = play.shoot.bind(play);
      play.shoot = () => { play.fired = true; shoot(); };
    });
    await click(page, 400, 300);
    await page.waitForTimeout(60);
    const fired = await page.evaluate(() => Boolean(Probe.play.fired));
    if (!planted || !fired) console.log({ planted, fired });
    return planted && fired;
  },
  fahrspur: async page => {
    await page.waitForFunction(() => Probe.play.active);
    await page.keyboard.press("Digit1");
    await page.waitForTimeout(60);
    return page.evaluate(() => Probe.play.boss.health < Probe.play.boss.top);
  },
  schleuder: async page => {
    await page.keyboard.down("KeyD");
    await page.waitForTimeout(350);
    await page.keyboard.up("KeyD");
    return page.evaluate(() => Probe.play.spin > 1);
  },
  bass: async page => {
    await page.keyboard.down("Space");
    await page.waitForTimeout(900);
    await page.keyboard.up("Space");
    await page.waitForTimeout(60);
    return page.evaluate(() => Probe.play.drops === 1);
  },
  zahn: async page => {
    await page.waitForFunction(() => Probe.play.bandits.some(bandit => bandit.out > 0.95));
    await page.keyboard.press("Space");
    await page.waitForTimeout(80);
    const spot = await page.evaluate(() => Probe.play.place(Probe.play.bandits[0]));
    await click(page, spot.x, spot.y);
    await page.waitForTimeout(80);
    const marked = await page.evaluate(() => Probe.play.marks.length);
    await page.keyboard.press("Space");
    await page.waitForTimeout(250);
    return marked === 1 && page.evaluate(() => Probe.play.score === 1);
  },
  chat: async page => {
    await page.keyboard.down("KeyA");
    await page.keyboard.press("Space");
    await page.waitForTimeout(200);
    await page.keyboard.up("KeyA");
    return page.evaluate(() => Probe.play.hero.x < Probe.play.arena.x + Probe.play.arena.width / 2 - 20 && Probe.play.spin > 0);
  },
  torte: async page => {
    await page.keyboard.down("KeyW");
    await page.waitForTimeout(300);
    await page.keyboard.up("KeyW");
    return page.evaluate(() => Probe.play.rocket.fuel < 99);
  },
  bahn: async page => {
    const spot = await page.evaluate(() => Probe.play.switchSpot(1));
    const before = await page.evaluate(() => [...Probe.play.switches]);
    await click(page, spot.x, spot.y);
    await page.keyboard.press("Digit1");
    await page.waitForTimeout(60);
    return page.evaluate(old => Probe.play.switches[1] !== old[1] && Probe.play.switches[0] !== old[0], before);
  },
  loch: async page => {
    await page.keyboard.press("KeyD");
    await page.waitForTimeout(80);
    return page.evaluate(() => Probe.play.swiped === 1 && Probe.play.mass > 10.5);
  }
};
async function desktop(names, whole) {
  const page = await open({ viewport: { width: 1280, height: 860 } });
  await page.waitForTimeout(300);
  if (whole) await page.screenshot({ path: `${folder}/0-page.png`, fullPage: true });
  for (const name of names) {
    await page.click(`#strip a[data-game="${name}"]`);
    await page.waitForTimeout(500);
    await page.click("#play");
    await page.waitForTimeout(80);
    expect(await actions[name](page), `${name}: reacts to input`);
    await page.evaluate(() => Probe.play.end("Test", "Punkte"));
    await page.waitForTimeout(120);
    expect(await page.locator("[data-again]").isVisible(), `${name}: ending`);
    await page.click("[data-leave]");
  }
}
async function phone(names) {
  const page = await open({ ...devices["iPhone 13"] });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "phone: no sideways scroll");
  for (const name of names) {
    await page.evaluate(id => location.hash = id, name);
    await page.waitForTimeout(150);
    await page.tap("#play");
    await page.evaluate(() => {
      const { play } = Probe;
      play.auto = true;
      for (let count = 0; count < 900 && !play.over; count += 1) play.tick(1 / 60);
      play.auto = false;
    });
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${folder}/phone-${name}.png` });
    await page.tap("#leave");
  }
  await page.evaluate(() => location.hash = "loch");
  await page.waitForTimeout(150);
  await page.tap("#play");
  await page.waitForTimeout(80);
  await page.tap('#touch button[data-code="ArrowRight"]');
  await page.waitForTimeout(80);
  expect(await page.evaluate(() => Probe.play.swiped === 1), "phone: touch button");
}
const names = Object.keys(actions);
await Promise.all([desktop(names.slice(0, 5), true), desktop(names.slice(5)), phone(names)]);
console.log(failures.length ? `${failures.length} failures\n${failures.join("\n")}` : "all fine");
await browser.close();
process.exitCode = failures.length ? 1 : 0;
