// A dating app for black holes. One gesture per decision, two values to balance.
Games.push({
  id: "loch",
  name: "Schwarzes Loch sucht",
  mix: ["Dating App", "Astrophysik"],
  color: "#ff5a36",
  ink: "#fff3ea",
  core: "Du bist ein einsames schwarzes Loch und wischst dich durchs Universum. Nach rechts heißt verschlingen: Du wächst, übernimmst aber den Drall deines Dates. Zu viel Drall in eine Richtung zerreißt dich.",
  twist: "Abgelehnte kommen verletzt zurück, doppelt so schwer und mit doppeltem Drall. Und ohne Nahrung verdampfst du.",
  spark: "Massenhaft Gegner ohne einen einzigen Gegner auf dem Bildschirm: Die Horde ist die Warteschlange deiner Verflossenen.",
  help: "Karte ziehen oder A und D: links ablehnen, rechts verschlingen. Halte den Drall zwischen den roten Enden.",
  touch: [["ArrowLeft", "✕"], ["ArrowRight", "♥"]],

  dates: [
    ["Pluto", "Seit 2006 Single. Lange Geschichte.", "ball", "#d9c2a7"], ["Erde", "7 von 8 Milliarden sagen: ganz okay", "earth", "#3b8ee0"], ["Saturn", "Schon beringt, aber offen", "ring", "#e8c98a"], ["Mars", "Kalt, trocken, sucht Wasser", "ball", "#d1552e"], ["Die Sonne", "Brennt für dich. Und alle anderen", "sun", "#ffc93a"], ["Halley", "Meldet sich alle 76 Jahre", "comet", "#a9e4ff"], ["Verlorener Satellit", "Hat Netz. Redet nur vom Wetter", "sat", "#b8c4d4"], ["Jupiter", "Etwas stürmisch am Anfang", "ball", "#d79a6a"], ["Teekanne im Orbit", "Beweis mir, dass es mich nicht gibt", "pot", "#e7f0f7"], ["Neutronenstern", "Kompakt. Dreht schnell durch", "sun", "#9fd8ff"], ["Venus", "400 Grad und säuerlicher Humor", "ball", "#efc46a"], ["Der Mond", "Zeigt dir nur eine Seite", "ball", "#cfd2da"], ["Einzelne Socke", "Sucht ihr Gegenstück seit dem Urknall", "sock", "#ff7ab0"]
  ],

  Play: class extends Play {
    start() {
      this.mass = 10;
      this.spin = 0;
      this.line = [];
      this.swiped = 0;
      this.slide = 0;
      this.leaving = null;
      this.exes = 0;
      this.stars = Array.from({ length: 170 }, () => [Math.random() * TAU, Math.random(), between(0.6, 2)]);
      this.next();
    }

    next() {
      const due = this.line.findIndex(date => date.when <= this.swiped);
      if (due >= 0) [this.card] = this.line.splice(due, 1);
      else {
        const [name, bio, look, tone] = pickOne(Games.find(game => game.id === "loch").dates.filter(date => !this.card || date[0] !== this.card.name));
        const way = Math.random() < 0.5 ? -1 : 1;
        const wild = Math.min(5, 3 + this.swiped / 20);
        this.card = { name, bio, look, tone, spin: way * Math.ceil(Math.random() * wild), gain: between(0.12, 0.34), hurt: 0 };
      }
      this.term = Math.max(1.5, 5 * Math.pow(0.987, this.swiped));
      this.left = this.term;
      this.slide = 0;
      this.enter = 1;
    }

    step(delta) {
      const { input } = this;
      const { point } = input;
      this.enter = Math.max(0, this.enter - delta * 5);
      if (this.leaving && (this.leaving.left -= delta * 2.6) <= 0) this.leaving = null;
      this.left -= delta;
      this.mass *= 1 - delta * (0.012 + this.swiped * 0.0002);
      this.score = Math.round(this.mass);
      if (point.hit) this.grab = point.x;
      if (this.grab !== undefined && this.grab !== null) {
        this.slide = clamp((point.x - this.grab) / 115, -1.3, 1.3);
        if (point.up || !point.down) {
          this.grab = null;
          if (Math.abs(this.slide) > 0.62) this.swipe(this.slide > 0);
          else this.slide = 0;
          return;
        }
      }
      if (input.hit("KeyD", "ArrowRight")) this.swipe(true);
      else if (input.hit("KeyA", "ArrowLeft")) this.swipe(false);
      else if (this.left <= 0) {
        this.say(this.size.width / 2, 190, "Zu lange überlegt, Kollision!", "#ff8a7a", 26);
        this.card.spin *= 1.5;
        this.swipe(true);
      }
      if (Math.abs(this.spin) >= 10) this.end("Zu viel Drall: Du bist jetzt eine Galaxie", "Sonnenmassen");
      if (this.mass < 3) this.end("Verdampft. Hawking hatte recht", "Sonnenmassen");
    }

    swipe(yes) {
      const { card } = this;
      const { width } = this.size;
      this.swiped += 1;
      this.leaving = { card, yes, left: 1, slide: this.slide };
      if (yes) {
        this.mass *= 1 + card.gain;
        this.spin += card.spin;
        this.shake = 5 + Math.abs(card.spin);
        this.say(width / 2, 150, `+${Math.round(card.gain * 100)} % Masse`, "#ffe08a", 29);
        this.burst(width / 2, 210, 30, [card.tone, "#ffb04a", "#fff"], 330, 0);
        Sound.play(190, 45, 0.35, "sine", 0.2);
      } else {
        this.exes += 1;
        this.line.push({ ...card, hurt: card.hurt + 1, spin: clamp(card.spin * 2, -8, 8), gain: Math.min(0.8, card.gain * 1.6), when: this.swiped + 3 + Math.floor(Math.random() * 4), bio: pickOne(["Ich wollte nur reden.", "Du hast mein Ladekabel noch.", "Habe an mir gearbeitet. Bin jetzt schwerer.", "Meine Mutter mochte dich eh nicht."]) });
        Sound.play(420, 190, 0.16, "triangle", 0.09);
      }
      this.next();
    }

    draw(paint) {
      const { width, height } = this.size;
      const jolt = this.shake * 0.5;
      paint.fillStyle = fade(paint, 0, height, "#0b0616", "#2b0d2b", "#4a1524");
      paint.fillRect(0, 0, width, height);
      paint.save();
      paint.translate(width / 2 + between(-jolt, jolt), 205 + between(-jolt, jolt));
      for (const [angle, reach, size] of this.stars) {
        const far = 60 + ((reach - this.time * 0.02 * (1 + Math.abs(this.spin) * 0.3)) % 1 + 1) % 1 * 620;
        const turn = angle + this.spin * 60 / far * 0.3 + this.time * this.spin * 0.02;
        disc(paint, Math.cos(turn) * far, Math.sin(turn) * far * 0.72, size, "#ffe9d6");
      }
      const size = 52 + Math.log10(this.mass) * 23;
      paint.rotate(this.spin * 0.05);
      const rings = 15;
      for (let ring = rings; ring > 0; ring -= 1) {
        paint.strokeStyle = `hsla(${8 + ring * 3.2},100%,${68 - ring * 2}%,.5)`;
        paint.lineWidth = 8;
        paint.beginPath();
        const wobble = Math.sin(this.time * 3 + ring) * Math.abs(this.spin) * 0.6;
        paint.ellipse(0, 0, size * (1 + ring * 0.11) + wobble, size * (0.34 + ring * 0.03), 0, this.time * (this.spin * 0.5 + 0.4) + ring, this.time * (this.spin * 0.5 + 0.4) + ring + 5.2);
        paint.stroke();
      }
      shine(paint, 0, 0, size * 1.7, "rgba(255,150,60,.5)");
      disc(paint, 0, 0, size, "#050208");
      paint.strokeStyle = "#ffdf9a";
      paint.lineWidth = 4;
      paint.beginPath();
      paint.arc(0, 0, size + 2, 0, TAU);
      paint.stroke();
      const mood = Math.abs(this.spin) > 6 ? 1 : 0;
      for (const side of [-1, 1]) {
        disc(paint, side * size * 0.33, -size * 0.1, size * 0.17, "#fff");
        disc(paint, side * size * 0.33 + this.slide * size * 0.07, -size * (mood ? 0.13 : 0.06), size * 0.085, "#050208");
      }
      paint.strokeStyle = "#fff";
      paint.beginPath();
      paint.arc(0, size * (mood ? 0.52 : 0.18), size * 0.24, mood ? Math.PI + 0.4 : 0.4, mood ? -0.4 : Math.PI - 0.4);
      paint.stroke();
      paint.restore();
      this.exCrowd(paint, width);
      if (this.leaving) this.drawLeaving(paint, width);
      const lift = this.enter * 70;
      this.drawCard(paint, this.card, width / 2 + this.slide * 115, 442 + lift, this.slide * 0.2, 1);
      this.status(paint, width);
      this.drawBits(paint);
    }

    // The waiting line of everybody who was rejected.
    exCrowd(paint, width) {
      this.line.forEach((date, number) => {
        const side = number % 2 ? 1 : -1;
        const row = Math.floor(number / 2);
        const left = width / 2 + side * (190 + row % 7 * 52);
        if (left < 0 || left > width) return;
        this.drawDate(paint, date, left, 355 + Math.floor(row / 7) * 56 + Math.sin(this.time * 3 + number) * 5, 19);
      });
    }

    drawLeaving(paint, width) {
      const { card, yes, left, slide } = this.leaving;
      const share = 1 - left;
      if (yes) this.drawCard(paint, card, mix(width / 2 + slide * 115, width / 2, share), mix(442, 205, share), share * 7, 1 - share * 0.95);
      else this.drawCard(paint, card, width / 2 - 115 - share * 600, 442, -0.3 - share, 1);
    }

    drawCard(paint, card, left, top, angle, scale) {
      paint.save();
      paint.translate(left, top);
      paint.rotate(angle);
      paint.scale(scale, scale);
      box(paint, -124, -128, 256, 268, "rgba(0,0,0,.4)", 21);
      box(paint, -128, -134, 256, 268, card.hurt ? "#ffd9d0" : "#fffaf4", 21);
      box(paint, -116, -122, 232, 138, "#1a1030", 13);
      for (let star = 0; star < 22; star += 1) disc(paint, -110 + star * 53 % 222, -116 + star * 37 % 126, 1.3, "#fff");
      this.drawDate(paint, card, 0, -53, 41);
      words(paint, card.hurt ? `${card.name} (Ex)` : card.name, -113, 43, 24, "#2a1020", { align: "left", wide: 226 });
      words(paint, card.bio, -113, 65, 15, "#5b3a48", { align: "left", face: "'Segoe UI', sans-serif", weight: 600, wide: 226 });
      const way = card.spin < 0 ? "↺" : "↻";
      box(paint, -116, 78, 112, 43, card.spin < 0 ? "#3b7de0" : "#e0562e", 10);
      words(paint, `Drall ${way} ${Math.abs(card.spin)}`, -60, 106, 20, "#fff", { wide: 100 });
      box(paint, 4, 78, 112, 43, "#f2b632", 10);
      words(paint, `Masse +${Math.round(card.gain * 100)} %`, 60, 106, 18, "#3a2205", { wide: 102 });
      if (Math.abs(this.slide) > 0.3 && card === this.card) words(paint, this.slide > 0 ? "VERSCHLINGEN" : "NÖ", 0, -95, 33, this.slide > 0 ? "#8dff7a" : "#ff6a6a", { edge: "#1a1030" });
      paint.restore();
    }

    drawDate(paint, date, left, top, size) {
      paint.save();
      paint.translate(left, top);
      const { look, tone } = date;
      if (look === "sun") shine(paint, 0, 0, size * 1.9, tone);
      if (look === "comet") shape(paint, [[0, -size * 0.6], [size * 2.3, -size * 1.1], [0, size * 0.6]], "rgba(169,228,255,.55)");
      if (look === "ring") {
        paint.strokeStyle = "#fff1c9";
        paint.lineWidth = size * 0.2;
        paint.beginPath();
        paint.ellipse(0, 0, size * 1.6, size * 0.42, -0.3, 0, TAU);
        paint.stroke();
      }
      if (look === "sat") {
        box(paint, -size * 1.5, -size * 0.35, size * 3, size * 0.7, "#2f62c9", 3);
        box(paint, -size * 0.5, -size * 0.55, size, size * 1.1, tone, 5);
      } else if (look === "sock") {
        box(paint, -size * 0.45, -size, size * 0.85, size * 1.5, tone, size * 0.3);
        box(paint, -size * 0.45, size * 0.1, size * 1.4, size * 0.8, tone, size * 0.35);
      } else {
        if (look === "pot") {
          shape(paint, [[size * 0.7, 0], [size * 1.5, -size * 0.7], [size * 1.3, -size * 0.1], [size * 0.7, size * 0.5]], tone);
          box(paint, -size * 0.18, -size * 1.2, size * 0.36, size * 0.4, "#e0562e", 5);
        }
        disc(paint, 0, 0, size, tone);
        paint.save();
        paint.beginPath();
        paint.arc(0, 0, size, 0, TAU);
        paint.clip();
        if (look === "earth") for (const [side, lift, wide] of [[-0.4, -0.3, 0.5], [0.5, 0.2, 0.45], [-0.1, 0.7, 0.4]]) disc(paint, side * size, lift * size, wide * size, "#55b85a", wide * size * 0.7);
        disc(paint, size * 0.5, size * 0.4, size, "rgba(0,0,0,.2)");
        paint.restore();
      }
      for (const side of [-1, 1]) {
        disc(paint, side * size * 0.32, -size * 0.1, size * 0.18, "#fff");
        disc(paint, side * size * 0.32, -size * 0.07, size * 0.09, "#1a0a14");
        if (!date.hurt) continue;
        paint.strokeStyle = "#1a0a14";
        paint.lineWidth = size * 0.1;
        paint.beginPath();
        paint.moveTo(side * size * 0.55, -size * 0.5);
        paint.lineTo(side * size * 0.12, -size * 0.3);
        paint.stroke();
      }
      paint.strokeStyle = "#1a0a14";
      paint.lineWidth = size * 0.08;
      paint.beginPath();
      paint.arc(0, size * (date.hurt ? 0.55 : 0.2), size * 0.22, date.hurt ? Math.PI + 0.3 : 0.3, date.hurt ? -0.3 : Math.PI - 0.3);
      paint.stroke();
      paint.restore();
    }

    status(paint, width) {
      const half = Math.min(210, width * 0.42);
      box(paint, width / 2 - half, 23, half * 2, 20, "#3a1a3a", 10);
      box(paint, width / 2 - half, 23, half * 0.3, 20, "#ff3d3d", [10, 0, 0, 10]);
      box(paint, width / 2 + half * 0.7, 23, half * 0.3, 20, "#ff3d3d", [0, 10, 10, 0]);
      const spot = width / 2 + clamp(this.spin / 10, -1, 1) * half;
      const after = width / 2 + clamp((this.spin + this.card.spin) / 10, -1, 1) * half;
      paint.globalAlpha = 0.5;
      disc(paint, after, 33, 12, "#ffe08a");
      paint.globalAlpha = 1;
      disc(paint, spot, 33, 15, "#fff");
      words(paint, String(Math.round(this.spin)), spot, 39, 17, "#3a1020");
      words(paint, `${count(this.mass)} Sonnenmassen`, width / 2, 70, 23, "#fff", { edge: "#2b0d2b" });
      gauge(paint, width / 2 - 110, 585, 220, 7, this.left / this.term, "#ff7a4a");
      if (width > 620) words(paint, `Verflossene in der Schlange: ${this.line.length}`, 20, 585, 16, "#ffcfc0", { align: "left" });
    }

    bot() {
      if (this.left > this.term * 0.55) return;
      const after = Math.abs(this.spin + this.card.spin);
      const good = after < 9 && (after <= Math.abs(this.spin) + 2 || this.mass < 9);
      this.input.tap(good ? "KeyD" : "KeyA");
    }
  }
});
