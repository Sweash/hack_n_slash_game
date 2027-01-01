Loops.push({
  id: "kette",
  name: "Abgeführt",
  line: "Deine Beute ist deine Waffe",
  hero: 2,
  core: "Du ziehst eine Kette aus Festgenommenen hinter dir her. Sie hält die Menge auf. Läufst du durch deine eigene Kette, schließt sich der Kreis, und alle darin sind verhaftet. Danach rollt sie sich neu aus.",
  choice: "Eine lange Kette umschließt mehr, ist aber leichter zu zerreißen. Am Kerkertor tauschst du sie gegen dauerhafte Stärke.",
  steps: [[12, "Kreis laufen"], [33, "Alle darin verhaften"], [35, "Kette wächst"], [124, "Am Kerker abliefern"]],
  fit: "Eigener Charakter",
  fitText: "Der Nachtwächter trägt schon Eisen. Als Charakter mit eigener Spielweise braucht das keine neue Map.",
  risk: "Lebt ganz von der Bewegung, deshalb gibt es kaum passives Spielen. Der Auto Modus müsste eigens Kreise laufen lernen.",
  help: "Nur laufen: Kreise um die Menge ziehen und die eigene Kette kreuzen. Grobiane zerreißen die Kette, schließ sie lieber ein.",

  setup(stage) {
    stage.room = { width: 1900, height: 1300, floor: "stone" };
    stage.hero.speed = 245;
    stage.hero.top = stage.hero.health = 160;
    stage.trail = [];
    stage.links = 44;
    stage.power = 1;
    stage.jailed = 0;
    stage.best = 0;
    stage.rest = 0;
    stage.gates = [[240, 250], [1660, 260], [960, 1130]].map(([left, top]) => ({ figure: 90, x: left, y: top, scale: 0.8 }));
    stage.props.push(...stage.gates);
    stage.gate = stage.gates[2];
    for (let number = 0; number < 100; number += 1) stage.trail.push({ x: 950 - number * 9, y: 650 });
  },
  link(stage, number) {
    return stage.trail[(number + 1) * 2];
  },
  step(stage, delta) {
    const minutes = stage.time / 60;
    const hero = stage.hero;
    hero.health = Math.min(hero.top, hero.health + delta * 2);
    stage.rest = Math.max(0, stage.rest - delta);
    stage.crowd(delta, 26 + minutes * 95 + minutes * minutes * 32, (0.8 + minutes * 0.7 + Math.pow(minutes, 3) * 0.1) * lateHealth(minutes), [["debtor", 10], ["runaway", 2], ["ghost", minutes * 2], ["brute", 0.25 + minutes * 0.25]], { power: (0.75 + minutes * 0.13) * latePower(minutes) });
    const last = stage.trail[0];
    const gap = distance(hero, last);
    for (let mark = 9; mark <= gap; mark += 9) stage.trail.unshift({ x: last.x + (hero.x - last.x) * mark / gap, y: last.y + (hero.y - last.y) * mark / gap });
    stage.trail.length = Math.min(stage.trail.length, stage.links * 2 + 8);
    this.scrape(stage, delta);
    if (stage.rest <= 0) this.close(stage);
    if (distance(hero, { x: stage.gate.x, y: stage.gate.y + 40 }) < 90 && stage.links >= 64) this.deliver(stage);
  },
  scrape(stage, delta) {
    const damage = 2.2 * stage.power * delta;
    for (let number = 1; number < stage.links; number += 1) {
      const spot = this.link(stage, number);
      if (!spot) break;
      let torn = false;
      stage.near(spot.x, spot.y, 8, foe => {
        if (foe.kind === "brute" && foe.health > foe.top * 0.25) torn = true;
        foe.pushX += (foe.x - spot.x) * 6;
        foe.pushY += (foe.y - spot.y) * 6;
        stage.strike(foe, damage * 3, { quiet: Math.random() < 0.96 });
      });
      if (!torn || stage.time < (stage.safe || 0) || number < 44) continue;
      const lost = stage.links - number;
      stage.links = Math.max(44, number);
      stage.safe = stage.time + 2.5;
      if (lost > 3) stage.tell(`Grobian hat ${lost} Glieder abgerissen`, "red");
      stage.puff(spot.x, spot.y, 12, "#ff7a5c");
      Sound.play("bad");
      break;
    }
  },
  close(stage) {
    const hero = stage.hero;
    for (let number = 12; number < stage.links; number += 1) {
      const spot = this.link(stage, number);
      if (!spot || distance(hero, spot) > 20) continue;
      const outline = Array.from({ length: number + 1 }, (unused, index) => this.link(stage, index));
      outline.push({ x: hero.x, y: hero.y });
      const caught = stage.foes.filter(foe => !foe.dead && this.inside(outline, foe));
      stage.rest = 0.25;
      if (!caught.length) return;
      for (const foe of caught) stage.strike(foe, (40 + caught.length * 6) * stage.power, { quiet: caught.length > 20 });
      // The closed part is used up. The chain unrolls again while walking.
      stage.trail = [{ x: hero.x, y: hero.y }];
      stage.middle = null;
      hero.shield = Math.max(hero.shield, 0.8);
      const taken = caught.filter(foe => foe.dead).length;
      stage.flash = { outline: outline.map(point => ({ ...point })), left: 0.5 };
      stage.links = Math.min(240, stage.links + Math.ceil(Math.pow(taken, 0.72)));
      stage.best = Math.max(stage.best, taken);
      stage.jailed += taken;
      hero.health = Math.min(hero.top, hero.health + taken * 0.8);
      stage.shake = Math.min(8, 2 + taken / 8);
      stage.label(hero.x, hero.y - 74, `${taken} verhaftet`, "#8fe3ff", clamp(16 + taken / 4, 16, 34));
      Sound.play("perfect", clamp(0.8 + taken / 60, 0.8, 1.8));
      return;
    }
  },
  inside(outline, spot) {
    let hit = false;
    for (let index = 0, before = outline.length - 1; index < outline.length; before = index, index += 1) {
      const first = outline[index];
      const second = outline[before];
      if (first.y > spot.y !== second.y > spot.y && spot.x < (second.x - first.x) * (spot.y - first.y) / (second.y - first.y) + first.x) hit = !hit;
    }
    return hit;
  },
  deliver(stage) {
    const count = stage.links - 44;
    stage.links = 44;
    stage.power *= 1 + count * 0.011;
    stage.heal(count * 0.5);
    stage.tell(`${count} Glieder abgeliefert: Kette ${Math.round(count * 1.1)} % stärker`);
    stage.blast(stage.hero.x, stage.hero.y, 300, 50 * stage.power, "#8fe3ff");
    stage.gate = pickOne(stage.gates.filter(gate => gate !== stage.gate));
  },
  killed() {},
  picked() {},
  died(stage) {
    stage.finish(`Größter Kreis: ${stage.best} auf einmal`, stage.jailed, "verhaftet");
  },
  steer(stage, delta) {
    const hero = stage.hero;
    const full = stage.links > 92;
    if (full) return stage.avoid({ x: stage.gate.x, y: stage.gate.y + 40 }, 0.5);
    const radius = clamp(stage.links * 2.35, 56, 170);
    const middle = stage.middle = stage.middle || this.cluster(stage);
    let count = 1;
    let sumX = middle.x;
    let sumY = middle.y;
    for (const foe of stage.foes) {
      if (distance(foe, middle) > 190) continue;
      count += 1;
      sumX += foe.x;
      sumY += foe.y;
    }
    const pull = Math.min(1, delta * 1.6);
    middle.x = clamp(middle.x + (sumX / count - middle.x) * pull, 200, stage.room.width - 200);
    middle.y = clamp(middle.y + (sumY / count - middle.y) * pull, 200, stage.room.height - 200);
    const gap = distance(hero, middle) || 1;
    const outX = (hero.x - middle.x) / gap;
    const outY = (hero.y - middle.y) / gap;
    const back = clamp((radius - gap) / 40, -1, 1);
    return { x: -outY + outX * back, y: outX + outY * back };
  },
  // The place near the hero with the most rivals around it.
  cluster(stage) {
    let best = { x: stage.room.width / 2, y: stage.room.height / 2 };
    let most = 0;
    for (let attempt = 0; attempt < 14 && stage.foes.length; attempt += 1) {
      const spot = pickOne(stage.foes);
      let count = 0;
      stage.near(spot.x, spot.y, 90, () => {
        count += 1;
      });
      const worth = count / (300 + distance(spot, stage.hero));
      if (worth <= most) continue;
      most = worth;
      best = { x: spot.x, y: spot.y };
    }
    return best;
  },
  floor(stage, paint) {
    const gate = stage.gate;
    stage.glowAt(paint, gate.x, gate.y + 40, 170, "rgba(110,200,255,.5)");
    stage.ring(paint, gate.x, gate.y + 40, 90, stage.links >= 64 ? "#8fe3ff" : "#6f6b80", 1, 4);
    if (stage.flash) {
      stage.flash.left -= 1 / 60;
      paint.globalAlpha = Math.max(0, stage.flash.left * 1.2);
      paint.fillStyle = "#8fe3ff";
      paint.beginPath();
      for (const point of stage.flash.outline) paint.lineTo(point.x, point.y);
      paint.fill();
      paint.globalAlpha = 1;
      if (stage.flash.left <= 0) stage.flash = null;
    }
  },
  above(stage, paint) {
    paint.lineCap = "round";
    for (const [color, width] of [["rgba(8,10,20,.8)", 11], ["#7d93ab", 6], ["#dff3ff", 2]]) {
      paint.strokeStyle = color;
      paint.lineWidth = width;
      paint.beginPath();
      paint.moveTo(stage.hero.x, stage.hero.y - 12);
      for (let number = 0; number < stage.links; number += 1) {
        const spot = this.link(stage, number);
        if (spot) paint.lineTo(spot.x, spot.y - 10);
      }
      paint.stroke();
    }
    for (let number = 5; number < stage.links; number += 5) {
      const spot = this.link(stage, number);
      if (spot) Art.figure(paint, number % 2 ? 10 : 14, spot.x, spot.y + 4, { direction: Math.floor(number / 5) % 8, frame: Math.floor(stage.time * 7 + number), scale: 0.66, sheet: Art.blue });
    }
    stage.text(paint, stage.gate.x, stage.gate.y - 96, stage.links >= 64 ? "Kerker: abliefern" : "Kerker: ab 64 Gliedern", "#bfe9ff");
    stage.pointer(paint, stage.gate, 124);
  },
  hud(stage) {
    return { title: `Kette mit ${stage.links} Gliedern`, share: stage.links / 64, tone: "blue", facts: [[33, `${amountText(stage.jailed)} verhaftet`], [0, `Stärke x ${stage.power.toFixed(1).replace(".", ",")}`]] };
  }
});
