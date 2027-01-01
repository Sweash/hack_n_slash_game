// Uses the page like a person does: start, walk, choose, buttons, touch. Writes pictures to the given folder.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const folder = process.argv[2] || "/tmp/check";
mkdirSync(folder, { recursive: true });
const address = process.env.PAGE || new URL("../index.html", import.meta.url).href;
const browser = await chromium.launch();
const failures = [];
const expect = (value, text) => value ? console.log(`ok   ${text}`) : failures.push(text) && console.log(`FAIL ${text}`);

async function open(options, hash = "") {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on("pageerror", error => failures.push(error.message) && console.log(error.stack));
  await page.goto(address + hash);
  await page.waitForFunction(() => self.Probe && Probe.stage);
  await page.waitForTimeout(500);
  return page;
}

async function desktop() {
  const page = await open({ viewport: { width: 1280, height: 860 } });
  await page.screenshot({ path: `${folder}/page.png`, fullPage: true });
  for (const id of await page.evaluate(() => Loops.map(loop => loop.id))) {
    await page.click(`#strip a[data-loop="${id}"]`);
    await page.click("#play");
    const before = await page.evaluate(() => ({ ...Probe.stage.hero }));
    await page.keyboard.down("KeyD");
    await page.waitForTimeout(500);
    await page.keyboard.up("KeyD");
    const walked = await page.evaluate(left => Probe.stage.hero.x - left, before.x);
    expect(walked > 40, `${id}: walks (${Math.round(walked)})`);
    await page.keyboard.press("Space");
    await page.keyboard.press("Digit1");
    await page.waitForTimeout(150);
    const labels = await page.locator("#actions button").count();
    const wanted = await page.evaluate(name => { const loop = Loops.find(entry => entry.id === name); return loop.buttons ? loop.buttons(Probe.stage).length : loop.action ? 1 : 0; }, id);
    expect(labels === wanted, `${id}: ${wanted} buttons`);
    await page.evaluate(() => {
      const { stage } = Probe;
      stage.auto = true;
      for (let count = 0; count < 3600 && !stage.pending && !stage.over; count += 1) stage.step(1 / 60);
      stage.auto = false;
    });
    await page.waitForTimeout(200);
    if (await page.evaluate(() => Boolean(Probe.stage.pending))) {
      await page.screenshot({ path: `${folder}/${id}-offer.png` });
      if (id === "aktenkoffer") {
        await page.locator("[data-bench]").first().click();
        expect(await page.locator(".field.fits").count() > 0, "aktenkoffer: fields light up");
        await page.locator(".field.fits").first().click({ force: true });
        expect(await page.locator("[data-bench]").count() === 2, "aktenkoffer: part is packed");
        await page.screenshot({ path: `${folder}/case.png` });
        await page.click("[data-close]");
      } else await page.keyboard.press("Digit2");
      await page.waitForTimeout(150);
      expect(await page.evaluate(() => !Probe.stage.pending), `${id}: choice accepted`);
    }
    await page.screenshot({ path: `${folder}/${id}.png` });
    await page.evaluate(() => Probe.stage.finish("Test", 12345, "Punkte"));
    await page.waitForTimeout(120);
    expect(await page.locator("[data-again]").count() === 1, `${id}: ending`);
    await page.click("[data-leave]");
  }
  // real actions per loop
  await page.click('#strip a[data-loop="warteschlange"]');
  await page.click("#play");
  await page.waitForTimeout(700);
  const box = await page.locator("#field").boundingBox();
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.3);
  expect(await page.evaluate(() => Probe.stage.walls.size) === 1, "warteschlange: click sets a barrier");
  await page.click("#leave");
  await page.click('#strip a[data-loop="koerper"]');
  await page.click("#play");
  await page.waitForFunction(() => Probe.stage.goal || Probe.stage.over);
  await page.keyboard.press("Space");
  expect(await page.evaluate(() => Probe.stage.jumps) === 1, "koerper: jumps");
  await page.keyboard.press("Escape");
  await page.click('#strip a[data-loop="auf-pump"]');
  await page.click("#play");
  await page.waitForTimeout(200);
  await page.click('[data-action="0"]');
  expect(await page.evaluate(() => Probe.stage.loans.length) === 1, "auf-pump: loan by click");
}

async function phone() {
  const page = await open({ ...devices["iPhone 13"] }, "#stempeltakt");
  await page.screenshot({ path: `${folder}/phone.png`, fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "phone: no sideways scroll");
  await page.tap("#play");
  await page.waitForTimeout(300);
  const box = await page.locator("#field").boundingBox();
  await page.touchscreen.tap(box.x + 100, box.y + 300);
  expect(await page.evaluate(() => Probe.stage.pressed || Probe.stage.hits > 0), "phone: tap stamps");
  await page.evaluate(() => Probe.stage.offer("Probe", Forms.draw(Probe.stage)));
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${folder}/phone-offer.png` });
  await page.tap("[data-option='0']");
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${folder}/phone-play.png` });
  expect(await page.evaluate(() => !Probe.stage.pending), "phone: choice by tap");
}

await Promise.all([desktop(), phone()]);
console.log(failures.length ? `${failures.length} failures\n${failures.join("\n")}` : "all fine");
await browser.close();
process.exitCode = failures.length ? 1 : 0;
