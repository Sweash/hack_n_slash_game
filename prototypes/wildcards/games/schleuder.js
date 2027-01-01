// The player never controls the knight, only the drum he is in.
Games.push({
  id: "schleuder",
  name: "Dark Socks",
  mix: ["Dark Souls", "Waschmaschine"],
  color: "#1d8fc4",
  ink: "#eefaff",
  core: "Ein winziger Ritter kämpft in deiner Waschmaschine gegen verfluchte Socken. Du steuerst nicht ihn, sondern die Trommel. Alles darin fliegt, rutscht und kracht nach echter Physik.",
  twist: "Harte Aufpralle zerreißen Socken, aber auch den Ritter. Du musst schleudern, ohne dass er selbst hart landet, am besten weich gepolstert von seinen Feinden.",
  spark: "Ein Actionspiel, in dem du die Welt bewegst und nicht die Figur. Mehr Gegner sind gleichzeitig mehr Polster.",
  help: "A und D drehen die Trommel. Schnell wechseln schleudert alles durcheinander. Schaumblasen heilen den Ritter.",
  touch: [["ArrowLeft", "↺"], ["ArrowRight", "↻"]],

  Play: class extends Play {
    start() {
      this.radius = 268;
      this.turn = 0;
      this.spin = 0;
      this.knight = { x: 0, y: 120, oldX: 0, oldY: 120, size: 17, knight: true, health: 100, angle: 0, wait: 0, hurt: 0 };
      this.things = [this.knight];
      this.wait = 0;
      this.mode = { name: "Vorwäsche", pull: 620, left: 18 };
      this.round = 0;
      this.need = 30;
      this.level = 1;
      this.suds = Array.from({ length: 26 }, () => ({ angle: Math.random() * TAU, reach: Math.random(), size: between(4, 15) }));
      for (let number = 0; number < 46; number += 1) this.add();
    }

    add() {
      const size = Math.random() < 0.08 ? between(22, 27) : between(11, 15);
      const left = between(-110, 110);
      const top = between(-210, -60);
      const health = (size > 20 ? 5 : 1.6) * (1 + this.round * 0.22);
      this.things.push({ x: left, y: top, oldX: left, oldY: top, size, health, angle: Math.random() * TAU, tone: pickOne(["#ff5d7d", "#ffd24a", "#7be06f", "#b57bff", "#ff9a4a", "#f4f4f4"]), hurt: 0, seed: Math.random() * 9 });
    }

    step(delta) {
      const steer = this.input.side;
      this.spin += steer * 7.5 * delta;
      this.spin *= 1 - delta * (steer ? 0.55 : 1.5);
      this.spin = clamp(this.spin, -6.5, 6.5);
      this.turn += this.spin * delta;
      this.mode.left -= delta;
      if (this.mode.left <= 0) this.program();
      const goal = Math.min(185, 50 + this.time * 1.1);
      this.wait -= delta;
      if (this.things.length < goal && this.wait <= 0) {
        this.wait = Math.max(0.03, 0.17 - this.time * 0.002);
        this.add();
      }
      const part = delta / 3;
      for (let round = 0; round < 3; round += 1) this.physics(part);
      this.fight(delta);
      this.things = this.things.filter(thing => thing.knight || thing.foam !== undefined ? !thing.gone : thing.health > 0);
      if (this.knight.health <= 0) this.end("DU BIST SAUBER", "Socken zerlegt");
    }

    program() {
      const list = [{ name: "Kochwäsche: alles hüpft", pull: 430, hot: true }, { name: "Schonprogramm: fast schwerelos", pull: 170 }, { name: "Schleudern: doppelte Wucht", pull: 950, hard: true }, { name: "Pflegeleicht", pull: 620 }];
      this.mode = { ...list[this.round % list.length], left: 15 };
      this.round += 1;
      this.say(0, -130, this.mode.name, "#fff", 30);
      for (let number = 0; number < 2; number += 1) this.things.push({ x: between(-80, 80), y: -150, oldX: 0, oldY: -150, size: 15, foam: 1, health: 1, angle: 0, hurt: 0 });
    }

    physics(delta) {
      const { things, radius } = this;
      for (const thing of things) {
        const moveX = clamp((thing.x - thing.oldX) * 0.9985, -13, 13);
        const moveY = clamp((thing.y - thing.oldY) * 0.9985, -13, 13);
        thing.oldX = thing.x;
        thing.oldY = thing.y;
        thing.x += moveX;
        thing.y += moveY + this.mode.pull * delta * delta;
        if (this.mode.hot) thing.y -= Math.random() < 0.004 ? 5 : 0;
      }
      for (let first = 0; first < things.length; first += 1) for (let second = first + 1; second < things.length; second += 1) this.bump(things[first], things[second], delta);
      for (const thing of things) {
        this.paddles(thing, delta);
        const gap = Math.hypot(thing.x, thing.y) || 1;
        const over = gap + thing.size - radius;
        if (over <= 0) continue;
        const wayX = thing.x / gap;
        const wayY = thing.y / gap;
        const moveX = thing.x - thing.oldX;
        const moveY = thing.y - thing.oldY;
        const impact = (moveX * wayX + moveY * wayY) / delta;
        this.crash(thing, impact);
        thing.x -= wayX * over;
        thing.y -= wayY * over;
        const wallX = -wayY * this.spin * radius * delta;
        const wallY = wayX * this.spin * radius * delta;
        const along = moveX * -wayY + moveY * wayX;
        const slideX = mix(along * -wayY, wallX, 0.16);
        const slideY = mix(along * wayX, wallY, 0.16);
        const back = Math.max(0, impact) * delta * 0.24;
        thing.oldX = thing.x - slideX + wayX * back;
        thing.oldY = thing.y - slideY + wayY * back;
        thing.angle += this.spin * delta * 2;
      }
    }

    bump(first, second, delta) {
      const sideX = second.x - first.x;
      const sideY = second.y - first.y;
      const room = first.size + second.size;
      const square = sideX * sideX + sideY * sideY;
      if (square >= room * room || square < 0.001) return;
      const gap = Math.sqrt(square);
      const wayX = sideX / gap;
      const wayY = sideY / gap;
      const closing = ((first.x - first.oldX - second.x + second.oldX) * wayX + (first.y - first.oldY - second.y + second.oldY) * wayY) / delta;
      if (closing > 260) {
        this.crash(first, closing * 0.62);
        this.crash(second, closing * 0.62);
      }
      if (first.foam || second.foam) this.wash(first.foam ? first : second, first.foam ? second : first);
      const share = second.size / room;
      const push = (room - gap) * 0.48;
      first.x -= wayX * push * share * 2 * 0.5;
      first.y -= wayY * push * share * 2 * 0.5;
      second.x += wayX * push * (1 - share) * 2 * 0.5;
      second.y += wayY * push * (1 - share) * 2 * 0.5;
    }

    wash(foam, other) {
      if (!other.knight || foam.gone) return;
      foam.gone = true;
      this.knight.health = Math.min(100, this.knight.health + 22);
      this.say(other.x, other.y - 20, "Weichspüler +22", "#bff4ff", 20);
      this.burst(other.x, other.y, 20, ["#fff", "#bff4ff"]);
      Sound.play(500, 1100, 0.25, "sine");
    }

    // Three paddles turn with the drum and throw the laundry.
    paddles(thing, delta) {
      for (let number = 0; number < 3; number += 1) {
        const angle = this.turn + number / 3 * TAU;
        const centerX = Math.cos(angle) * (this.radius - 20);
        const centerY = Math.sin(angle) * (this.radius - 20);
        const sideX = thing.x - centerX;
        const sideY = thing.y - centerY;
        const gap = Math.hypot(sideX, sideY);
        const room = 31 + thing.size;
        if (gap >= room || gap < 0.01) continue;
        thing.x = centerX + sideX / gap * room;
        thing.y = centerY + sideY / gap * room;
        thing.oldX -= -Math.sin(angle) * this.spin * this.radius * delta * 0.24;
        thing.oldY -= Math.cos(angle) * this.spin * this.radius * delta * 0.24;
      }
    }

    crash(thing, impact) {
      const limit = thing.knight ? 660 : 520;
      if (impact < limit || thing.hurt > 0 || thing.foam) return;
      thing.hurt = 0.25;
      const harm = (impact - limit) / 120 * (this.mode.hard ? 2 : 1) + 0.4;
      if (thing.knight) {
        thing.health -= Math.min(8 + this.round * 3, harm * (3.5 + this.round * 0.5));
        this.shake = 7;
        this.say(thing.x, thing.y - 24, "Uff!", "#ffb3b3", 22);
        Sound.play(150, 50, 0.2, "square", 0.1);
      } else this.harm(thing, harm);
    }

    harm(thing, amount) {
      if (thing.health <= 0) return;
      thing.health -= amount;
      if (thing.health > 0) return;
      this.score += 1;
      this.burst(thing.x, thing.y, 9, [thing.tone, "#fff"]);
      Sound.play(420, 180, 0.07, "triangle", 0.07);
      this.need -= 1;
      if (this.need > 0) return;
      this.need = 30 + this.level * 9;
      this.level += 1;
      this.knight.health = Math.min(100, this.knight.health + 15);
      this.say(this.knight.x, this.knight.y - 34, `Ritter Stufe ${this.level}`, "#ffe36a", 27);
    }

    fight(delta) {
      const { knight } = this;
      knight.wait -= delta;
      knight.swing = Math.max(0, (knight.swing || 0) - delta * 5);
      for (const thing of this.things) {
        thing.hurt = Math.max(0, thing.hurt - delta);
        if (thing.knight || thing.foam) continue;
        const gap = Math.hypot(thing.x - knight.x, thing.y - knight.y);
        if (gap < thing.size + knight.size + 3) knight.health -= delta * (0.4 + this.round ** 2 * 0.05);
      }
      if (knight.wait > 0) return;
      knight.wait = Math.max(0.24, 0.9 - this.level * 0.05);
      knight.swing = 1;
      const reach = 50 + this.level * 3;
      for (const thing of this.things) if (!thing.knight && !thing.foam && Math.hypot(thing.x - knight.x, thing.y - knight.y) < reach + thing.size) this.harm(thing, 0.5 + this.level * 0.16);
    }

    draw(paint) {
      const { width, height } = this.size;
      const { radius } = this;
      paint.fillStyle = fade(paint, 0, height, "#bfe6ee", "#7cbfd0");
      paint.fillRect(0, 0, width, height);
      for (let row = 0; row < 12; row += 1) for (let column = -1; column < width / 58 + 1; column += 1) box(paint, column * 58 + 3, row * 58 - 40 + 3, 52, 52, (row + column) % 2 ? "#a9dbe6" : "#cdeff5", 5);
      const scale = Math.min(1, width / 610);
      paint.save();
      paint.translate(width / 2, 318);
      paint.scale(scale, scale);
      box(paint, -322, -330, 644, 640, "#8fa3ad", 25);
      box(paint, -314, -334, 628, 630, "#f6fafb", 24);
      const jolt = this.shake * 0.4 + Math.abs(this.spin) * 0.35;
      paint.translate(between(-jolt, jolt), between(-jolt, jolt));
      disc(paint, 0, 0, radius + 32, "#cfd9de");
      disc(paint, 0, 0, radius + 20, "#8b9ca6");
      disc(paint, 0, 0, radius, "#173748");
      paint.save();
      paint.beginPath();
      paint.arc(0, 0, radius, 0, TAU);
      paint.clip();
      paint.rotate(this.turn);
      for (let ring = 1; ring < 7; ring += 1) for (let hole = 0; hole < ring * 7; hole += 1) disc(paint, Math.cos(hole / ring / 7 * TAU) * ring * 41, Math.sin(hole / ring / 7 * TAU) * ring * 41, 5, "#0e2532");
      for (let number = 0; number < 3; number += 1) {
        const angle = number / 3 * TAU;
        const left = Math.cos(angle) * (radius - 20);
        const top = Math.sin(angle) * (radius - 20);
        disc(paint, left, top, 31, "#6e8490");
        disc(paint, left - 5, top - 5, 23, "#a8bac3");
      }
      paint.restore();
      for (const sud of this.suds) {
        const reach = (sud.reach * 200 + 40) % 250;
        disc(paint, Math.cos(sud.angle + this.turn * 0.5) * reach, Math.sin(sud.angle + this.turn * 0.5) * reach, sud.size, "rgba(200,240,255,.15)");
      }
      for (const thing of this.things) thing.knight ? this.drawKnight(paint, thing) : this.drawSock(paint, thing);
      this.drawBits(paint);
      paint.strokeStyle = "rgba(255,255,255,.28)";
      paint.lineWidth = 15;
      paint.beginPath();
      paint.arc(0, 0, radius - 22, 3.6, 4.4);
      paint.stroke();
      paint.restore();
      words(paint, `${this.score} Socken`, 18, 40, 27, "#fff", { align: "left", edge: "#134a63" });
      words(paint, this.mode.name, width - 18, 38, 18, "#fff", { align: "right", edge: "#134a63", wide: width * 0.52 });
      gauge(paint, 18, 54, 150, 12, this.knight.health / 100, "#ff5d6c");
      gauge(paint, width - 168, 54, 150, 12, Math.abs(this.spin) / 6.5, "#ffe36a");
    }

    drawSock(paint, sock) {
      paint.save();
      paint.translate(sock.x, sock.y);
      const unit = sock.size / 14;
      paint.scale(unit, unit);
      if (sock.foam) {
        disc(paint, 0, 0, 15, "rgba(210,245,255,.75)");
        disc(paint, -5, -5, 5, "#fff");
        paint.restore();
        return;
      }
      paint.rotate(sock.angle);
      const tone = sock.hurt > 0 ? "#fff" : sock.tone;
      box(paint, -8, -17, 15, 27, tone, 6);
      box(paint, -8, 1, 24, 14, tone, 7);
      box(paint, -9, -18, 17, 6, "rgba(0,0,0,.25)", 3);
      disc(paint, -4, -5, 3.6, "#fff");
      disc(paint, 4, -5, 3.6, "#fff");
      disc(paint, -3, -4, 1.8, "#c00");
      disc(paint, 5, -4, 1.8, "#c00");
      box(paint, -5, 4, 12, 3, "#26121f", 1);
      paint.restore();
    }

    drawKnight(paint, knight) {
      shine(paint, knight.x, knight.y, 68, "rgba(255,196,80,.4)");
      if (knight.swing > 0) {
        paint.strokeStyle = `rgba(255,240,180,${knight.swing})`;
        paint.lineWidth = 9 * knight.swing;
        paint.beginPath();
        paint.arc(knight.x, knight.y, 48 + this.level * 3, this.time * 9, this.time * 9 + 4);
        paint.stroke();
      }
      paint.save();
      paint.translate(knight.x, knight.y);
      disc(paint, 0, 0, 19, "#22262e");
      shape(paint, [[-4, 8], [-17, 24], [14, 24], [8, 6]], "#b3202e");
      disc(paint, 0, 0, 16, knight.hurt > 0 ? "#ffb0b0" : "#c6ccd6");
      disc(paint, -4, -5, 8, "#eef2f7", 7);
      box(paint, -11, -3, 22, 6, "#15181d", 2);
      box(paint, -1.5, -14, 3, 27, "#8b92a0");
      shape(paint, [[0, -14], [-3, -29], [13, -27], [6, -14]], "#e2374a");
      paint.restore();
    }

    bot() {
      const wish = Math.sin(this.time * 1.5) > -0.15 ? 1 : -1;
      const fast = Math.abs(this.spin) > 3.7;
      this.input.set("KeyD", wish > 0 && !(fast && this.spin > 0));
      this.input.set("KeyA", wish < 0 && !(fast && this.spin < 0));
    }
  }
});
