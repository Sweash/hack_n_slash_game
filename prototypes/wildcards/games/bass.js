// Herding a dancing crowd with light and throwing it with the drop.
Games.push({
  id: "bass",
  name: "Der Bass und die Herde",
  mix: ["Technofestival", "Schäfer Simulator"],
  color: "#e0117b",
  ink: "#fff",
  core: "Du bist DJ und hast keine Waffe, nur ein tanzendes Publikum. Es folgt deinem Lichtkegel wie Schafe. Beim Drop fliegt es auseinander und räumt das Ordnungsamt ab, das dir den Stecker ziehen will.",
  twist: "Je länger du den Drop hinauszögerst, desto gewaltiger wird er. Zögerst du zu lange, langweilt sich die Menge und geht Bratwurst kaufen.",
  spark: "Umgerempelte Beamte ziehen die Warnweste aus und tanzen mit. Die Masse am Ende ist deine, nicht die des Gegners.",
  help: "Maus bewegt den Lichtkegel, die Menge folgt. Maustaste oder Leertaste halten baut Spannung auf, loslassen ist der Drop.",
  touch: [["Space", "Drop halten"]],

  Play: class extends Play {
    start() {
      const { width } = this.size;
      this.crowd = [];
      this.officers = [];
      this.power = 100;
      this.build = 0;
      this.waves = [];
      this.wait = 2;
      this.beat = 0;
      this.drops = 0;
      this.input.aim(width / 2, 360);
      for (let number = 0; number < 110; number += 1) this.join(width / 2 + between(-170, 170), between(280, 470));
    }

    join(left, top) {
      if (this.crowd.length >= 620) {
        this.extra = (this.extra || 0) + 1;
        return;
      }
      this.crowd.push({ x: left, y: top, moveX: 0, moveY: 0, tone: pickOne(["#ff4fa0", "#3df5ff", "#fff04a", "#8dff5a", "#b57bff", "#ff8a3d"]), skin: pickOne(["#f6c9a2", "#c98d5f", "#8a5636", "#ffe0c2"]), seed: Math.random() * TAU, air: 0 });
    }

    plug() {
      return { x: this.size.width / 2, y: 148 };
    }

    step(delta) {
      const { input } = this;
      this.beat += delta * (2.1 + this.build * 1.1);
      const kick = Math.floor(this.beat);
      if (kick !== this.lastKick) {
        this.lastKick = kick;
        Sound.play(130, 36, 0.17, "sine", 0.22);
      }
      const holding = input.point.down || input.held("Space");
      if (holding) this.build += delta / 2.4;
      else if (this.build > 0.12) this.drop();
      else this.build = 0;
      if (this.build > 1.45) {
        const bored = this.crowd.splice(0, Math.ceil(this.crowd.length * 0.18));
        this.say(this.size.width / 2, 300, `${bored.length} holen sich Bratwurst`, "#ffc46a", 28);
        this.build = 0;
        input.set("Space", false);
        input.point.down = false;
      }
      this.arrive(delta);
      this.dance(delta);
      this.march(delta);
      for (const wave of this.waves) wave.left -= delta;
      this.waves = this.waves.filter(wave => wave.left > 0);
      if (this.power <= 0) this.end("Stecker gezogen, Nachtruhe ab 22 Uhr", "Beamte zum Tanzen gebracht");
      if (!this.crowd.length) this.end("Alle stehen beim Bratwurststand", "Beamte zum Tanzen gebracht");
    }

    drop() {
      const { point } = this.input;
      const force = Math.min(1, this.build);
      const radius = 110 + force * 250;
      this.build = 0;
      this.drops += 1;
      this.shake = 5 + force * 15;
      this.waves.push({ x: point.x, y: point.y, radius, left: 0.55, life: 0.55 });
      Sound.play(90, 22, 0.5, "square", 0.2);
      for (const fan of this.crowd) {
        const gapX = fan.x - point.x;
        const gapY = fan.y - point.y;
        const gap = Math.hypot(gapX, gapY) || 1;
        if (gap > radius) continue;
        const speed = (330 + force * 620) * (1 - gap / radius * 0.55);
        fan.moveX = gapX / gap * speed + between(-50, 50);
        fan.moveY = gapY / gap * speed + between(-50, 50);
        fan.air = 0.35 + force * 0.5;
      }
      if (force > 0.85) this.say(point.x, point.y - 40, "DROP!", "#fff", 60);
    }

    arrive(delta) {
      this.wait -= delta;
      if (this.wait > 0) return;
      this.wait = Math.max(0.1, 1.45 * Math.pow(0.987, this.time));
      const { width } = this.size;
      const side = Math.random();
      const spot = side < 0.38 ? { x: -20, y: between(210, 560) } : side < 0.76 ? { x: width + 20, y: between(210, 560) } : { x: between(30, width - 30), y: 625 };
      const chief = this.time > 30 && Math.random() < 0.09;
      const health = (chief ? 9 : 1.5) * (1 + this.time / 70);
      this.officers.push({ ...spot, health, top: health, chief, speed: between(34, 50) + this.time * 0.1, seed: Math.random() * 9, hurt: 0 });
    }

    dance(delta) {
      const { point } = this.input;
      const { width } = this.size;
      const cells = new Map();
      for (const fan of this.crowd) {
        const key = Math.floor(fan.x / 20) * 1000 + Math.floor(fan.y / 20);
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(fan);
      }
      const spread = Math.sqrt(this.crowd.length) * 7.5 * (1 - Math.min(1, this.build) * 0.45);
      for (const fan of this.crowd) {
        fan.air = Math.max(0, fan.air - delta);
        if (!fan.air) {
          const gapX = point.x - fan.x;
          const gapY = Math.max(195, point.y) - fan.y;
          const gap = Math.hypot(gapX, gapY) || 1;
          const pull = gap > spread ? Math.min(210, (gap - spread) * 2.6 + 30) : 0;
          fan.moveX = mix(fan.moveX, gapX / gap * pull, Math.min(1, delta * 5));
          fan.moveY = mix(fan.moveY, gapY / gap * pull, Math.min(1, delta * 5));
          const column = Math.floor(fan.x / 20);
          const row = Math.floor(fan.y / 20);
          for (let side = -1; side <= 1; side += 1) for (let lift = -1; lift <= 1; lift += 1) for (const other of cells.get((column + side) * 1000 + row + lift) || []) {
            const awayX = fan.x - other.x;
            const awayY = fan.y - other.y;
            const apart = Math.hypot(awayX, awayY);
            if (other === fan || apart > 14 || apart < 0.01) continue;
            fan.x += awayX / apart * (14 - apart) * 0.16;
            fan.y += awayY / apart * (14 - apart) * 0.16;
          }
        } else {
          fan.moveX *= 1 - delta * 1.6;
          fan.moveY *= 1 - delta * 1.6;
        }
        fan.x = clamp(fan.x + fan.moveX * delta, 8, width - 8);
        fan.y = clamp(fan.y + fan.moveY * delta, 180, 592);
      }
    }

    march(delta) {
      const plug = this.plug();
      for (const officer of this.officers) {
        officer.hurt = Math.max(0, officer.hurt - delta * 4);
        const gap = Math.hypot(plug.x - officer.x, plug.y + 40 - officer.y);
        let slow = 1;
        for (const fan of this.crowd) {
          const near = Math.hypot(fan.x - officer.x, fan.y - officer.y);
          if (near > (officer.chief ? 27 : 18)) continue;
          if (fan.air > 0) {
            officer.health -= Math.hypot(fan.moveX, fan.moveY) / 420;
            officer.hurt = 1;
            officer.x = clamp(officer.x + fan.moveX * delta * 0.9, -20, this.size.width + 20);
            officer.y = clamp(officer.y + fan.moveY * delta * 0.9, 180, 620);
          } else slow *= 0.72;
        }
        if (gap > 16) {
          officer.x += (plug.x - officer.x) / gap * officer.speed * Math.max(0.16, slow) * delta;
          officer.y += (plug.y + 40 - officer.y) / gap * officer.speed * Math.max(0.16, slow) * delta;
        } else {
          this.power -= delta * (officer.chief ? 7 : 2);
          this.pulled = this.time;
        }
        if (officer.health > 0) continue;
        this.score += 1;
        this.burst(officer.x, officer.y, 10, ["#d8ff3a", "#ff9a2e", "#fff"]);
        if (this.score % 12 === 0) this.say(officer.x, officer.y - 24, pickOne(["Ich hab jetzt Feierabend!", "Weste aus!", "Lauter!", "Kenn ich, guter Track"]), "#d8ff3a", 21);
        for (let number = 0; number < (officer.chief ? 6 : 1); number += 1) this.join(officer.x + between(-9, 9), officer.y + between(-9, 9));
      }
      this.officers = this.officers.filter(officer => officer.health > 0);
    }

    draw(paint) {
      const { width, height } = this.size;
      const { point } = this.input;
      const pulse = Math.pow(1 - this.beat % 1, 2.5);
      const jolt = this.shake * 0.5;
      paint.save();
      paint.translate(between(-jolt, jolt), between(-jolt, jolt));
      paint.fillStyle = fade(paint, 0, height, "#16052c", "#2a0a46", "#3a0e46");
      paint.fillRect(-20, -20, width + 40, height + 40);
      for (let line = 0; line < 9; line += 1) box(paint, -20, 190 + line * 50, width + 40, 2, "rgba(255,255,255,.05)");
      this.stageSet(paint, width, pulse);
      paint.globalCompositeOperation = "lighter";
      for (let beam = 0; beam < 8; beam += 1) {
        const from = width * (beam + 0.5) / 8;
        const swing = Math.sin(this.time * 1.1 + beam * 1.7) * 260;
        shape(paint, [[from - 3, 60], [from + 3, 60], [from + swing + 45, 620], [from + swing - 45, 620]], ["rgba(255,30,140,.10)", "rgba(40,220,255,.10)", "rgba(160,90,255,.12)"][beam % 3]);
      }
      const glow = 130 + Math.min(1, this.build) * 120;
      shine(paint, point.x, point.y, glow, `rgba(255,255,255,${0.24 + this.build * 0.36})`);
      paint.globalCompositeOperation = "source-over";
      if (this.build > 0) {
        paint.strokeStyle = this.build > 1 ? "#ff5a3a" : "#fff";
        paint.lineWidth = 7;
        paint.beginPath();
        paint.arc(point.x, point.y, 110 + Math.min(1, this.build) * 250, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, this.build));
        paint.stroke();
      }
      const people = [...this.crowd, ...this.officers].sort((left, right) => left.y - right.y);
      for (const person of people) person.speed ? this.drawOfficer(paint, person) : this.drawFan(paint, person, pulse);
      paint.globalCompositeOperation = "lighter";
      for (const wave of this.waves) {
        const share = wave.left / wave.life;
        paint.strokeStyle = `rgba(255,255,255,${share})`;
        paint.lineWidth = 26 * share;
        paint.beginPath();
        paint.arc(wave.x, wave.y, wave.radius * (1 - share * share), 0, TAU);
        paint.stroke();
      }
      paint.globalCompositeOperation = "source-over";
      paint.restore();
      this.drawBits(paint);
      words(paint, `${this.crowd.length + (this.extra || 0)} tanzen`, 18, 40, 28, "#fff", { align: "left", edge: "#28063c" });
      words(paint, `${this.score} bekehrt`, 18, 66, 18, "#d8ff3a", { align: "left", edge: "#28063c" });
      words(paint, "Strom", width - 18, 32, 18, "#fff", { align: "right", edge: "#28063c" });
      gauge(paint, width - 168, 42, 150, 12, this.power / 100, this.power < 35 ? "#ff4a3a" : "#3df5ff");
      if (this.build > 1) words(paint, "Jetzt loslassen!", width / 2, 250, 36, "#ff8a5a", { edge: "#28063c" });
      if (this.time - (this.pulled || -9) < 0.5) words(paint, "Am Stecker wird gezogen!", width / 2, 228, 23, "#ff6a5a", { edge: "#28063c" });
    }

    stageSet(paint, width, pulse) {
      const middle = width / 2;
      const half = Math.min(300, width * 0.44);
      box(paint, middle - half, 18, half * 2, 132, "#0d0320", 7);
      for (let bar = 0; bar < 20; bar += 1) {
        const tall = 20 + Math.abs(Math.sin(bar * 1.9 + this.time * 5)) * 76 * (0.45 + pulse * 0.55) + this.build * 16;
        box(paint, middle - half + 9 + bar * (half * 2 - 18) / 20, 140 - tall, (half * 2 - 18) / 20 - 4, tall, `hsl(${290 + bar * 6 + this.time * 40} 95% 62%)`, 3);
      }
      for (const side of [-1, 1]) for (let row = 0; row < 2; row += 1) {
        box(paint, middle + side * (half + 31) - 29, 26 + row * 64, 58, 60, "#1d1030", 5);
        disc(paint, middle + side * (half + 31), 56 + row * 64, 22 + pulse * 4, "#5a4a78");
        disc(paint, middle + side * (half + 31), 56 + row * 64, 10 + pulse * 3, "#0d0320");
      }
      box(paint, middle - 72, 104, 144, 48, "#2e1650", 7);
      disc(paint, middle, 79 - pulse * 7, 17, "#f6c9a2");
      box(paint, middle - 19, 66 - pulse * 7, 38, 9, "#111", 4);
      box(paint, middle - 23, 72 - pulse * 7, 8, 18, "#ff2f92", 4);
      box(paint, middle + 15, 72 - pulse * 7, 8, 18, "#ff2f92", 4);
      box(paint, middle - 7, 146, 14, 38, "#111", 3);
      disc(paint, middle, 186, 13, "#ffd23a");
      disc(paint, middle - 4, 186, 2.5, "#111");
      disc(paint, middle + 4, 186, 2.5, "#111");
    }

    drawFan(paint, fan, pulse) {
      const jump = fan.air > 0 ? Math.sin(Math.min(1, fan.air * 2) * Math.PI) * 32 + 7 : (this.build ? 0 : Math.max(0, pulse * 9 + Math.sin(fan.seed) * 3));
      const top = fan.y - jump;
      paint.fillStyle = "rgba(0,0,0,.35)";
      paint.fillRect(fan.x - 6, fan.y - 1, 12, 4);
      paint.fillStyle = fan.tone;
      paint.fillRect(fan.x - 5, top - 14, 10, 14);
      const arm = this.build > 0 ? 2 : 8;
      paint.fillStyle = fan.skin;
      paint.fillRect(fan.x - 8, top - 14 - arm, 3, 11);
      paint.fillRect(fan.x + 5, top - 14 - arm, 3, 11);
      paint.fillRect(fan.x - 4, top - 23, 8, 9);
    }

    drawOfficer(paint, officer) {
      const size = officer.chief ? 1.75 : 1.15;
      paint.save();
      paint.translate(officer.x, officer.y - Math.abs(Math.sin(this.time * 8 + officer.seed)) * 2);
      paint.scale(size, size);
      disc(paint, 0, 1, 9, "rgba(0,0,0,.4)", 3);
      box(paint, -6, -9, 12, 9, "#232a44");
      box(paint, -8, -20, 16, 14, officer.hurt > 0 ? "#fff" : "#d8ff3a", 3);
      box(paint, -8, -15, 16, 3, "#ff8a1f");
      disc(paint, 0, -25, 6, "#f2c6a0");
      box(paint, -7, -32, 14, 5, "#1a2b66", 2);
      if (officer.chief) gauge(paint, -11, -41, 22, 3, officer.health / officer.top, "#ff4a3a");
      paint.restore();
    }

    bot(delta) {
      const plug = this.plug();
      const near = [...this.officers].sort((left, right) => Math.hypot(left.x - plug.x, left.y - plug.y) - Math.hypot(right.x - plug.x, right.y - plug.y)).slice(0, 7);
      const goal = near.length ? { x: near.reduce((sum, officer) => sum + officer.x, 0) / near.length, y: near.reduce((sum, officer) => sum + officer.y, 0) / near.length } : { x: plug.x, y: 330 };
      const { point } = this.input;
      const share = Math.min(1, delta * 1.3);
      const close = near.filter(officer => Math.hypot(officer.x - point.x, officer.y - point.y) < 200).length;
      if (!this.input.held("Space") && close > 2) this.input.set("Space", true);
      if (this.build > 0.7 + Math.sin(this.drops) * 0.25) this.input.set("Space", false);
      this.input.aim(mix(point.x, goal.x, share), mix(point.y, clamp(goal.y, 230, 540), share));
    }
  }
});
