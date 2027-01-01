// Arcade racing and menu based role playing at the same time.
Games.push({
  id: "fahrspur",
  name: "Final Fahrspur",
  mix: ["Need for Speed", "Final Fantasy"],
  color: "#7a1fd1",
  ink: "#fff0ff",
  core: "Rundenkampf bei 300 km/h. Vorne flieht ein Endgegner auf Rädern, hinten füllen sich die Zeitbalken deiner drei Helden im Cabrio. Wer dran ist, bekommt ein Menü, aber die Kurve wartet nicht.",
  twist: "Schaden hängt am Tacho. Windschatten und Vollgas verdreifachen jeden Zauber, machen Ausweichen aber fast unmöglich.",
  spark: "Zwei langsame und schnelle Spielarten gleichzeitig im Kopf. Das Menü wird zum gefährlichsten Hindernis.",
  help: "A und D lenken, W Vollgas, S bremsen. 1 bis 4 wählen den Befehl, sobald ein Held bereit ist.",
  touch: [["ArrowLeft", "◀"], ["ArrowRight", "▶"], ["KeyW", "Gas"], ["Digit1", "1"], ["Digit2", "2"], ["Digit3", "3"], ["Digit4", "4"]],

  Play: class extends Play {
    start() {
      this.place = 0;
      this.speed = 180;
      this.lane = 0;
      this.curve = 0;
      this.bend = 0.4;
      this.health = 100;
      this.limit = 0.5;
      this.cars = [];
      this.carWait = 1;
      this.party = [{ name: "Vanessa", share: 0.7, pace: 0.34, color: "#ff5f9e" }, { name: "Opa Kurt", share: 0.3, pace: 0.24, color: "#ffc93c" }, { name: "Chinchilla", share: 0.1, pace: 0.42, color: "#67e8ff" }];
      this.active = null;
      this.beaten = 0;
      this.spell = null;
      this.hurt = 0;
      this.stars = Array.from({ length: 80 }, () => [Math.random(), Math.random() * 0.4, between(0.6, 2)]);
      this.meet();
    }

    meet() {
      const names = ["Omnibus Omega", "Knusperlaster", "Bahamüllwagen", "Ifrittenbude", "Tonberrystapler", "Leviathan (Anhänger)"];
      const top = 420 * Math.pow(1.55, this.beaten);
      this.boss = { name: names[this.beaten % names.length] + (this.beaten >= names.length ? ` +${Math.floor(this.beaten / names.length)}` : ""), health: top, top, lane: 0, goal: 0.4, wait: 3, flash: 0, tone: pickOne(["#e23b4e", "#2fa86a", "#e88a1f", "#3b76e2"]) };
    }

    commands() {
      return [["Angriff", "schnell"], ["Feuga", "stark"], ["Raststätte", "+22 Leben"], ["Limit: Nitrofant", this.limit >= 1 ? "bereit" : `${Math.floor(this.limit * 100)} %`]];
    }

    step(delta) {
      const { input } = this;
      const wish = input.held("KeyW", "ArrowUp") ? 310 : input.held("KeyS", "ArrowDown") ? 110 : 205;
      this.speed += clamp(wish - this.speed, -170 * delta, 75 * delta);
      this.place += this.speed * delta * 0.1;
      if (Math.random() < delta * 0.35) this.bend = between(-1, 1);
      this.curve += (this.bend - this.curve) * delta * 0.8;
      this.lane += (input.side * 1.9 - this.curve * Math.pow(this.speed / 260, 2) * 0.95) * delta;
      if (Math.abs(this.lane) > 1.05) {
        this.speed = Math.max(90, this.speed - 190 * delta);
        this.lane = clamp(this.lane, -1.35, 1.35);
        this.shake = Math.max(this.shake, 3);
      }
      this.hurt = Math.max(0, this.hurt - delta);
      this.traffic(delta);
      this.fight(delta);
      if (this.health <= 0) this.end("Die Gruppe steht auf dem Seitenstreifen", "Endgegner überholt");
    }

    traffic(delta) {
      this.carWait -= delta * this.speed / 200;
      if (this.carWait <= 0) {
        this.carWait = Math.max(0.28, 1 - this.beaten * 0.07);
        this.cars.push({ depth: 60, lane: pickOne([-0.7, 0, 0.7]), pace: between(6, 11), kind: pickOne(["cactus", "car", "car", "chicken"]), color: pickOne(["#ffdd55", "#66e0ff", "#ff7bac", "#b0ff6a"]) });
      }
      for (const car of this.cars) {
        car.depth -= (this.speed * 0.1 - car.pace) * delta * (car.thrown ? 1.6 : 1);
        if (car.depth > 2.6 || car.depth < 1.5 || car.gone || Math.abs(car.lane - this.lane) > 0.36) continue;
        car.gone = true;
        if (this.hurt > 0) continue;
        this.health -= 9 + this.speed / 40;
        this.hurt = 0.7;
        this.speed *= 0.6;
        this.shake = 13;
        this.limit = Math.min(1, this.limit + 0.15);
        Sound.play(140, 40, 0.3, "sawtooth", 0.14);
        this.say(this.size.width / 2, 400, car.kind === "chicken" ? "Huhn!" : "Autsch!", "#ff6a7a", 34);
      }
      this.cars = this.cars.filter(car => car.depth > 0.8 && !car.gone);
    }

    fight(delta) {
      const { boss } = this;
      boss.flash = Math.max(0, boss.flash - delta * 4);
      boss.wait -= delta;
      boss.lane += clamp(boss.goal - boss.lane, -delta * 0.7, delta * 0.7);
      if (Math.abs(boss.goal - boss.lane) < 0.03 && Math.random() < delta) boss.goal = pickOne([-0.65, 0, 0.65]);
      if (boss.wait <= 0) {
        boss.wait = Math.max(0.8, 2.6 - this.beaten * 0.25);
        this.cars.push({ depth: 13, lane: boss.lane, pace: 2, kind: "fire", thrown: true });
      }
      for (const hero of this.party) hero.share = Math.min(1, hero.share + hero.pace * delta);
      this.limit = Math.min(1, this.limit + delta * 0.015);
      if (!this.active || this.active.share < 1) this.active = this.party.find(hero => hero.share >= 1) || null;
      if (this.spell && (this.spell.left -= delta) <= 0) this.spell = null;
      if (!this.active) return;
      for (let number = 1; number <= 4; number += 1) if (this.input.hit(`Digit${number}`)) {
        this.act(number);
        break;
      }
      const { point } = this.input;
      const menu = this.menu();
      if (point.hit && point.x > menu.x && point.x < menu.x + menu.width && point.y > menu.y) this.act(clamp(Math.floor((point.y - menu.y) / 29) + 1, 1, 4));
    }

    power() {
      const draft = Math.abs(this.boss.lane - this.lane) < 0.3 ? 1.5 : 1;
      return this.speed / 150 * draft;
    }

    act(number) {
      if (!this.active || number === 4 && this.limit < 1) return;
      const hero = this.active;
      const middle = this.size.width / 2;
      if (number === 3) {
        this.health = Math.min(100, this.health + 22);
        this.say(middle, 430, "+22 Leben, mit Bockwurst", "#8dff9a", 24);
        hero.share = 0;
      } else {
        const base = [0, 32, 78, 0, 330][number] * (1 + this.beaten * 0.34);
        const damage = base * this.power() * between(0.9, 1.1);
        this.boss.health -= damage;
        this.boss.flash = 1;
        hero.share = number === 2 ? -0.5 : 0;
        if (number === 4) this.limit = 0;
        else this.limit = Math.min(1, this.limit + 0.09);
        this.spell = { kind: number, left: number === 4 ? 1.1 : 0.45, life: number === 4 ? 1.1 : 0.45 };
        this.say(middle + between(-60, 60), 190, count(damage), number === 4 ? "#ffe14a" : "#fff", number === 4 ? 58 : 36);
        this.shake = number === 4 ? 15 : 4;
        Sound.play(number === 4 ? 60 : 420, number === 4 ? 900 : 120, number === 4 ? 0.7 : 0.25, "sawtooth", 0.1);
      }
      this.active = null;
      if (this.boss.health > 0) return;
      this.beaten += 1;
      this.score = this.beaten;
      this.say(middle, 270, `${this.boss.name} überholt!`, "#ffe14a", 36);
      this.burst(middle, 240, 60, ["#ffe14a", "#ff5f9e", "#67e8ff"], 420);
      this.health = Math.min(100, this.health + 20);
      this.meet();
    }

    menu() {
      const width = Math.min(260, this.size.width * 0.46);
      return { x: 12, y: this.size.height - 130, width };
    }

    spot(depth, lane) {
      const { width } = this.size;
      const scale = 1 / depth;
      const far = Math.pow(depth / 60, 1.6);
      return { x: width / 2 + (lane - this.lane * 0.85) * 560 * scale * 1.55 + this.curve * far * 500, y: 232 + 620 * scale, scale };
    }

    draw(paint) {
      const { width, height } = this.size;
      const jolt = this.shake * 0.5;
      paint.save();
      paint.translate(between(-jolt, jolt), between(-jolt, jolt));
      paint.fillStyle = fade(paint, 0, 240, "#12062e", "#5b1a86", "#ff4f8b", "#ffb15c");
      paint.fillRect(-20, -20, width + 40, 270);
      for (const [left, top, size] of this.stars) disc(paint, ((left + this.curve * -0.04 + 1) % 1) * width, top * height, size, "#fff");
      const sunX = width / 2 - this.curve * 120;
      disc(paint, sunX, 205, 92, fade(paint, 110, 240, "#fff27a", "#ff5a7d"));
      for (let line = 0; line < 6; line += 1) box(paint, sunX - 100, 160 + line * 14, 200, 2 + line * 1.4, "#d9457f");
      for (let hill = 0; hill < 9; hill += 1) {
        const left = ((hill * 210 - this.curve * 260 + this.place * 0.4) % 1900 + 1900) % 1900 - 200;
        shape(paint, [[left - 150, 242], [left, 150 + hill * 13 % 50], [left + 150, 242]], hill % 2 ? "#3a1266" : "#4b1880");
      }
      this.road(paint, width, height);
      const scene = [...this.cars, { boss: this.boss, depth: 11, lane: this.boss.lane }].sort((left, right) => right.depth - left.depth);
      for (const thing of scene) thing.boss ? this.drawBoss(paint, thing) : this.drawCar(paint, thing);
      if (this.spell) this.drawSpell(paint, width);
      this.drawOwn(paint, width, height);
      paint.restore();
      this.drawBits(paint);
      this.status(paint, width, height);
    }

    road(paint, width, height) {
      for (let top = 234; top < height + 20; top += top < 300 ? 2 : 4) {
        const depth = 620 / (top - 232);
        const stripe = Math.floor((depth + this.place) / 2.2) % 2 === 0;
        const center = this.spot(depth, 0).x;
        const half = 560 / depth * 1.55 * 1.12;
        const tall = top < 300 ? 3 : 5;
        box(paint, -20, top, width + 40, tall, stripe ? "#2b0d57" : "#240a4a");
        box(paint, center - half * 1.07, top, half * 2.14, tall, stripe ? "#ff4fa3" : "#fff");
        box(paint, center - half, top, half * 2, tall, stripe ? "#2e2a4a" : "#332f52");
        if (!stripe) continue;
        for (const line of [-0.34, 0.34]) box(paint, center + line * half - half * 0.012, top, Math.max(1, half * 0.024), tall, "#7ff6ff");
      }
    }

    drawCar(paint, car) {
      const spot = this.spot(car.depth, car.lane);
      const unit = spot.scale * 380;
      if (car.depth < 1.6) return;
      paint.save();
      paint.translate(spot.x, spot.y);
      paint.scale(unit / 100, unit / 100);
      disc(paint, 0, 0, 62, "rgba(0,0,0,.4)", 10);
      if (car.kind === "car") {
        box(paint, -52, -44, 104, 38, car.color, 11);
        box(paint, -38, -72, 76, 34, "#21183d", 12);
        box(paint, -48, -32, 20, 10, "#ff2f4a", 3);
        box(paint, 28, -32, 20, 10, "#ff2f4a", 3);
        box(paint, -50, -12, 20, 14, "#111", 3);
        box(paint, 30, -12, 20, 14, "#111", 3);
      } else if (car.kind === "cactus") {
        box(paint, -12, -110, 24, 110, "#2fae62", 12);
        box(paint, -44, -74, 18, 40, "#2fae62", 9);
        box(paint, -40, -46, 36, 15, "#2fae62", 7);
        box(paint, 26, -88, 18, 40, "#2fae62", 9);
        box(paint, 4, -60, 36, 15, "#2fae62", 7);
      } else if (car.kind === "chicken") {
        disc(paint, 0, -36, 32, "#fff", 28);
        disc(paint, 14, -72, 18, "#fff");
        shape(paint, [[28, -76], [48, -70], [28, -64]], "#ffb02e");
        disc(paint, 12, -92, 8, "#ff3a4a");
        disc(paint, 19, -75, 3.5, "#111");
      } else {
        const beat = 1 + Math.sin(this.time * 24) * 0.12;
        disc(paint, 0, -36, 42 * beat, "#ff5a1f", 46 * beat);
        disc(paint, 0, -30, 27 * beat, "#ffc53a", 32 * beat);
        disc(paint, 0, -24, 13, "#fff6c9", 17);
      }
      paint.restore();
    }

    drawBoss(paint, thing) {
      const { boss } = this;
      const spot = this.spot(thing.depth, thing.lane);
      paint.save();
      paint.translate(spot.x, spot.y + 8 + Math.sin(this.time * 15) * 1.6);
      paint.scale(1.06, 1.06);
      disc(paint, 0, 0, 82, "rgba(0,0,0,.45)", 11);
      shape(paint, [[-58, -96], [-112, -134], [-86, -60]], "#2a1048");
      shape(paint, [[58, -96], [112, -134], [86, -60]], "#2a1048");
      box(paint, -62, -118, 124, 108, boss.flash > 0.3 ? "#fff" : boss.tone, 15);
      box(paint, -62, -34, 124, 24, "#231038", 6);
      shape(paint, [[-44, -116], [-30, -152], [-20, -116]], "#ffe9c0");
      shape(paint, [[44, -116], [30, -152], [20, -116]], "#ffe9c0");
      for (const side of [-1, 1]) {
        shape(paint, [[side * 12, -84], [side * 46, -99], [side * 42, -72]], "#fff35a");
        disc(paint, side * 29, -84, 5, "#200");
        box(paint, side * 42 - 13, -20, 26, 26, "#0c0716", 6);
      }
      box(paint, -40, -62, 80, 24, "#190a2a", 7);
      for (let tooth = 0; tooth < 7; tooth += 1) shape(paint, [[-37 + tooth * 11, -62], [-27 + tooth * 11, -62], [-32 + tooth * 11, -47]], "#fff");
      paint.restore();
    }

    drawSpell(paint, width) {
      const share = this.spell.left / this.spell.life;
      const goal = this.spot(11, this.boss.lane);
      if (this.spell.kind === 1) {
        paint.strokeStyle = `rgba(255,255,255,${share})`;
        paint.lineWidth = 13 * share;
        paint.beginPath();
        paint.moveTo(goal.x - 90, goal.y - 130);
        paint.lineTo(goal.x + 90, goal.y - 5);
        paint.stroke();
      }
      if (this.spell.kind === 2) for (let ring = 0; ring < 5; ring += 1) shine(paint, goal.x + Math.sin(ring * 2 + this.time * 9) * 55, goal.y - 60 - ring * 17, 80 * share + 25, "rgba(255,120,30,.75)");
      if (this.spell.kind !== 4) return;
      paint.save();
      paint.translate(mix(goal.x, width / 2, share), mix(goal.y, 620, share));
      paint.scale(1 + share * 1.7, 1 + share * 1.7);
      shine(paint, 0, -50, 130, "rgba(90,240,255,.85)");
      disc(paint, 0, -52, 54, "#9db7ff", 46);
      disc(paint, -52, -60, 26, "#7f9cf0", 34);
      disc(paint, 52, -60, 26, "#7f9cf0", 34);
      box(paint, -9, -46, 18, 56, "#7f9cf0", 9);
      disc(paint, -20, -66, 6, "#fff");
      disc(paint, 20, -66, 6, "#fff");
      paint.restore();
    }

    drawOwn(paint, width, height) {
      const left = width / 2;
      const top = height - 22;
      const tilt = this.input.side * 0.05 + this.curve * 0.03;
      paint.save();
      paint.translate(left, top);
      paint.rotate(tilt);
      if (this.hurt > 0 && Math.floor(this.time * 20) % 2) paint.globalAlpha = 0.45;
      disc(paint, 0, 8, 112, "rgba(0,0,0,.45)", 15);
      this.party.forEach((hero, number) => {
        const seat = (number - 1) * 50;
        const jump = hero === this.active ? Math.abs(Math.sin(this.time * 10)) * 9 : 0;
        disc(paint, seat, -94 - jump, 19, number === 2 ? "#b9b4c8" : "#f4c6a0");
        if (number === 0) disc(paint, seat, -102 - jump, 21, "#ff5f9e", 15);
        if (number === 1) box(paint, seat - 21, -112 - jump, 42, 13, "#8a5a2c", 5);
        if (number === 2) {
          disc(paint, seat - 14, -113 - jump, 9, "#8f8aa3");
          disc(paint, seat + 14, -113 - jump, 9, "#8f8aa3");
        }
      });
      box(paint, -98, -82, 196, 54, "#00c2ff", 19);
      box(paint, -106, -58, 212, 42, "#0095e0", 15);
      box(paint, -98, -50, 40, 14, "#ff3152", 5);
      box(paint, 58, -50, 40, 14, "#ff3152", 5);
      box(paint, -33, -46, 66, 21, "#fff", 4);
      words(paint, "FF 300", 0, -30, 15, "#22123f");
      box(paint, -100, -24, 36, 32, "#0d0a16", 7);
      box(paint, 64, -24, 36, 32, "#0d0a16", 7);
      if (this.speed > 260) for (const side of [-46, 46]) shine(paint, side, -6, 36 + Math.random() * 15, "rgba(110,230,255,.95)");
      paint.restore();
    }

    status(paint, width, height) {
      const { boss } = this;
      words(paint, boss.name, width / 2, 32, 22, "#fff", { edge: "#22093f" });
      gauge(paint, width / 2 - Math.min(190, width * 0.35), 43, Math.min(380, width * 0.7), 12, boss.health / boss.top, "#ff3f78");
      words(paint, `${count(this.speed)} km/h`, width - 16, height - 96, 30, "#7ff6ff", { align: "right", edge: "#22093f" });
      words(paint, `Schaden x ${this.power().toFixed(1).replace(".", ",")}`, width - 16, height - 73, 17, Math.abs(boss.lane - this.lane) < 0.3 ? "#ffe14a" : "#e6d5ff", { align: "right", edge: "#22093f" });
      const wide = Math.min(210, width * 0.38);
      gauge(paint, width - 16 - wide, height - 60, wide, 10, this.health / 100, "#69f08a");
      this.party.forEach((hero, number) => gauge(paint, width - 16 - wide, height - 43 + number * 14, wide, 6, hero.share, hero.share >= 1 ? "#fff" : hero.color));
      if (!this.active) return;
      const menu = this.menu();
      box(paint, menu.x, menu.y - 30, menu.width, 152, "rgba(20,30,140,.93)", 9);
      paint.strokeStyle = "#dfe6ff";
      paint.lineWidth = 3;
      paint.strokeRect(menu.x + 3, menu.y - 27, menu.width - 6, 146);
      words(paint, `${this.active.name} ist dran`, menu.x + 13, menu.y - 8, 17, this.active.color, { align: "left" });
      this.commands().forEach(([name, note], number) => {
        const dim = number === 3 && this.limit < 1;
        words(paint, `${number + 1}  ${name}`, menu.x + 13, menu.y + 18 + number * 28, 17, dim ? "#97a0e0" : "#fff", { align: "left", wide: menu.width * 0.64 });
        words(paint, note, menu.x + menu.width - 12, menu.y + 18 + number * 28, 14, dim ? "#97a0e0" : "#bfe7ff", { align: "right", wide: menu.width * 0.28 });
      });
    }

    bot() {
      const danger = this.cars.filter(car => car.depth < 17 && car.depth > 1.5);
      let best = 0;
      let value = -Infinity;
      for (const lane of [-0.8, -0.45, 0, 0.45, 0.8]) {
        const risk = danger.reduce((sum, car) => sum + (Math.abs(car.lane - lane) < 0.45 ? 9 / car.depth : 0), 0);
        const worth = -risk - Math.abs(lane - this.boss.lane) * 0.3 - Math.abs(lane - this.lane) * 0.25;
        if (worth <= value) continue;
        value = worth;
        best = lane;
      }
      this.input.set("KeyA", best < this.lane - 0.07);
      this.input.set("KeyD", best > this.lane + 0.07);
      this.input.set("KeyW", danger.length < 2);
      if (this.active && Math.random() < 0.03) this.input.tap(this.limit >= 1 ? "Digit4" : this.health < 45 ? "Digit3" : pickOne(["Digit1", "Digit2"]));
    }
  }
});
