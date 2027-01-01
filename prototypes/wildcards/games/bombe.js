// First person garden. Bombs are planted, watered and harvested.
Games.push({
  id: "bombe",
  name: "Die Bombe ist gepflanzt",
  mix: ["Counter Strike", "Schrebergarten"],
  color: "#3f7d2c",
  ink: "#f4ffd9",
  core: "Ein Taktik Shooter, in dem Bomben wirklich gepflanzt werden. Sie brauchen Erde, Wasser und Geduld. Maskierte Nacktschnecken stürmen deine Parzelle und wollen den Gartenzwerg als Geisel.",
  twist: "Reife Bomben ernten gibt Geld. Stehen lassen heißt: Die erste Schnecke, die hineinbeißt, nimmt alle anderen mit.",
  spark: "Deine stärkste Waffe braucht 12 Sekunden zum Wachsen. Du planst also Explosionen wie ein Gärtner.",
  help: "W und S laufen, A und D drehen, Maus zielt, Klick schießt. E pflanzt, gießt und erntet am Beet. 1 und 2 kaufen ein.",
  touch: [["KeyA", "↶"], ["KeyW", "↑"], ["KeyD", "↷"], ["KeyE", "Beet"], ["Digit1", "1"], ["Digit2", "2"]],

  Play: class extends Play {
    start() {
      this.map = ["################", "#......##......#", "#..............#", "#...B......B...#", "#..............#", "#.....T..T.....#", "#..B........B..#", "#..............#", "##.....G......##", "#..............#", "#..B........B..#", "#.....T..T.....#", "#..............#", "#...B......B...#", "#......##......#", "################"];
      this.hero = { x: 8, y: 11.2, angle: -Math.PI / 2, health: 100 };
      this.beds = [];
      this.trees = [];
      this.map.forEach((row, top) => [...row].forEach((sign, left) => {
        if (sign === "B") this.beds.push({ x: left + 0.5, y: top + 0.5, state: "leer", grown: 0, wet: false });
        if (sign === "T") this.trees.push({ x: left + 0.5, y: top + 0.5 });
      }));
      for (const number of [4, 5, 6]) Object.assign(this.beds[number], { state: "wächst", grown: 0.45 + number * 0.05, wet: true });
      this.gnome = { x: 7.5, y: 8.5, health: 100 };
      this.snails = [];
      this.money = 150;
      this.round = 0;
      this.rest = 3;
      this.waiting = 0;
      this.seed = 1;
      this.gun = 1;
      this.kick = 0;
      this.wait = 0;
      this.flash = 0;
      this.input.aim(this.size.width / 2, 300);
      this.art();
    }

    art() {
      this.pictures = {
        hedge: picture(64, 64, (paint) => {
          paint.fillStyle = "#1e4a1a";
          paint.fillRect(0, 0, 64, 64);
          for (let number = 0; number < 260; number += 1) disc(paint, Math.random() * 64, Math.random() * 64, between(1.5, 4), pickOne(["#2c6b25", "#3c8a30", "#255a20", "#57a53f"]), 2);
          for (let number = 0; number < 5; number += 1) disc(paint, Math.random() * 64, Math.random() * 50, 2, "#ff9fc4");
        }),
        planks: picture(64, 64, (paint) => {
          for (let left = 0; left < 64; left += 11) {
            box(paint, left, 4, 10, 60, pickOne(["#b9753c", "#a8672f", "#c68247"]));
            box(paint, left + 8, 4, 2, 60, "#6b3d1b");
          }
          box(paint, 0, 16, 64, 6, "#8a5226");
          box(paint, 0, 46, 64, 6, "#8a5226");
        }),
        snail: picture(128, 128, (paint) => {
          disc(paint, 64, 112, 48, "rgba(0,0,0,.3)", 10);
          disc(paint, 64, 96, 46, "#e08a4a", 20);
          disc(paint, 64, 70, 27, "#f2a763", 38);
          box(paint, 38, 48, 52, 30, "#15171c", 12);
          disc(paint, 53, 61, 8, "#fff");
          disc(paint, 76, 61, 8, "#fff");
          disc(paint, 54, 62, 3.5, "#c30000");
          disc(paint, 75, 62, 3.5, "#c30000");
          for (const side of [46, 82]) {
            box(paint, side - 2, 20, 5, 22, "#e08a4a", 3);
            disc(paint, side, 19, 7, "#15171c");
          }
          box(paint, 78, 84, 42, 9, "#2b2d33", 2);
          box(paint, 88, 90, 8, 14, "#2b2d33", 2);
        }),
        gnome: picture(128, 160, (paint) => {
          disc(paint, 64, 150, 40, "rgba(0,0,0,.35)", 9);
          box(paint, 34, 90, 60, 58, "#2b6fc4", 20);
          box(paint, 34, 116, 60, 9, "#5d3315");
          disc(paint, 64, 72, 27, "#f6c49a");
          shape(paint, [[36, 78], [92, 78], [82, 122], [64, 134], [46, 122]], "#fff");
          shape(paint, [[30, 62], [98, 62], [66, 2]], "#d3202e");
          disc(paint, 64, 76, 8, "#e88f72");
          disc(paint, 53, 68, 3, "#111");
          disc(paint, 75, 68, 3, "#111");
        }),
        tree: picture(128, 200, (paint) => {
          box(paint, 56, 110, 16, 86, "#6b3d1b", 4);
          for (const [left, top, radius] of [[64, 60, 50], [36, 84, 32], [92, 84, 32]]) disc(paint, left, top, radius, "#2f7a28");
          for (let number = 0; number < 14; number += 1) disc(paint, between(25, 104), between(25, 105), 6, "#e33a2c");
        }),
        bed: picture(160, 64, (paint) => {
          disc(paint, 80, 40, 76, "#4d2a14", 20);
          disc(paint, 80, 35, 70, "#7a4623", 16);
          for (let left = 30; left < 140; left += 22) box(paint, left, 28, 12, 4, "#4d2a14", 2);
        }),
        bomb: picture(128, 128, (paint) => {
          disc(paint, 64, 76, 44, "#191b22");
          disc(paint, 50, 60, 12, "#5d6474");
          box(paint, 54, 24, 20, 16, "#3c3f49", 3);
          paint.strokeStyle = "#d8b06a";
          paint.lineWidth = 5;
          paint.beginPath();
          paint.moveTo(64, 24);
          paint.quadraticCurveTo(76, 4, 92, 14);
          paint.stroke();
          disc(paint, 94, 14, 8, "#ffcc33");
          for (const side of [-1, 1]) {
            paint.save();
            paint.translate(64, 34);
            paint.rotate(side * 1);
            disc(paint, 0, -22, 8, "#62c13f", 20);
            paint.restore();
          }
        })
      };
    }

    solid(left, top) {
      const sign = (this.map[Math.floor(top)] || "")[Math.floor(left)];
      return sign === "#" || sign === undefined;
    }

    step(delta) {
      const { hero, input, size } = this;
      const edge = (input.point.x / size.width - 0.5) * 2;
      const drift = input.point.used && Math.abs(edge) > 0.6 ? Math.sign(edge) * (Math.abs(edge) - 0.6) * 5 : 0;
      hero.angle += (input.side * 2.4 + drift) * delta;
      const pace = -input.rise * 3.1 * delta;
      const nextX = hero.x + Math.cos(hero.angle) * pace;
      const nextY = hero.y + Math.sin(hero.angle) * pace;
      if (!this.solid(nextX + Math.sign(nextX - hero.x) * 0.25, hero.y)) hero.x = nextX;
      if (!this.solid(hero.x, nextY + Math.sign(nextY - hero.y) * 0.25)) hero.y = nextY;
      this.wait -= delta;
      this.kick = Math.max(0, this.kick - delta * 6);
      this.flash = Math.max(0, this.flash - delta * 2.4);
      if ((input.point.down || input.held("Space")) && this.wait <= 0) this.shoot();
      this.near = this.beds.find(bed => Math.hypot(bed.x - hero.x, bed.y - hero.y) < 1.7);
      if (input.hit("KeyE") && this.near) this.tend(this.near);
      if (input.hit("Digit1")) this.buy("seed");
      if (input.hit("Digit2")) this.buy("gun");
      for (const bed of this.beds) {
        if (bed.state !== "wächst") continue;
        if (bed.grown < 0.5 || bed.wet) bed.grown += delta / 12;
        if (bed.grown >= 1) bed.state = "reif";
      }
      this.waves(delta);
      for (const snail of this.snails) this.crawl(snail, delta);
      this.snails = this.snails.filter(snail => snail.health > 0);
      if (this.gnome.health <= 0) this.end("Die Schnecken siegen", "Schnecken vertrieben");
    }

    price(kind) {
      return 200 * Math.pow(2, this[kind] - 1);
    }

    buy(kind) {
      if (this.money < this.price(kind)) return;
      this.money -= this.price(kind);
      this[kind] += 1;
      this.say(this.size.width / 2, 250, kind === "seed" ? "Größeres Saatgut!" : "Gröberes Schneckenkorn!", "#ffe566", 26);
      Sound.play(300, 900, 0.2);
    }

    tend(bed) {
      const middle = this.size.width / 2;
      if (bed.state === "leer" && this.money >= 50) {
        this.money -= 50;
        Object.assign(bed, { state: "wächst", grown: 0, wet: false });
        this.say(middle, 360, "Die Bombe wurde gepflanzt", "#ff6a4a", 26);
        Sound.play(700, 1200, 0.15);
      } else if (bed.state === "wächst" && !bed.wet) {
        bed.wet = true;
        this.say(middle, 360, "Gegossen", "#7fd6ff", 24);
        Sound.play(900, 400, 0.2, "sine");
      } else if (bed.state === "reif") {
        bed.state = "leer";
        this.money += 160;
        this.say(middle, 360, "Geerntet: +160 €", "#8dff7a", 26);
        Sound.play(600, 1500, 0.2);
      }
    }

    waves(delta) {
      if (this.waiting > 0) {
        this.pace = (this.pace || 0) - delta;
        if (this.pace > 0) return;
        this.pace = Math.max(0.07, 0.8 - this.round * 0.08);
        this.waiting -= 1;
        const [left, top] = pickOne([[1.5, 1.5], [14.5, 1.5], [1.5, 13.5], [14.5, 13.5], [1.5, 7.5], [14.5, 7.5]]);
        const health = 2 * Math.pow(1.17, this.round - 1);
        this.snails.push({ x: left + between(-0.3, 0.3), y: top + between(-0.3, 0.3), health, top: health, speed: between(0.5, 0.85) + this.round * 0.03, bite: 0 });
        return;
      }
      if (this.snails.length) return;
      this.rest -= delta;
      if (this.rest > 0) return;
      this.round += 1;
      this.rest = 5;
      this.waiting = Math.round(5 * Math.pow(1.45, this.round - 1));
      this.say(this.size.width / 2, 210, `Runde ${this.round}: ${this.waiting} Schnecken`, "#ffe566", 34);
    }

    crawl(snail, delta) {
      let goal = this.gnome;
      let gap = Math.hypot(goal.x - snail.x, goal.y - snail.y);
      for (const bed of this.beds) {
        const other = Math.hypot(bed.x - snail.x, bed.y - snail.y);
        if (bed.state === "leer" || other > gap || other > 4.5) continue;
        goal = bed;
        gap = other;
      }
      snail.bite -= delta;
      if (gap > 0.55) {
        snail.x += (goal.x - snail.x) / gap * snail.speed * delta;
        snail.y += (goal.y - snail.y) / gap * snail.speed * delta;
        for (const other of this.snails) {
          const apart = Math.hypot(other.x - snail.x, other.y - snail.y);
          if (other === snail || apart > 0.42 || apart < 0.001) continue;
          snail.x += (snail.x - other.x) / apart * delta * 0.7;
          snail.y += (snail.y - other.y) / apart * delta * 0.7;
        }
        return;
      }
      if (snail.bite > 0) return;
      snail.bite = 1;
      if (goal === this.gnome) {
        goal.health -= 3;
        this.say(this.size.width / 2, 120, "Der Zwerg wird angeknabbert!", "#ff7a6a", 20);
      } else if (goal.state === "reif") this.explode(goal);
      else goal.state = "leer";
    }

    explode(bed) {
      if (bed.state !== "reif") return;
      bed.state = "leer";
      this.flash = 1;
      this.shake = 16;
      Sound.play(90, 24, 0.5, "square", 0.2);
      const radius = 2.3 + this.seed * 0.45;
      let hits = 0;
      for (const snail of this.snails) {
        if (Math.hypot(snail.x - bed.x, snail.y - bed.y) > radius) continue;
        snail.health -= 12 * this.seed;
        if (snail.health <= 0) {
          hits += 1;
          this.score += 1;
          this.money += 15;
        }
      }
      this.say(this.size.width / 2, 200, `${hits} auf einen Streich`, "#ffd04a", 38);
      for (const other of this.beds) if (other !== bed && Math.hypot(other.x - bed.x, other.y - bed.y) < radius + 0.6) this.explode(other);
    }

    project(spot) {
      const sideX = spot.x - this.hero.x;
      const sideY = spot.y - this.hero.y;
      const depth = sideX * Math.cos(this.hero.angle) + sideY * Math.sin(this.hero.angle);
      const wide = -sideX * Math.sin(this.hero.angle) + sideY * Math.cos(this.hero.angle);
      const focus = this.size.height * 0.85;
      return { depth, x: this.size.width / 2 + wide / depth * focus, scale: focus / depth };
    }

    shoot() {
      this.wait = 0.17;
      this.kick = 1;
      Sound.play(260, 60, 0.09, "square", 0.08);
      const { point } = this.input;
      let best = null;
      let close = Infinity;
      for (const snail of this.snails) {
        const view = this.project(snail);
        if (view.depth < 0.2 || view.depth > close || Math.abs(view.x - point.x) > view.scale * 0.33) continue;
        const foot = 300 + view.scale * 0.5;
        if (point.y > foot + 10 || point.y < foot - view.scale * 0.85) continue;
        best = snail;
        close = view.depth;
      }
      if (!best) return;
      const view = this.project(best);
      const head = point.y < 300 + view.scale * 0.5 - view.scale * 0.42;
      best.health -= this.gun * (head ? 2 : 1);
      this.burst(point.x, point.y, 7, ["#c9f26b", "#8dd33c"]);
      if (head) this.say(point.x, point.y - 16, "Fühlerschuss", "#ffe566", 17);
      if (best.health > 0) return;
      this.score += 1;
      this.money += 15;
      this.burst(view.x, 300 + view.scale * 0.2, 16, ["#c9f26b", "#e08a4a"]);
    }

    draw(paint) {
      const { width, height } = this.size;
      const { hero } = this;
      const jolt = this.shake * 0.5;
      paint.save();
      paint.translate(between(-jolt, jolt), between(-jolt, jolt));
      paint.fillStyle = fade(paint, 0, 300, "#4ba6e8", "#cfeeff");
      paint.fillRect(-20, -20, width + 40, 325);
      const sun = ((-hero.angle * 420) % 2600 + 3900) % 2600 - 400;
      disc(paint, sun, 90, 44, "#fff2a8");
      paint.fillStyle = fade(paint, 300, height, "#7dbb52", "#3f7d2c");
      paint.fillRect(-20, 300, width + 40, 330);
      const depths = this.walls(paint, width);
      this.things(paint, depths, width);
      paint.restore();
      if (this.flash > 0) {
        paint.fillStyle = `rgba(255,214,120,${this.flash * 0.8})`;
        paint.fillRect(0, 0, width, height);
      }
      this.drawBits(paint);
      this.status(paint, width, height);
    }

    walls(paint, width) {
      const thick = 3;
      const depths = [];
      const focus = this.size.height * 0.85;
      for (let left = 0; left < width; left += thick) {
        const turn = (left - width / 2) / focus;
        const wayX = Math.cos(this.hero.angle) - Math.sin(this.hero.angle) * turn;
        const wayY = Math.sin(this.hero.angle) + Math.cos(this.hero.angle) * turn;
        let column = Math.floor(this.hero.x);
        let row = Math.floor(this.hero.y);
        const jumpX = Math.abs(1 / (wayX || 1e-6));
        const jumpY = Math.abs(1 / (wayY || 1e-6));
        let sideX = (wayX < 0 ? this.hero.x - column : column + 1 - this.hero.x) * jumpX;
        let sideY = (wayY < 0 ? this.hero.y - row : row + 1 - this.hero.y) * jumpY;
        let flat = false;
        for (let guard = 0; guard < 40; guard += 1) {
          flat = sideX > sideY;
          if (flat) {
            sideY += jumpY;
            row += Math.sign(wayY);
          } else {
            sideX += jumpX;
            column += Math.sign(wayX);
          }
          if (this.solid(column + 0.5, row + 0.5)) break;
        }
        const depth = Math.max(0.1, flat ? sideY - jumpY : sideX - jumpX);
        const spot = flat ? this.hero.x + wayX * depth : this.hero.y + wayY * depth;
        const tall = focus / depth;
        const wall = (column + row) % 5 === 0 ? this.pictures.planks : this.pictures.hedge;
        paint.drawImage(wall, Math.floor((spot - Math.floor(spot)) * 64), 0, 1, 64, left, 300 - tall * 0.62, thick, tall * 1.12);
        paint.fillStyle = `rgba(12,34,16,${clamp(depth / 17, 0, 0.5) + (flat ? 0.13 : 0)})`;
        paint.fillRect(left, 300 - tall * 0.62, thick, tall * 1.12);
        depths.push(depth);
      }
      return depths;
    }

    things(paint, depths, width) {
      const list = [
        ...this.trees.map(tree => ({ ...tree, picture: this.pictures.tree, tall: 1.5, wide: 0.96 })),
        { ...this.gnome, picture: this.pictures.gnome, tall: 0.75, wide: 0.6, gnome: true },
        ...this.beds.map(bed => ({ ...bed, picture: this.pictures.bed, tall: 0.3, wide: 0.9, bed })),
        ...this.snails.map(snail => ({ ...snail, picture: this.pictures.snail, tall: 0.78, wide: 0.78, snail }))
      ].map(thing => ({ ...thing, view: this.project(thing) })).filter(thing => thing.view.depth > 0.3).sort((left, right) => right.view.depth - left.view.depth);
      for (const thing of list) {
        const { view } = thing;
        const column = clamp(Math.floor(view.x / 3), 0, depths.length - 1);
        if (view.x < -view.scale || view.x > width + view.scale || depths[column] < view.depth) continue;
        const foot = 300 + view.scale * 0.5;
        const bob = thing.snail ? Math.sin(this.time * 7 + thing.x * 9) * view.scale * 0.02 : 0;
        paint.drawImage(thing.picture, view.x - view.scale * thing.wide / 2, foot - view.scale * thing.tall + bob, view.scale * thing.wide, view.scale * thing.tall);
        if (thing.bed && thing.state !== "leer") {
          const grow = view.scale * (0.14 + 0.36 * Math.min(1, thing.grown)) * (thing.state === "reif" ? 1 + Math.sin(this.time * 8) * 0.06 : 1);
          paint.drawImage(this.pictures.bomb, view.x - grow / 2, foot - view.scale * 0.17 - grow, grow, grow);
          const dry = thing.state === "wächst" && !thing.wet && thing.grown >= 0.5;
          if (thing.state === "reif" || dry) words(paint, dry ? "Durst!" : "Reif", view.x, foot - view.scale * 0.24 - grow, clamp(view.scale * 0.13, 12, 30), dry ? "#8fe0ff" : "#ff7a4a", { edge: "#10220c" });
        }
        if (thing.gnome) gauge(paint, view.x - view.scale * 0.25, foot - view.scale * 0.84, view.scale * 0.5, 6, this.gnome.health / 100, "#ff5a5a");
      }
    }

    status(paint, width, height) {
      const { point } = this.input;
      const gunX = mix(width * 0.62, point.x, 0.25);
      paint.save();
      paint.translate(gunX, height + this.kick * 16);
      paint.rotate((point.x - width / 2) / width * 0.5);
      box(paint, -24, -118, 48, 130, "#2f6fb0", 9);
      box(paint, -15, -178, 30, 74, "#e5e9ee", 7);
      box(paint, -7, -196, 14, 26, "#d33a2c", 4);
      words(paint, "KORN", 0, -62, 15, "#fff");
      if (this.kick > 0.55) disc(paint, 0, -208, 24, "#fff3a0");
      paint.restore();
      paint.strokeStyle = "#eaffd0";
      paint.lineWidth = 3;
      for (const [sideX, sideY] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        paint.beginPath();
        paint.moveTo(point.x + sideX * (7 + this.kick * 7), point.y + sideY * (7 + this.kick * 7));
        paint.lineTo(point.x + sideX * (19 + this.kick * 7), point.y + sideY * (19 + this.kick * 7));
        paint.stroke();
      }
      words(paint, `${count(this.money)} €`, 18, 40, 28, "#a6ff7c", { align: "left", edge: "#10220c" });
      words(paint, `Runde ${this.round}`, width / 2, 38, 24, "#fff", { edge: "#10220c" });
      words(paint, `${this.snails.length + this.waiting} Schnecken`, width / 2, 62, 17, "#ffd9c2", { edge: "#10220c" });
      words(paint, `1  Saatgut ${count(this.price("seed"))} €`, 18, 70, 16, this.money >= this.price("seed") ? "#ffe566" : "#c9d6c0", { align: "left", edge: "#10220c" });
      words(paint, `2  Korn ${count(this.price("gun"))} €`, 18, 94, 16, this.money >= this.price("gun") ? "#ffe566" : "#c9d6c0", { align: "left", edge: "#10220c" });
      const hints = { leer: "E: Bombe pflanzen, 50 €", reif: "E: ernten für 160 €, oder als Falle stehen lassen" };
      if (!this.near) return;
      const hint = hints[this.near.state] || (this.near.wet ? "Wächst …" : "E: gießen");
      words(paint, hint, width / 2, 440, 21, "#fff", { edge: "#10220c", wide: width - 30 });
    }

    bot(delta) {
      const { hero, input } = this;
      const ready = this.snails.filter(snail => this.project(snail).depth > 0.5).sort((left, right) => this.project(left).depth - this.project(right).depth);
      const target = ready[0] || this.snails[0];
      const bed = this.beds.filter(entry => entry.state === "leer" && this.money >= 50 || entry.state === "wächst" && !entry.wet).sort((left, right) => Math.hypot(left.x - hero.x, left.y - hero.y) - Math.hypot(right.x - hero.x, right.y - hero.y))[0];
      const goal = target || bed || this.gnome;
      const want = Math.atan2(goal.y - hero.y, goal.x - hero.x);
      const turn = ((want - hero.angle + Math.PI * 5) % TAU) - Math.PI;
      input.set("KeyA", turn < -0.1);
      input.set("KeyD", turn > 0.1);
      const gap = Math.hypot(goal.x - hero.x, goal.y - hero.y);
      input.set("KeyW", Math.abs(turn) < 0.5 && gap > (target ? 3.4 : 1.2));
      if (this.near && this.near.state !== "reif") input.tap("KeyE");
      const view = this.project(goal);
      const point = input.point;
      const aimX = target && view.depth > 0.5 ? clamp(view.x, 80, this.size.width - 80) : this.size.width / 2;
      const aimY = target && view.depth > 0.5 ? 300 + view.scale * 0.16 : 300;
      input.aim(mix(point.x, aimX, Math.min(1, delta * 9)), mix(point.y, aimY, Math.min(1, delta * 9)), Boolean(target) && Math.abs(view.x - point.x) < view.scale * 0.3 && view.depth > 0.5);
      if (this.money > this.price("gun") + 100) input.tap(Math.random() < 0.5 ? "Digit1" : "Digit2");
    }
  }
});
