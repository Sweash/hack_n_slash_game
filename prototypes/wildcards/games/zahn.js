// Shooting gallery in a mouth, with slowed time to mark several targets.
Games.push({
  id: "zahn",
  name: "Zwölf Uhr Zahnschmerz",
  mix: ["Red Dead Redemption", "Zahnarzt"],
  color: "#c8503f",
  ink: "#fff1e0",
  core: "Du bist der schnellste Bohrer im Wilden Westen. In einem riesigen Mund verschanzen sich Karies Banditen hinter den Backenzähnen. Jeder Schuss daneben trifft einen gesunden Zahn.",
  twist: "Mit dem Falkenauge hältst du die Zeit an, markierst bis zu sechs Banditen und ziehst einmal durch. Der Patient atmet weiter.",
  spark: "Kundenfreundlichkeit als Munition: Ein zufriedener Patient hält still, ein verletzter zappelt.",
  help: "Maus zielt, Klick schießt. Leertaste hält die Zeit an: Ziele anklicken, nochmal Leertaste feuert alles ab.",
  touch: [["Space", "Falkenauge"]],

  Play: class extends Play {
    start() {
      this.teeth = [];
      for (const row of ["oben", "unten"]) for (let number = 0; number < 8; number += 1) this.teeth.push({ row, number, health: 4, flash: 0 });
      this.bandits = [];
      this.wait = 0.5;
      this.eye = 1;
      this.slow = false;
      this.marks = [];
      this.pain = 0.12;
      this.shots = 6;
      this.reload = 0;
      this.volley = 0;
      this.streak = 0;
      this.jaw = 0;
      this.holes = [];
      this.input.aim(this.size.width / 2, 300);
    }

    spot(tooth) {
      const { width } = this.size;
      const wide = Math.min(width * 0.86, 820);
      const share = (tooth.number + 0.5) / 8;
      const arch = Math.sin(share * Math.PI);
      const size = wide / 8;
      const open = 92 + this.jaw * 24;
      const shift = this.jolt || 0;
      return { x: width / 2 - wide / 2 + share * wide + shift, y: tooth.row === "oben" ? 300 - open - 62 - arch * 34 : 300 + open + 62 + arch * 38, size, tall: 92 + arch * 20 };
    }

    place(bandit) {
      const spot = this.spot(bandit.tooth);
      const side = bandit.tooth.row === "oben" ? 1 : -1;
      const out = Math.sin(clamp(bandit.out, 0, 1) * Math.PI / 2);
      return { x: spot.x + Math.sin(this.time * bandit.sway + bandit.seed) * 9, y: spot.y + side * (spot.tall * 0.3 + out * 56) };
    }

    step(delta) {
      const { input } = this;
      const pace = this.slow ? 0.09 : 1;
      const turn = delta * pace;
      this.clock = (this.clock || 0) + turn;
      this.jaw = Math.sin(this.clock * (0.9 + this.pain * 3)) * (0.5 + this.pain);
      this.jolt = Math.sin(this.clock * 11) * this.pain * 30;
      this.pain = Math.max(0, this.pain - turn * 0.018);
      this.eye = clamp(this.eye + (this.slow ? -delta / 4.5 : delta / 24), 0, 1);
      if (this.reload > 0 && (this.reload -= turn) <= 0) this.shots = 6;
      if (input.hit("Space")) this.slow ? this.release() : this.eye > 0.3 && (this.slow = true);
      if (this.slow && this.eye <= 0) this.release();
      if (this.volley > 0) this.fireMarks(delta);
      else if (input.point.hit) this.slow ? this.mark() : this.shoot(input.point);
      this.spawn(turn);
      for (const bandit of this.bandits) this.act(bandit, turn);
      this.bandits = this.bandits.filter(bandit => bandit.health > 0 && bandit.tooth.health > 0);
      for (const tooth of this.teeth) tooth.flash = Math.max(0, tooth.flash - delta * 3);
      const lost = this.teeth.filter(tooth => tooth.health <= 0).length;
      if (lost >= 7) this.end("Der Patient wünscht jetzt ein Gebiss", "Banditen gezogen");
    }

    spawn(delta) {
      this.wait -= delta;
      if (this.wait > 0) return;
      this.wait = Math.max(0.11, 0.75 * Math.pow(0.988, this.score) + 0.08);
      const free = this.teeth.filter(tooth => tooth.health > 0 && !this.bandits.some(bandit => bandit.tooth === tooth));
      if (!free.length) return;
      const big = this.score > 12 && Math.random() < 0.13;
      this.bandits.push({ tooth: pickOne(free), out: 0, health: big ? 3 : 1, big, drill: 0, sway: between(1, 3), seed: Math.random() * 9 });
    }

    act(bandit, delta) {
      bandit.out = Math.min(1, bandit.out + delta * 2.6);
      bandit.drill += delta;
      const patience = Math.max(1.5, 3.9 - this.score * 0.012);
      if (bandit.drill < patience) return;
      bandit.drill = patience * 0.35;
      this.wound(bandit.tooth, 1);
    }

    wound(tooth, amount) {
      tooth.health -= amount;
      tooth.flash = 1;
      this.pain = Math.min(1, this.pain + 0.12);
      this.streak = 0;
      const spot = this.spot(tooth);
      this.burst(spot.x, spot.y, 9, ["#fff", "#ffe3a8"]);
      if (tooth.health > 0) return;
      this.say(spot.x, spot.y, "Zahn weg!", "#ffd8b0", 28);
      this.shake = 12;
      Sound.play(200, 50, 0.35, "sawtooth", 0.13);
    }

    target(point) {
      return this.bandits.find(bandit => {
        const spot = this.place(bandit);
        return Math.hypot(spot.x - point.x, (spot.y - point.y) * 0.85) < (bandit.big ? 44 : 33);
      });
    }

    mark() {
      const bandit = this.target(this.input.point);
      if (!bandit || this.marks.length >= 6) return;
      this.marks.push(bandit);
      Sound.play(1000, 1300, 0.07, "sine");
    }

    release() {
      this.slow = false;
      this.volley = this.marks.length ? 0.01 : 0;
    }

    fireMarks(delta) {
      this.volley -= delta;
      if (this.volley > 0) return;
      const bandit = this.marks.shift();
      if (bandit && bandit.health > 0) this.hit(bandit, 3, this.place(bandit));
      this.volley = this.marks.length ? 0.09 : 0;
    }

    shoot(point) {
      if (this.reload > 0) return;
      this.shots -= 1;
      this.recoil = 1;
      if (this.shots <= 0) this.reload = 0.8;
      Sound.play(330, 50, 0.13, "square", 0.11);
      const bandit = this.target(point);
      if (bandit) {
        this.hit(bandit, 1, point);
        return;
      }
      const tooth = this.teeth.find(entry => {
        const spot = this.spot(entry);
        return entry.health > 0 && Math.abs(spot.x - point.x) < spot.size * 0.45 && Math.abs(spot.y - point.y) < spot.tall * 0.55;
      });
      if (!tooth) {
        this.holes.push([point.x, point.y]);
        this.holes = this.holes.slice(-14);
        this.pain = Math.min(1, this.pain + 0.03);
        return;
      }
      this.say(point.x, point.y - 20, "AUA! Gesunder Zahn!", "#ffb09a", 22);
      this.wound(tooth, 1);
    }

    hit(bandit, power, point) {
      bandit.health -= power;
      this.burst(point.x, point.y, 16, ["#5b8f2f", "#2f4a1c", "#c7e36a"]);
      if (bandit.health > 0) return;
      this.score += 1;
      this.streak += 1;
      this.eye = Math.min(1, this.eye + 0.05);
      if (this.streak % 5 === 0) this.say(point.x, point.y - 30, `${this.streak} in Serie, Zunge runter!`, "#ffe27a", 24);
      Sound.play(700, 1500, 0.1, "triangle", 0.08);
    }

    draw(paint) {
      const { width, height } = this.size;
      const jolt = this.shake * 0.5;
      paint.save();
      paint.translate(between(-jolt, jolt), between(-jolt, jolt));
      paint.fillStyle = fade(paint, 0, height, "#f0a46e", "#d8714b");
      paint.fillRect(-20, -20, width + 40, height + 40);
      const wide = Math.min(width * 0.49, 480);
      const open = 210 + this.jaw * 24;
      disc(paint, width / 2, 300, wide + 30, "#a8322e", open + 62);
      disc(paint, width / 2, 300, wide + 4, "#e0726a", open + 40);
      disc(paint, width / 2, 300, wide - 24, "#4a0f16", open + 8);
      disc(paint, width / 2, 290, wide * 0.55, "#24050b", open * 0.52);
      box(paint, width / 2 - 15, 130 - this.jaw * 14, 30, 78, "#c9524f", 15);
      disc(paint, width / 2, 210 - this.jaw * 14, 23, "#d9625c");
      disc(paint, width / 2, 470 + this.jaw * 10, wide * 0.6, "#d9556a", 80);
      disc(paint, width / 2, 458 + this.jaw * 10, wide * 0.5, "#ee7285", 58);
      box(paint, width / 2 - 3, 420, 6, 90, "#c94560", 3);
      for (const bandit of this.bandits) this.drawBandit(paint, bandit);
      for (const tooth of this.teeth) this.drawTooth(paint, tooth);
      for (const [left, top] of this.holes) disc(paint, left, top, 5, "rgba(40,4,8,.75)");
      paint.restore();
      if (this.slow) {
        paint.fillStyle = "rgba(190,110,20,.36)";
        paint.fillRect(0, 0, width, height);
      }
      for (const bandit of this.marks) {
        const spot = this.place(bandit);
        words(paint, "✕", spot.x, spot.y + 15, 46, "#ff2a1f", { edge: "#3a0505" });
      }
      this.drawBits(paint);
      this.status(paint, width, height);
    }

    drawTooth(paint, tooth) {
      const spot = this.spot(tooth);
      const side = tooth.row === "oben" ? 1 : -1;
      disc(paint, spot.x, spot.y - side * spot.tall * 0.48, spot.size * 0.56, "#e0726a", 31);
      if (tooth.health <= 0) {
        disc(paint, spot.x, spot.y - side * spot.tall * 0.36, spot.size * 0.3, "#7c1f26", 13);
        return;
      }
      const wide = spot.size * 0.88;
      paint.save();
      paint.translate(spot.x, spot.y);
      paint.scale(1, side);
      box(paint, -wide / 2, -spot.tall / 2, wide, spot.tall, tooth.flash > 0.4 ? "#ff8d7a" : ["#b58d4a", "#d9bb7c", "#efdfb5", "#fffaf0"][tooth.health - 1], [14, 14, 24, 24]);
      box(paint, -wide / 2 + 6, -spot.tall / 2 + 8, wide * 0.17, spot.tall * 0.66, "rgba(255,255,255,.75)", 8);
      paint.restore();
      paint.strokeStyle = "#5a3620";
      paint.lineWidth = 3;
      for (let crack = tooth.health; crack < 4; crack += 1) {
        const left = spot.x + (crack - 2.4) * wide * 0.24;
        paint.beginPath();
        paint.moveTo(left, spot.y - 22);
        paint.lineTo(left + 8, spot.y - 4);
        paint.lineTo(left - 4, spot.y + 9);
        paint.lineTo(left + 6, spot.y + 26);
        paint.stroke();
      }
    }

    drawBandit(paint, bandit) {
      const spot = this.place(bandit);
      const size = bandit.big ? 1.4 : 1;
      paint.save();
      paint.translate(spot.x, spot.y);
      paint.scale(size, size);
      if (bandit.drill > 2) paint.translate(between(-2, 2), 0);
      disc(paint, 0, 4, 27, "#3f5f22", 25);
      disc(paint, -2, 1, 23, "#7fae37", 21);
      disc(paint, -8, -2, 6.5, "#fff");
      disc(paint, 9, -2, 6.5, "#fff");
      disc(paint, -7, -1, 3, "#111");
      disc(paint, 10, -1, 3, "#111");
      shape(paint, [[-22, 7], [22, 7], [0, 29]], bandit.big ? "#2a2a33" : "#d5342b");
      disc(paint, 0, -17, 32, "#6a3b1a", 7);
      box(paint, -17, -42, 34, 26, "#8a5227", [12, 12, 3, 3]);
      box(paint, -17, -23, 34, 6, "#2f180a");
      paint.restore();
    }

    status(paint, width, height) {
      const { point } = this.input;
      const lost = this.teeth.filter(tooth => tooth.health <= 0).length;
      this.recoil = Math.max(0, (this.recoil || 0) - 0.07);
      paint.save();
      paint.translate(mix(width * 0.7, point.x, 0.4), height + 32 + this.recoil * 24);
      paint.rotate((point.x - width * 0.7) / width * 0.6 - this.recoil * 0.12);
      box(paint, -11, -182, 22, 100, "#b9c4cf", 5);
      shape(paint, [[-7, -182], [7, -182], [0, -214]], "#e9f1f6");
      box(paint, -25, -102, 50, 46, "#8795a3", 11);
      for (let round = 0; round < 6; round += 1) disc(paint, -15 + round % 3 * 15, -91 + Math.floor(round / 3) * 20, 5, round < this.shots ? "#ffd766" : "#37414b");
      box(paint, -17, -60, 34, 92, "#7a4420", 11);
      paint.restore();
      paint.strokeStyle = this.slow ? "#ff3a1f" : "#fff";
      paint.lineWidth = 3;
      paint.beginPath();
      paint.arc(point.x, point.y, 17, 0, TAU);
      paint.moveTo(point.x - 25, point.y);
      paint.lineTo(point.x + 25, point.y);
      paint.moveTo(point.x, point.y - 25);
      paint.lineTo(point.x, point.y + 25);
      paint.stroke();
      words(paint, `${this.score} gezogen`, 18, 40, 27, "#fff", { align: "left", edge: "#4a140d" });
      words(paint, `Zähne verloren: ${lost} von 7`, 18, 66, 17, "#ffe3c4", { align: "left", edge: "#4a140d" });
      words(paint, "Falkenauge", width - 18, 34, 17, "#ffe27a", { align: "right", edge: "#4a140d" });
      gauge(paint, width - 168, 44, 150, 11, this.eye, this.slow ? "#ff4a2a" : "#ffc52e");
      if (this.reload > 0) words(paint, "Nachladen", width / 2, 556, 23, "#fff", { edge: "#4a140d" });
      if (this.slow) words(paint, `Markiert: ${this.marks.length} von 6`, width / 2, 42, 28, "#ffe27a", { edge: "#4a140d" });
    }

    bot(delta) {
      const { input } = this;
      this.think = (this.think || 0) - delta;
      const open = this.bandits.filter(bandit => bandit.out > 0.7 && !this.marks.includes(bandit)).sort((left, right) => right.drill - left.drill);
      const goal = open[0];
      if (!this.slow && this.eye >= 0.95 && open.length > 3) input.tap("Space");
      if (this.slow && (!goal || this.marks.length >= 6)) input.tap("Space");
      if (!goal) {
        input.aim(input.point.x, input.point.y, false);
        return;
      }
      const spot = this.place(goal);
      const near = Math.hypot(spot.x - input.point.x, spot.y - input.point.y) < 12;
      input.aim(mix(input.point.x, spot.x, Math.min(1, delta * 11)), mix(input.point.y, spot.y, Math.min(1, delta * 11)), near && this.think <= 0);
      if (near && this.think <= 0) this.think = 0.16;
    }
  }
});
