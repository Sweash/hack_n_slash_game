// A retro desktop: windows are walls, the screen saver is the weapon.
Games.push({
  id: "ecke",
  name: "Triff endlich die Ecke",
  mix: ["Büro PC von 1998", "Breakout"],
  color: "#008080",
  ink: "#ffffff",
  core: "Viren krabbeln über den Desktop zu deiner Hausarbeit. Deine einzige Waffe ist das hüpfende Bildschirmschoner Logo. Du steuerst es nicht, aber du kannst Fenster verschieben, an denen es abprallt.",
  twist: "Trifft das Logo exakt eine Bildschirmecke, explodiert alles. Darauf hat die Menschheit 25 Jahre gewartet, und hier kannst du es bauen.",
  spark: "Das ganze Spiel lebt von einem Gefühl, das jeder kennt. Man schreit den Bildschirm an, und niemand muss erklären, warum.",
  help: "Fenster an der Titelleiste ziehen. Die Linie zeigt den Weg des Logos. Werbung wegklicken sprengt, was darunter liegt.",
  touch: [],

  Play: class extends Play {
    start() {
      const { width } = this.size;
      this.logo = { x: width * 0.3, y: 200, moveX: 200, moveY: 170, tone: "#ff4fd8", power: 1 };
      this.icon = { x: width / 2, y: 290, health: 100 };
      this.windows = [
        { x: width * 0.08, y: 330, width: Math.min(230, width * 0.38), height: 130, title: "Rechner", health: 100 },
        { x: width * 0.62, y: 120, width: Math.min(250, width * 0.34), height: 120, title: "Neuer Ordner (7)", health: 100 }
      ];
      this.bugs = [];
      this.corners = 0;
      this.wait = 1;
      this.adWait = 7;
      this.drag = null;
      this.glow = 0;
      this.trail = [];
      this.speed = 1;
    }

    get floor() {
      return this.size.height - 38;
    }

    step(delta) {
      this.glow = Math.max(0, this.glow - delta);
      this.speed = 1 + this.time / 190;
      this.mouse();
      const part = delta / 4;
      for (let round = 0; round < 4; round += 1) this.fly(this.logo, part * this.speed, true);
      this.trail.push([this.logo.x, this.logo.y]);
      this.trail = this.trail.slice(-16);
      this.ads(delta);
      this.crawl(delta);
      for (const bug of this.bugs) if (Math.abs(bug.x - this.logo.x) < 62 && Math.abs(bug.y - this.logo.y) < 40 && !(bug.safe > 0)) {
        bug.safe = 0.25;
        this.squash(bug, 2 * this.logo.power);
      }
      this.bugs = this.bugs.filter(bug => bug.health > 0);
      this.windows = this.windows.filter(entry => !entry.gone);
      if (this.icon.health <= 0) this.end("Hausarbeit_final_FINAL3.doc ist beschädigt", "Viren zerlegt");
    }

    fly(logo, delta, real) {
      const { width } = this.size;
      const halfWide = 52;
      const halfTall = 29;
      logo.x += logo.moveX * delta;
      let edgeX = false;
      let edgeY = false;
      if (logo.x < halfWide || logo.x > width - halfWide) {
        logo.moveX = Math.abs(logo.moveX) * (logo.x < halfWide ? 1 : -1);
        logo.x = clamp(logo.x, halfWide, width - halfWide);
        edgeX = true;
      }
      this.bounce(logo, "x", halfWide, halfTall, real);
      logo.y += logo.moveY * delta;
      if (logo.y < halfTall || logo.y > this.floor - halfTall) {
        logo.moveY = Math.abs(logo.moveY) * (logo.y < halfTall ? 1 : -1);
        logo.y = clamp(logo.y, halfTall, this.floor - halfTall);
        edgeY = true;
      }
      this.bounce(logo, "y", halfWide, halfTall, real);
      const nearX = Math.min(logo.x - halfWide, width - halfWide - logo.x) < 12;
      const nearY = Math.min(logo.y - halfTall, this.floor - halfTall - logo.y) < 12;
      const corner = (edgeX && nearY) || (edgeY && nearX);
      if (!real) return corner;
      if (edgeX || edgeY) this.recolor();
      if (corner && this.glow <= 0) this.jackpot();
      return corner;
    }

    bounce(logo, axis, halfWide, halfTall, real) {
      for (const pane of this.windows) {
        if (pane.ad) continue;
        const insideX = logo.x + halfWide > pane.x && logo.x - halfWide < pane.x + pane.width;
        const insideY = logo.y + halfTall > pane.y && logo.y - halfTall < pane.y + pane.height;
        if (!insideX || !insideY) continue;
        if (axis === "x") {
          const fromLeft = logo.x < pane.x + pane.width / 2;
          logo.moveX = Math.abs(logo.moveX) * (fromLeft ? -1 : 1);
          logo.x = fromLeft ? pane.x - halfWide : pane.x + pane.width + halfWide;
        } else {
          const fromTop = logo.y < pane.y + pane.height / 2;
          logo.moveY = Math.abs(logo.moveY) * (fromTop ? -1 : 1);
          logo.y = fromTop ? pane.y - halfTall : pane.y + pane.height + halfTall;
        }
        logo.x = clamp(logo.x, halfWide, this.size.width - halfWide);
        logo.y = clamp(logo.y, halfTall, this.floor - halfTall);
        if (real) this.recolor();
        return;
      }
    }

    recolor() {
      this.logo.tone = pickOne(["#ff4fd8", "#4ff0ff", "#fff04a", "#7dff5a", "#ff8a3d", "#b98aff"]);
      Sound.play(320, 420, 0.06, "square", 0.05);
    }

    jackpot() {
      this.corners += 1;
      this.glow = 1.3;
      this.shake = 22;
      this.logo.power += 1;
      this.icon.health = Math.min(100, this.icon.health + 25);
      const hits = this.bugs.length;
      for (const bug of this.bugs) this.squash(bug, 999);
      this.burst(this.logo.x, this.logo.y, 130, ["#ff4fd8", "#4ff0ff", "#fff04a", "#7dff5a"], 620);
      this.say(this.size.width / 2, 250, "DIE ECKE!!!", "#fff04a", 72);
      this.say(this.size.width / 2, 320, `${hits} Viren gelöscht, Logo jetzt Stufe ${this.logo.power}`, "#fff", 24);
      for (let note = 0; note < 4; note += 1) Sound.play(400 + note * 170, 800 + note * 200, 0.4, "square", 0.08);
    }

    squash(bug, amount) {
      if (bug.health <= 0) return;
      bug.health -= amount;
      if (bug.health > 0) return;
      this.score += 1;
      this.burst(bug.x, bug.y, 6, ["#7dff5a", "#0a3a0a", "#fff"]);
    }

    mouse() {
      const { point } = this.input;
      if (point.hit) for (let number = this.windows.length - 1; number >= 0; number -= 1) {
        const pane = this.windows[number];
        if (point.startX < pane.x || point.startX > pane.x + pane.width || point.startY < pane.y || point.startY > pane.y + pane.height) continue;
        if (pane.ad && point.x > pane.x + pane.width - 40 && point.y < pane.y + 36) {
          this.shut(pane);
          break;
        }
        this.drag = { pane, sideX: point.startX - pane.x, sideY: point.startY - pane.y };
        this.windows.splice(number, 1);
        this.windows.push(pane);
        break;
      }
      if (!point.down) this.drag = null;
      if (!this.drag) return;
      const { pane } = this.drag;
      const beforeX = pane.x;
      const beforeY = pane.y;
      pane.x = clamp(point.x - this.drag.sideX, -pane.width * 0.5, this.size.width - pane.width * 0.5);
      pane.y = clamp(point.y - this.drag.sideY, 0, this.floor - 32);
      if (this.covers(pane)) Object.assign(pane, { x: beforeX, y: beforeY });
      const pace = Math.hypot(pane.x - beforeX, pane.y - beforeY);
      if (pace > 5) for (const bug of this.bugs) if (bug.x > pane.x && bug.x < pane.x + pane.width && bug.y > pane.y && bug.y < pane.y + pane.height) {
        bug.x += (pane.x - beforeX) * 1.2;
        bug.y += (pane.y - beforeY) * 1.2;
      }
    }

    // The homework must stay visible, otherwise a window would protect it completely.
    covers(pane) {
      return !pane.ad && this.icon.x + 52 > pane.x && this.icon.x - 52 < pane.x + pane.width && this.icon.y + 62 > pane.y && this.icon.y - 34 < pane.y + pane.height;
    }

    shut(pane) {
      pane.gone = true;
      this.shake = Math.max(this.shake, 5);
      this.burst(pane.x + pane.width / 2, pane.y + pane.height / 2, 24, ["#fff", "#c0c0c0", "#ff4f4f"]);
      for (const bug of this.bugs) if (bug.x > pane.x - 26 && bug.x < pane.x + pane.width + 26 && bug.y > pane.y - 26 && bug.y < pane.y + pane.height + 26) this.squash(bug, 4 * this.logo.power);
      Sound.play(700, 200, 0.13, "square", 0.09);
    }

    ads(delta) {
      this.adWait -= delta;
      if (this.adWait > 0 || this.windows.length > 9) return;
      this.adWait = Math.max(2.3, 6.5 - this.time * 0.025);
      const [title, text] = pickOne([["GLÜCKWUNSCH", "Sie sind der 1.000.000. Besucher!"], ["Warnung", "Ihr PC ist zu langsam. Jetzt pusten!"], ["Heiße Toaster", "47 Toaster in deiner Nähe"], ["Gratis Klingelton", "Verrückter Lurch, nur 4,99 im Takt"], ["Update", "Neustart in 3 Jahren"]]);
      const wide = Math.min(225, this.size.width * 0.5);
      this.windows.push({ x: between(8, this.size.width - wide - 8), y: between(40, 400), width: wide, height: 104, title, text, ad: true });
    }

    crawl(delta) {
      this.wait -= delta;
      if (this.wait <= 0 && this.bugs.length < 300) {
        this.wait = Math.max(0.045, 0.5 * Math.pow(0.985, this.time));
        const side = Math.random();
        const spot = side < 0.35 ? { x: -12, y: between(0, this.floor) } : side < 0.7 ? { x: this.size.width + 12, y: between(0, this.floor) } : { x: between(0, this.size.width), y: side < 0.85 ? -12 : this.floor };
        this.bugs.push({ ...spot, health: 1 + this.time / 26, speed: between(19, 40) + this.time * 0.05, seed: Math.random() * 9, safe: 0 });
      }
      for (const bug of this.bugs) {
        bug.safe -= delta;
        const gapX = this.icon.x - bug.x;
        const gapY = this.icon.y - bug.y;
        const gap = Math.hypot(gapX, gapY) || 1;
        bug.angle = Math.atan2(gapY, gapX);
        if (gap < 30) {
          this.icon.health -= delta * 1.5;
          continue;
        }
        const wiggle = Math.sin(this.time * 3 + bug.seed) * 17;
        const nextX = bug.x + (gapX / gap * bug.speed - gapY / gap * wiggle) * delta;
        const nextY = bug.y + (gapY / gap * bug.speed + gapX / gap * wiggle) * delta;
        const pane = this.windows.find(entry => !entry.ad && nextX > entry.x && nextX < entry.x + entry.width && nextY > entry.y && nextY < entry.y + entry.height);
        if (pane && !(bug.x > pane.x && bug.x < pane.x + pane.width && bug.y > pane.y && bug.y < pane.y + pane.height)) {
          bug.y += Math.sign(bug.y - pane.y - pane.height / 2) * bug.speed * delta;
          continue;
        }
        bug.x = nextX;
        bug.y = nextY;
      }
    }

    path() {
      const probe = { ...this.logo };
      const points = [[probe.x, probe.y]];
      let corner = false;
      for (let number = 0; number < 150; number += 1) {
        corner = this.fly(probe, 0.02, false);
        points.push([probe.x, probe.y]);
        if (corner) break;
      }
      return { points, corner };
    }

    draw(paint) {
      const { width, height } = this.size;
      paint.save();
      const jolt = this.shake * 0.5;
      paint.translate(between(-jolt, jolt), between(-jolt, jolt));
      paint.fillStyle = this.glow > 0 ? `hsl(${this.glow * 900} 75% 42%)` : "#008080";
      paint.fillRect(-20, -20, width + 40, height + 40);
      ["Arbeitsplatz", "Papierkorb", "Netzwerk"].forEach((name, number) => {
        box(paint, 34, 24 + number * 84, 42, 33, "#c0c0c0", 3);
        box(paint, 38, 28 + number * 84, 34, 22, ["#1c3fd1", "#e9e9e9", "#35c9c9"][number]);
        words(paint, name, 55, 76 + number * 84, 13, "#fff", { face: "Tahoma, sans-serif" });
      });
      const way = this.path();
      paint.strokeStyle = way.corner ? "#fff04a" : "rgba(255,255,255,.34)";
      paint.lineWidth = way.corner ? 5 : 2.5;
      paint.setLineDash([9, 9]);
      paint.beginPath();
      for (const [left, top] of way.points) paint.lineTo(left, top);
      paint.stroke();
      paint.setLineDash([]);
      this.drawIcon(paint);
      for (const bug of this.bugs) this.drawBug(paint, bug);
      for (const pane of this.windows) if (!pane.ad) this.drawWindow(paint, pane);
      this.trail.forEach(([left, top], number) => {
        paint.globalAlpha = number / 62;
        this.drawLogo(paint, left, top, this.logo.tone);
      });
      paint.globalAlpha = 1;
      this.drawLogo(paint, this.logo.x, this.logo.y, this.logo.tone);
      for (const pane of this.windows) if (pane.ad) this.drawWindow(paint, pane);
      box(paint, 0, this.floor, width, 38, "#c0c0c0");
      box(paint, 0, this.floor, width, 2, "#fff");
      this.bevel(paint, 5, this.floor + 5, 82, 28);
      words(paint, "Start", 47, this.floor + 25, 16, "#000", { face: "Tahoma, sans-serif", weight: 700 });
      words(paint, `${this.score} Viren gelöscht   Ecken: ${this.corners}`, 104, this.floor + 25, 16, "#000", { align: "left", face: "Tahoma, sans-serif", weight: 700, wide: width - 190 });
      words(paint, `22:${String(Math.floor(this.time) % 60).padStart(2, "0")}`, width - 14, this.floor + 25, 15, "#000", { align: "right", face: "Tahoma, sans-serif" });
      paint.restore();
      this.drawBits(paint);
      if (way.corner) words(paint, "Ecke in Sicht, nichts mehr anfassen!", width / 2, 42, 25, "#fff04a", { edge: "#003a3a", wide: width - 30 });
    }

    bevel(paint, left, top, width, height) {
      box(paint, left, top, width, height, "#404040");
      box(paint, left, top, width - 2, height - 2, "#fff");
      box(paint, left + 2, top + 2, width - 4, height - 4, "#c0c0c0");
    }

    drawWindow(paint, pane) {
      box(paint, pane.x + 5, pane.y + 5, pane.width, pane.height, "rgba(0,0,0,.28)");
      this.bevel(paint, pane.x, pane.y, pane.width, pane.height);
      box(paint, pane.x + 4, pane.y + 4, pane.width - 8, 25, pane.ad ? "#b0122a" : "#000c8c");
      words(paint, pane.title, pane.x + 11, pane.y + 22, 15, "#fff", { align: "left", face: "Tahoma, sans-serif", weight: 700, wide: pane.width - 60 });
      this.bevel(paint, pane.x + pane.width - 29, pane.y + 7, 21, 19);
      words(paint, "×", pane.x + pane.width - 18.5, pane.y + 23, 20, "#000", { face: "Tahoma, sans-serif", weight: 700 });
      if (pane.ad) {
        box(paint, pane.x + 8, pane.y + 34, pane.width - 16, pane.height - 42, "#fff38a");
        words(paint, pane.text, pane.x + pane.width / 2, pane.y + 62, 15, "#b0122a", { face: "Tahoma, sans-serif", weight: 700, wide: pane.width - 28 });
        words(paint, "Hier klicken!", pane.x + pane.width / 2, pane.y + 86, 14, "#1122cc", { face: "Tahoma, sans-serif" });
        return;
      }
      if (pane.title === "Rechner") {
        box(paint, pane.x + 10, pane.y + 35, pane.width - 20, 23, "#fff");
        words(paint, "80085", pane.x + pane.width - 17, pane.y + 53, 17, "#000", { align: "right", face: "Consolas, monospace" });
        for (let key = 0; key < 12; key += 1) this.bevel(paint, pane.x + 10 + key % 6 * (pane.width - 20) / 6, pane.y + 65 + Math.floor(key / 6) * 29, (pane.width - 20) / 6 - 4, 25);
        return;
      }
      box(paint, pane.x + 6, pane.y + 33, pane.width - 12, pane.height - 39, "#fff");
      for (let folder = 0; folder < 4; folder += 1) {
        const left = pane.x + 17 + folder * (pane.width - 24) / 4;
        box(paint, left, pane.y + 48, 17, 9, "#d9a520", 2);
        box(paint, left, pane.y + 53, Math.min(36, pane.width / 4 - 12), 25, "#ffd34a", 2);
        words(paint, ["Musik", "Cheats", "asdf", "Uni"][folder], left + 18, pane.y + 94, pane.width < 220 ? 10 : 13, "#000", { face: "Tahoma, sans-serif" });
      }
    }

    drawIcon(paint) {
      const { icon } = this;
      box(paint, icon.x - 21, icon.y - 30, 42, 52, "#fff", 2);
      shape(paint, [[icon.x + 9, icon.y - 30], [icon.x + 21, icon.y - 18], [icon.x + 9, icon.y - 18]], "#a8b4c8");
      words(paint, "W", icon.x, icon.y + 10, 29, "#1c49c9");
      words(paint, "Hausarbeit_final_FINAL3.doc", icon.x, icon.y + 42, 14, "#fff", { face: "Tahoma, sans-serif", edge: "#004a4a" });
      gauge(paint, icon.x - 45, icon.y + 51, 90, 8, icon.health / 100, icon.health < 35 ? "#ff4f4f" : "#7dff5a");
    }

    drawLogo(paint, left, top, tone) {
      disc(paint, left, top + 14, 52, tone, 14);
      disc(paint, left, top + 14, 17, "#111", 4);
      paint.save();
      paint.translate(left, top + 3);
      paint.transform(1, 0, -0.22, 1, 0, 0);
      words(paint, "ECK", 0, -2, 37, tone, { edge: "#111", thick: 6 });
      paint.restore();
      words(paint, `Stufe ${this.logo.power}`, left, top + 44, 13, "#fff", { edge: "#003a3a" });
    }

    drawBug(paint, bug) {
      paint.save();
      paint.translate(bug.x, bug.y);
      paint.rotate(bug.angle || 0);
      paint.strokeStyle = "#111";
      paint.lineWidth = 2;
      paint.beginPath();
      for (const leg of [-6, 0, 6]) {
        const kick = Math.sin(this.time * 14 + bug.seed + leg) * 3;
        paint.moveTo(leg + kick, -13);
        paint.lineTo(leg, 0);
        paint.lineTo(leg - kick, 13);
      }
      paint.stroke();
      disc(paint, 0, 0, 11, "#0f2b0f", 8);
      disc(paint, -1, -1, 9, bug.health > 3 ? "#ff5a4f" : "#6bff4f", 6);
      disc(paint, 10, 0, 5, "#0f2b0f");
      disc(paint, 12, -2, 1.7, "#fff");
      disc(paint, 12, 2, 1.7, "#fff");
      paint.restore();
    }

    bot(delta) {
      const { input } = this;
      const { point } = input;
      this.think = (this.think || 0) - delta;
      const ad = this.windows.find(pane => pane.ad);
      if (this.job && this.job.left > 0) {
        this.job.left -= delta;
        input.aim(mix(point.x, this.job.x, Math.min(1, delta * 7)), mix(point.y, this.job.y, Math.min(1, delta * 7)), true);
        return;
      }
      this.job = null;
      if (ad && this.think < 0) {
        const goalX = ad.x + ad.width - 18;
        const goalY = ad.y + 16;
        const close = Math.hypot(goalX - point.x, goalY - point.y) < 7;
        input.aim(mix(point.x, goalX, Math.min(1, delta * 7)), mix(point.y, goalY, Math.min(1, delta * 7)), close);
        if (close) this.think = 1;
        return;
      }
      input.aim(point.x, point.y, false);
      if (this.think > 0 || Math.random() > delta * 0.9 || this.path().corner) return;
      const pane = this.windows.find(entry => !entry.ad);
      const before = { x: pane.x, y: pane.y };
      for (let attempt = 0; attempt < 14; attempt += 1) {
        pane.x = between(10, this.size.width - pane.width - 10);
        pane.y = between(20, this.floor - pane.height - 10);
        const overlap = Math.abs(pane.x + pane.width / 2 - this.logo.x) < pane.width / 2 + 70 && Math.abs(pane.y + pane.height / 2 - this.logo.y) < pane.height / 2 + 50;
        if (overlap || this.covers(pane) || !this.path().corner) continue;
        this.job = { x: pane.x + 30, y: pane.y + 14, left: 0.9 };
        break;
      }
      Object.assign(pane, before);
      if (!this.job) return;
      input.aim(pane.x + 30, pane.y + 14, false);
      input.aim(pane.x + 30, pane.y + 14, true);
      this.think = 2;
    }
  }
});
