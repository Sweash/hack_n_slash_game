// Switching points so that vikings reach the right end of the world.
Games.push({
  id: "bahn",
  name: "Ragnarök hat Verspätung",
  mix: ["Valheim", "Deutsche Bahn"],
  color: "#b3222b",
  ink: "#fff4e0",
  core: "Der Weltuntergang läuft, aber die Wikinger reisen mit dem Zug an. Du stellst die Weichen, damit jedes Drachenboot auf Schienen in seiner Welt ankommt. Nur richtig gelieferte Krieger halten unten die Riesen auf.",
  twist: "Unten tobt die Schlacht ohne dich. Du siehst, welcher Nachschub fehlt, und hast nur sieben Weichen und zu viele Züge.",
  spark: "Ein Massenkampf, den man im Stellwerk gewinnt. Der Held ist der Fahrplan.",
  help: "Weichen anklicken oder mit 1 bis 7 umstellen. Die Farbe am Zug zeigt den Zielbahnhof.",
  touch: [],

  Play: class extends Play {
    start() {
      this.switches = Array.from({ length: 7 }, (unused, number) => number % 2);
      this.trains = [];
      this.army = Array.from({ length: 22 }, () => this.warrior());
      this.giants = [];
      this.wait = 0.5;
      this.giantWait = 2;
      this.gate = 100;
      this.late = 0;
      this.pops = [];
      this.flip = Array(7).fill(0);
      this.stations = [["Walhall", "#ffd23a"], ["Hel", "#b06bff"], ["Midgard", "#5fd06a"], ["Bielefeld", "#f4f4f4"], ["Asgard", "#55c8ff"], ["Wanne", "#ff8a2a"], ["Jötunheim", "#8fb0c9"], ["Schweden", "#ff5a78"]];
    }

    warrior() {
      return { x: between(70, 190), y: between(0, 1), health: 3, seed: Math.random() * 9, wait: Math.random() };
    }

    // Tree with three levels. Point of a node: level 0 to 3, number within the level.
    node(level, number) {
      const { width } = this.size;
      const rows = Math.pow(2, level);
      return { x: width * (0.12 + level * 0.235), y: 76 + (number + 0.5) / rows * 310 };
    }

    step(delta) {
      const { input } = this;
      for (let number = 0; number < 7; number += 1) {
        this.flip[number] = Math.max(0, this.flip[number] - delta * 5);
        const spot = this.switchSpot(number);
        const near = input.point.hit && Math.hypot(input.point.x - spot.x, input.point.y - spot.y) < 30;
        if (!near && !input.hit(`Digit${number + 1}`)) continue;
        this.switches[number] = 1 - this.switches[number];
        this.flip[number] = 1;
        Sound.play(260, 150, 0.09, "square", 0.1);
      }
      this.wait -= delta;
      if (this.wait <= 0) {
        this.wait = Math.max(0.85, 3.1 * Math.pow(0.991, this.time));
        this.trains.push({ goal: Math.floor(Math.random() * 8), level: -1, number: 0, share: 0, men: 5 + Math.floor(this.time / 13), speed: 0.55 + this.time * 0.0016, wagon: Math.random() < 0.2 });
      }
      for (const train of this.trains) this.drive(train, delta);
      this.trains = this.trains.filter(train => !train.gone);
      for (const pop of this.pops) pop.left -= delta;
      this.pops = this.pops.filter(pop => pop.left > 0);
      this.battle(delta);
      if (this.gate <= 0) this.end("Ragnarök beginnt, Anschluss wurde nicht erreicht", "Riesen gefällt");
    }

    switchSpot(number) {
      const level = number < 1 ? 0 : number < 3 ? 1 : 2;
      return this.node(level, number - (Math.pow(2, level) - 1));
    }

    drive(train, delta) {
      train.share += train.speed * delta;
      if (train.share < 1) return;
      train.share -= 1;
      train.level += 1;
      if (train.level < 3) {
        const number = Math.pow(2, train.level) - 1 + train.number;
        train.number = train.number * 2 + this.switches[number];
        return;
      }
      train.gone = true;
      const spot = this.node(3, train.number);
      const right = train.number === train.goal;
      this.pops.push({ ...spot, left: 0.6, right });
      if (right) {
        for (let number = 0; number < train.men && this.army.length < 420; number += 1) this.army.push(this.warrior());
        this.say(spot.x - 20, spot.y, `+${train.men} Krieger`, "#fff27a", 21);
        Sound.play(440, 900, 0.18);
        return;
      }
      this.late += 1;
      this.say(spot.x - 46, spot.y, pickOne(["Falscher Bahnhof!", "Ersatzverkehr!", "Halt entfällt!", "Personen im Fjord"]), "#ff8a7a", 20);
      Sound.play(200, 90, 0.25, "sawtooth", 0.09);
    }

    battle(delta) {
      const { width } = this.size;
      this.giantWait -= delta;
      if (this.giantWait <= 0) {
        this.giantWait = Math.max(0.35, 2.7 * Math.pow(0.989, this.time));
        const big = this.time > 25 && Math.random() < 0.13;
        const health = (big ? 90 : 15) * (1 + this.time / 65);
        this.giants.push({ x: width + 30, y: between(0, 1), health, top: health, big, speed: big ? 12 : between(20, 33), seed: Math.random() * 9, wait: 1 });
      }
      for (const man of this.army) {
        man.wait -= delta;
        let goal = null;
        let gap = Infinity;
        for (const giant of this.giants) {
          const apart = Math.abs(giant.x - man.x) + Math.abs(giant.y - man.y) * 55;
          if (apart >= gap) continue;
          goal = giant;
          gap = apart;
        }
        if (!goal || goal.x > width * 0.9) {
          man.x += clamp(width * 0.34 + Math.sin(man.seed * 7) * 90 - man.x, -36 * delta, 36 * delta);
          man.y += (man.seed * 7.3 % 1 - man.y) * delta;
          continue;
        }
        const room = goal.big ? 36 : 19;
        if (gap > room) {
          man.x += Math.sign(goal.x - man.x) * 56 * delta;
          man.y = clamp(man.y + clamp(goal.y - man.y, -delta * 0.7, delta * 0.7), 0, 1);
        } else if (man.wait <= 0) {
          man.wait = 0.6;
          goal.health -= 1.3;
        }
      }
      for (const giant of this.giants) {
        giant.wait -= delta;
        const foes = this.army.filter(man => Math.abs(man.x - giant.x) + Math.abs(man.y - giant.y) * 55 < (giant.big ? 47 : 25));
        if (foes.length) {
          if (giant.wait <= 0) {
            giant.wait = giant.big ? 1.1 : 0.8;
            giant.hit = 1;
            for (const man of foes.slice(0, giant.big ? 7 : 1)) man.health -= 2;
          }
        } else giant.x -= giant.speed * delta;
        giant.hit = Math.max(0, (giant.hit || 0) - delta * 3);
        if (giant.x < 52) {
          this.gate -= giant.big ? 25 : 8;
          giant.health = 0;
          giant.lost = true;
          this.shake = 11;
          Sound.play(90, 30, 0.35, "square", 0.16);
        }
        if (giant.health > 0 || giant.lost) continue;
        this.score += 1;
        this.burst(giant.x, 530, giant.big ? 30 : 9, ["#a9d8ff", "#fff", "#5d87ad"]);
      }
      this.giants = this.giants.filter(giant => giant.health > 0);
      this.army = this.army.filter(man => man.health > 0);
    }

    draw(paint) {
      const { width, height } = this.size;
      paint.fillStyle = fade(paint, 0, 430, "#1c2b46", "#3f5a73", "#8aa0a0");
      paint.fillRect(0, 0, width, 440);
      for (let ribbon = 0; ribbon < 3; ribbon += 1) {
        paint.strokeStyle = ["rgba(90,255,190,.20)", "rgba(120,190,255,.18)", "rgba(200,130,255,.15)"][ribbon];
        paint.lineWidth = 34;
        paint.beginPath();
        for (let left = -20; left <= width + 20; left += 30) paint.lineTo(left, 75 + ribbon * 34 + Math.sin(left * 0.008 + this.time * 0.4 + ribbon) * 30);
        paint.stroke();
      }
      for (let hill = 0; hill < 8; hill += 1) {
        const left = hill * width / 7;
        shape(paint, [[left - 130, 430], [left, 235 + hill * 47 % 90], [left + 130, 430]], "#2f4558");
        shape(paint, [[left - 27, 275 + hill * 47 % 90], [left, 235 + hill * 47 % 90], [left + 27, 275 + hill * 47 % 90]], "#e7f0f5");
      }
      const jolt = this.shake * 0.5;
      paint.save();
      paint.translate(between(-jolt, jolt), between(-jolt, jolt));
      this.field(paint, width, height);
      this.tracks(paint, width);
      for (const train of this.trains) this.drawTrain(paint, train);
      for (let number = 0; number < 7; number += 1) this.drawSwitch(paint, number);
      paint.restore();
      this.drawBits(paint);
      box(paint, 0, 0, width, 50, "#11246b");
      words(paint, `${this.score} Riesen gefällt`, 15, 32, 21, "#fff", { align: "left" });
      words(paint, `Heute ca. ${this.late * 5} Min. später`, width * 0.54, 32, 18, "#ffe36a", { wide: width * 0.26 });
      words(paint, `${this.army.length} Krieger`, width - 15, 32, 21, "#fff", { align: "right" });
    }

    line(paint, from, to) {
      const middle = (from.x + to.x) / 2;
      paint.beginPath();
      paint.moveTo(from.x, from.y);
      paint.bezierCurveTo(middle, from.y, middle, to.y, to.x, to.y);
      paint.stroke();
    }

    tracks(paint, width) {
      const begin = { x: -20, y: this.node(0, 0).y };
      const parts = [[begin, this.node(0, 0), true]];
      for (let level = 0; level < 3; level += 1) for (let number = 0; number < Math.pow(2, level); number += 1) for (const way of [0, 1]) parts.push([this.node(level, number), this.node(level + 1, number * 2 + way), this.switches[Math.pow(2, level) - 1 + number] === way]);
      for (const [color, thick, dash] of [["#17202b", 21, []], ["#7a5230", 15, [4, 8]], ["#cfd8df", 9, []], ["#3b4148", 5, []]]) {
        paint.strokeStyle = color;
        paint.lineWidth = thick;
        paint.setLineDash(dash);
        for (const [from, to] of parts) this.line(paint, from, to);
      }
      paint.setLineDash([]);
      paint.strokeStyle = "#ffe36a";
      paint.lineWidth = 3.5;
      for (const [from, to, open] of parts) if (open) this.line(paint, from, to);
      this.stations.forEach(([name, tone], number) => {
        const spot = this.node(3, number);
        const room = width - spot.x - 8;
        box(paint, spot.x - 7, spot.y - 17, room + 7, 34, "#11246b", 6);
        box(paint, spot.x - 7, spot.y - 17, 12, 34, tone, [6, 0, 0, 6]);
        words(paint, name, spot.x + 13, spot.y + 7, 18, "#fff", { align: "left", wide: room - 18 });
      });
      for (const pop of this.pops) {
        paint.strokeStyle = pop.right ? "#8dff7a" : "#ff5a4a";
        paint.lineWidth = 6 * pop.left / 0.6;
        paint.strokeRect(pop.x - 12, pop.y - 22, width - pop.x + 2, 44);
      }
    }

    spot(train) {
      const from = train.level < 0 ? { x: -60, y: this.node(0, 0).y } : this.node(train.level, train.level === 0 ? 0 : Math.floor(train.number / 2));
      const to = train.level < 0 ? this.node(0, 0) : this.node(train.level + 1, train.number);
      const start = train.level < 0 ? from : this.node(train.level, Math.floor(train.number / 2));
      const middle = (start.x + to.x) / 2;
      const { share } = train;
      const rest = 1 - share;
      const along = (first, second, third, fourth) => rest * rest * rest * first + 3 * rest * rest * share * second + 3 * rest * share * share * third + share * share * share * fourth;
      return { x: along(start.x, middle, middle, to.x), y: along(start.y, start.y, to.y, to.y) };
    }

    drawTrain(paint, train) {
      const spot = this.spot(train);
      const [name, tone] = this.stations[train.goal];
      paint.save();
      paint.translate(spot.x, spot.y);
      shape(paint, [[-37, -7], [37, -7], [26, 12], [-27, 12]], "#6b3d1c");
      box(paint, -35, -9, 70, 5, "#a8692f", 2);
      paint.strokeStyle = "#6b3d1c";
      paint.lineWidth = 8;
      paint.beginPath();
      paint.moveTo(31, -3);
      paint.quadraticCurveTo(49, -11, 41, -31);
      paint.stroke();
      shape(paint, [[35, -40], [58, -32], [38, -25]], "#c8402c");
      disc(paint, 44, -34, 2, "#fff");
      for (let man = 0; man < 4; man += 1) {
        disc(paint, -24 + man * 14, -14, 6, "#f0c39a");
        box(paint, -30 + man * 14, -22, 12, 6, "#aab4bd", 3);
      }
      box(paint, -3, -53, 4, 42, "#4a2a12");
      box(paint, -25, -55, 48, 27, tone, 4);
      words(paint, name.slice(0, 5), -1, -36, 15, "#1a1420", { wide: 42 });
      for (const wheel of [-18, 0, 18]) disc(paint, wheel, 13, 5, "#1b1f26");
      paint.restore();
    }

    drawSwitch(paint, number) {
      const spot = this.switchSpot(number);
      const turn = this.switches[number] ? 0.55 : -0.55;
      disc(paint, spot.x, spot.y, 21 + this.flip[number] * 6, "#0f1a2b");
      disc(paint, spot.x, spot.y, 17, "#ffe36a");
      paint.save();
      paint.translate(spot.x, spot.y);
      paint.rotate(turn);
      shape(paint, [[-9, -4], [3, -4], [3, -9], [14, 0], [3, 9], [3, 4], [-9, 4]], "#8a1620");
      paint.restore();
      words(paint, String(number + 1), spot.x - 21, spot.y - 15, 16, "#fff", { edge: "#0f1a2b" });
    }

    field(paint, width, height) {
      box(paint, -20, 408, width + 40, height - 388, "#dfeaf0");
      box(paint, -20, 408, width + 40, 9, "#fff");
      for (let patch = 0; patch < 40; patch += 1) disc(paint, patch * 131 % width, 435 + patch * 47 % 150, 21, "rgba(150,180,200,.32)", 5);
      const list = [...this.army.map(man => ({ ...man, man: true })), ...this.giants].sort((left, right) => left.y - right.y);
      for (const thing of list) {
        const top = 462 + thing.y * 118;
        thing.man ? this.drawMan(paint, thing, top) : this.drawGiant(paint, thing, top);
      }
      box(paint, 0, 424, 30, 176, "#5b3518");
      for (let post = 0; post < 7; post += 1) shape(paint, [[0, 424 + post * 26], [38, 430 + post * 26], [38, 446 + post * 26], [0, 448 + post * 26]], post % 2 ? "#7a4a24" : "#8d5a2e");
      gauge(paint, 46, 430, 120, 11, this.gate / 100, this.gate < 40 ? "#ff4a3a" : "#5fd06a");
      words(paint, "Tor", 176, 441, 16, "#33414f", { align: "left" });
    }

    drawMan(paint, man, top) {
      const jump = Math.abs(Math.sin(this.time * 8 + man.seed)) * 3;
      paint.fillStyle = "rgba(60,80,100,.3)";
      paint.fillRect(man.x - 7, top, 14, 3);
      paint.fillStyle = man.seed > 6 ? "#b3222b" : man.seed > 3 ? "#2f6fb5" : "#4f8a3a";
      paint.fillRect(man.x - 5, top - 14 - jump, 11, 14);
      paint.fillStyle = "#f0c39a";
      paint.fillRect(man.x - 4, top - 21 - jump, 9, 8);
      paint.fillStyle = "#e0912f";
      paint.fillRect(man.x - 4, top - 16 - jump, 9, 5);
      paint.fillStyle = "#98a4ae";
      paint.fillRect(man.x - 5, top - 25 - jump, 11, 5);
      paint.fillRect(man.x + 7, top - 21 - jump, 2.5, 17);
    }

    drawGiant(paint, giant, top) {
      paint.save();
      paint.translate(giant.x, top - Math.abs(Math.sin(this.time * 4 + giant.seed)) * 3);
      const size = giant.big ? 2.5 : 1.2;
      paint.scale(size, size);
      disc(paint, 0, 2, 16, "rgba(60,80,100,.35)", 4);
      box(paint, -10, -12, 8, 13, "#48688a", 3);
      box(paint, 2, -12, 8, 13, "#48688a", 3);
      box(paint, -14, -36, 28, 27, "#6f9cc4", 9);
      box(paint, -14, -16, 28, 7, "#6b4526", 2);
      disc(paint, 0, -41, 11, "#8fbbe0");
      shape(paint, [[-10, -38], [10, -38], [0, -19]], "#e9f5ff");
      disc(paint, -4, -43, 1.9, "#c00");
      disc(paint, 3, -43, 1.9, "#c00");
      paint.translate(-14, -28);
      paint.rotate(-0.5 - giant.hit * 1.4);
      box(paint, -4, -31, 7, 35, "#6b4526", 3);
      box(paint, -7, -37, 13, 15, "#8a96a0", 4);
      paint.restore();
      if (giant.big) gauge(paint, giant.x - 32, top - 138, 64, 6, giant.health / giant.top, "#ff4a3a");
    }

    bot(delta) {
      this.think = (this.think || 0) - delta;
      if (this.think > 0) return;
      this.think = 0.1;
      for (const train of [...this.trains].sort((left, right) => right.share - left.share)) {
        if (train.level >= 2 || train.share < 0.5) continue;
        const level = train.level + 1;
        const number = Math.pow(2, level) - 1 + train.number;
        const want = Math.floor(train.goal / Math.pow(2, 2 - level)) % 2;
        if (this.switches[number] === want || Math.random() < 0.05) continue;
        this.input.tap(`Digit${number + 1}`);
        return;
      }
    }
  }
});
