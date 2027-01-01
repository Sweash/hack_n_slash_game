// The chat makes the rules. Playing well is boring, and boredom kills.
Games.push({
  id: "chat",
  name: "Chat spielt Gott",
  mix: ["Livestream", "Gladiatorenkampf"],
  color: "#7b3ff2",
  ink: "#f7f2ff",
  core: "Du kämpfst in der Arena, aber dein Leben sind die Zuschauer. Die wollen kein gutes Spiel sehen, sondern Chaos. Alle paar Sekunden verlangt der Chat etwas Dummes, und du musst es tun.",
  twist: "Sicher spielen senkt die Quote. Fast sterben hebt sie. Am meisten bringt es, mitten im Gedränge die blödeste Forderung zu erfüllen.",
  spark: "Gewinnen heißt unterhalten. Ausweichen, Angriff und sogar der Tod haben hier einen völlig anderen Wert.",
  help: "WASD laufen, Leertaste wirbelt das Schwert. Erfülle die Forderung oben, bevor der Balken leer ist.",
  touch: [["ArrowLeft", "◀"], ["ArrowUp", "▲"], ["ArrowDown", "▼"], ["ArrowRight", "▶"], ["Space", "Hieb"]],

  demands: [
    { text: "STILL STEHEN!", test: play => !play.moving, steady: 2.2 },
    { text: "NUR NACH LINKS LAUFEN", test: play => play.input.side < 0, steady: 1.3, lines: ["links ist meta", "links links links"] },
    { text: "UMARME DEN KAKTUS", test: play => Math.hypot(play.hero.x - play.cactus.x, play.hero.y - play.cactus.y) < 62, lines: ["er braucht liebe", "KAKTUS KAKTUS"] },
    { text: "LASS DICH TREFFEN", test: play => play.time - play.struck < 0.3, lines: ["tu es für den content", "face reveal (faust)"] },
    { text: "HÖR NICHT AUF ZU WIRBELN", test: play => play.spin > 0, steady: 2, lines: ["beyblade", "ihm wird schlecht LUL"] },
    { text: "AB IN DIE ECKE", test: play => Math.min(play.hero.x - play.arena.x, play.arena.x + play.arena.width - play.hero.x) < 62 && Math.min(play.hero.y - play.arena.y, play.arena.y + play.arena.height - play.hero.y) < 62, lines: ["ecke ecke", "schäm dich"] },
    { text: "3 AUF EINEN SCHLAG", test: play => play.time - play.triple < 0.3, lines: ["hattrick oder unfollow"] },
    { text: "NICHT ZUSCHLAGEN", test: play => play.spin <= 0, steady: 4, lines: ["pazifist run", "rede mit ihnen"] },
    { text: "STEH AUF DER WERBUNG", test: play => Math.hypot(play.hero.x - play.sponsor.x, (play.hero.y - play.sponsor.y) * 1.5) < 75, steady: 1.5, lines: ["danke an den sponsor", "20 % mit code TROLL"] }
  ],

  Play: class extends Play {
    start() {
      this.layout();
      const { arena } = this;
      this.hero = { x: arena.x + arena.width / 2, y: arena.y + arena.height / 2, health: 100, face: 1 };
      this.cactus = { x: arena.x + arena.width * 0.78, y: arena.y + arena.height * 0.3 };
      this.sponsor = { x: arena.x + arena.width * 0.24, y: arena.y + arena.height * 0.72 };
      this.viewers = 240;
      this.peak = 240;
      this.haters = [];
      this.hearts = [];
      this.spin = 0;
      this.cool = 0;
      this.struck = this.triple = -9;
      this.guard = 0;
      this.streak = 0;
      this.wait = 0.5;
      this.talk = 0;
      this.hype = 0;
      this.lines = [];
      for (let number = 0; number < 12; number += 1) this.write();
      this.ask();
    }

    layout() {
      const { width, height } = this.size;
      const wide = width > 720;
      this.side = wide ? 250 : 0;
      this.arena = { x: 22, y: 118, width: width - this.side - 44, height: height - (wide ? 140 : 250) };
    }

    ask() {
      const list = Games.find(game => game.id === "chat").demands;
      this.demand = pickOne(list.filter(entry => entry !== this.demand));
      this.done = 0;
      this.term = Math.max(4, 7.5 - this.streak * 0.12);
      this.left = this.term;
    }

    write(text) {
      const names = ["xX_Gerd_Xx", "MutterVonKevin", "bot_47", "Brezelbernd", "ninja_uwe", "ClipQueen", "mod_Ingrid", "LagLukas", "Frau_Holle", "noobtaube"];
      const plain = ["LUL", "erster", "wer ist das", "mein hamster spielt besser", "hallo aus Bielefeld", "F", "ist das live?", "früher war der stream besser", "gg", "W", "kann er auch kochen", "was ist das für ein spiel"];
      this.lines.push({ name: pickOne(names), text: text || (Math.random() < 0.45 && this.demand && this.demand.lines ? pickOne(this.demand.lines) : pickOne(plain)), tone: pickOne(["#ff8ab8", "#7fe3ff", "#a6ff8a", "#ffd56a", "#c9a2ff"]) });
      this.lines = this.lines.slice(-24);
    }

    step(delta) {
      const { hero, input, arena } = this;
      this.layout();
      this.talk -= delta;
      if (this.talk <= 0) {
        this.talk = clamp(70 / this.viewers, 0.1, 0.6);
        this.write();
      }
      const length = Math.hypot(input.side, input.rise) || 1;
      this.moving = Boolean(input.side || input.rise);
      hero.x = clamp(hero.x + input.side / length * 235 * delta, arena.x + 18, arena.x + arena.width - 18);
      hero.y = clamp(hero.y + input.rise / length * 235 * delta, arena.y + 26, arena.y + arena.height - 8);
      if (input.side) hero.face = input.side;
      this.cool -= delta;
      this.spin = Math.max(0, this.spin - delta);
      this.guard = Math.max(0, this.guard - delta);
      if (input.held("Space") && this.cool <= 0) this.strike();
      this.horde(delta);
      this.judge(delta);
      hero.health = Math.min(100, hero.health + delta * 2.5);
      const danger = 1 - hero.health / 100;
      const close = this.haters.filter(hater => Math.hypot(hater.x - hero.x, hater.y - hero.y) < 120).length;
      this.hype = clamp(close / 9 + danger * 0.9, 0, 2);
      this.viewers *= 1 + delta * (this.hype * 0.05 - 0.027 - this.time * 0.0003);
      this.peak = Math.max(this.peak, this.viewers);
      this.score = Math.round(this.peak);
      if (hero.health <= 0) this.fall();
      if (this.viewers < 20) this.end("Kanal offline: nur noch Mama schaut zu", "Zuschauer in der Spitze");
    }

    strike() {
      this.spin = 0.34;
      this.cool = 0.36;
      let hits = 0;
      const reach = 82;
      for (const hater of this.haters) {
        const gap = Math.hypot(hater.x - this.hero.x, hater.y - this.hero.y) || 1;
        if (gap > reach + hater.size) continue;
        hater.health -= 1 + Math.floor(this.streak / 6);
        hater.x += (hater.x - this.hero.x) / gap * 26;
        hater.y += (hater.y - this.hero.y) / gap * 26;
        if (hater.health > 0) continue;
        hits += 1;
        this.viewers += 1;
        this.burst(hater.x, hater.y, 9, ["#ff4f6a", "#ffb34a", "#7b3ff2"]);
      }
      if (hits >= 3) {
        this.triple = this.time;
        this.say(this.hero.x, this.hero.y - 60, `${hits} auf einmal`, "#ffe36a", 23);
      }
      this.haters = this.haters.filter(hater => hater.health > 0);
      Sound.play(500, 190, 0.11, "triangle", 0.07);
    }

    horde(delta) {
      const { hero, arena } = this;
      this.wait -= delta;
      if (this.wait <= 0 && this.haters.length < 170) {
        this.wait = Math.max(0.07, 0.5 - this.time * 0.005);
        const side = Math.floor(Math.random() * 4);
        const along = Math.random();
        const big = Math.random() < 0.09;
        this.haters.push({ x: side < 2 ? arena.x + along * arena.width : side === 2 ? arena.x : arena.x + arena.width, y: side === 0 ? arena.y : side === 1 ? arena.y + arena.height : arena.y + along * arena.height, size: big ? 24 : 14, health: (big ? 5 : 1) * (1 + Math.floor(this.time / 50)), speed: between(48, 92) * (big ? 0.7 : 1), word: pickOne(["meh", "L", "cringe", "öde", "1/10", "ratio"]), seed: Math.random() * 9 });
      }
      for (const hater of this.haters) {
        const gap = Math.hypot(hero.x - hater.x, hero.y - hater.y) || 1;
        hater.x += (hero.x - hater.x) / gap * hater.speed * delta;
        hater.y += (hero.y - hater.y) / gap * hater.speed * delta;
        for (const other of this.haters) {
          const apart = Math.hypot(hater.x - other.x, hater.y - other.y);
          const room = (hater.size + other.size) * 0.9;
          if (other === hater || apart > room || apart < 0.01) continue;
          hater.x += (hater.x - other.x) / apart * (room - apart) * 0.1;
          hater.y += (hater.y - other.y) / apart * (room - apart) * 0.1;
        }
        if (gap > hater.size + 14 || this.guard > 0) continue;
        this.guard = 0.5;
        hero.health -= hater.size > 20 ? 15 : 8;
        this.struck = this.time;
        this.shake = 7;
        Sound.play(170, 60, 0.16, "sawtooth", 0.1);
      }
    }

    judge(delta) {
      const ok = this.demand.test(this);
      this.left -= delta;
      if (ok) this.done += delta;
      else if (this.demand.steady) this.done = Math.max(0, this.done - delta * 2);
      const need = this.demand.steady || 0.001;
      if (ok && this.done >= need) {
        this.streak += 1;
        const gain = Math.round(this.viewers * (0.11 + this.hype * 0.07) + 20);
        this.viewers += gain;
        this.say(this.hero.x, this.hero.y - 70, `+${count(gain)} Zuschauer`, "#8dff9a", 28);
        for (let number = 0; number < 3; number += 1) this.write(pickOne(["ER HATS GETAN", "HAHAHA", "CLIP IT", "GOAT", "ich abonniere"]));
        for (let number = 0; number < 12; number += 1) this.hearts.push({ x: this.arena.x + this.arena.width - between(10, 90), y: this.arena.y + this.arena.height, left: between(1, 2.3), seed: Math.random() * 9 });
        Sound.play(600, 1500, 0.2);
        this.ask();
      } else if (this.left <= 0) {
        this.streak = 0;
        this.viewers *= 0.72;
        this.say(this.hero.x, this.hero.y - 70, "Chat ist enttäuscht", "#ff7a8a", 26);
        for (let number = 0; number < 3; number += 1) this.write(pickOne(["buuuh", "unfollow", "langweilig", "zzz"]));
        Sound.play(240, 80, 0.35, "sawtooth", 0.1);
        this.ask();
      }
      for (const heart of this.hearts) {
        heart.left -= delta;
        heart.y -= 130 * delta;
      }
      this.hearts = this.hearts.filter(heart => heart.left > 0);
    }

    fall() {
      this.deaths = (this.deaths || 0) + 1;
      const viral = this.deaths === 1;
      this.viewers *= viral ? 1.6 : 0.45;
      this.hero.health = 100;
      this.guard = 2;
      this.haters = this.haters.filter(hater => Math.hypot(hater.x - this.hero.x, hater.y - this.hero.y) > 190);
      this.say(this.hero.x, this.hero.y - 90, viral ? "Dein Tod geht viral!" : "Tod Nr. " + this.deaths + ": kennt man schon", viral ? "#ffe36a" : "#ff7a8a", 32);
      this.shake = 16;
    }

    draw(paint) {
      const { width, height } = this.size;
      const { arena, hero } = this;
      paint.fillStyle = "#15111f";
      paint.fillRect(0, 0, width, height);
      paint.save();
      paint.beginPath();
      paint.roundRect(arena.x - 10, arena.y - 10, arena.width + 20, arena.height + 20, 13);
      paint.clip();
      const jolt = this.shake * 0.5;
      paint.translate(between(-jolt, jolt), between(-jolt, jolt));
      paint.fillStyle = "#e9b872";
      paint.fillRect(arena.x - 25, arena.y - 25, arena.width + 50, arena.height + 50);
      for (let spot = 0; spot < 90; spot += 1) disc(paint, arena.x + spot * 97 % arena.width, arena.y + spot * 61 % arena.height, 3 + spot % 4, spot % 2 ? "#dba45a" : "#f4cb8c", 2);
      paint.strokeStyle = "#b9783a";
      paint.lineWidth = 15;
      paint.strokeRect(arena.x - 4, arena.y - 4, arena.width + 8, arena.height + 8);
      disc(paint, this.sponsor.x, this.sponsor.y, 75, "#2b62d9", 50);
      disc(paint, this.sponsor.x, this.sponsor.y, 67, "#4b86ff", 43);
      words(paint, "TROLL", this.sponsor.x, this.sponsor.y + 1, 27, "#fff");
      words(paint, "ENERGY", this.sponsor.x, this.sponsor.y + 21, 19, "#ffe36a");
      const list = [{ ...this.cactus, cactus: true }, { ...hero, main: true }, ...this.haters].sort((left, right) => left.y - right.y);
      for (const thing of list) thing.cactus ? this.drawCactus(paint, thing) : thing.main ? this.drawHero(paint, thing) : this.drawHater(paint, thing);
      for (const heart of this.hearts) words(paint, "♥", heart.x + Math.sin(heart.seed + heart.left * 4) * 13, heart.y, 26, heart.seed > 4.5 ? "#ff4f8b" : "#b57bff");
      paint.restore();
      this.drawBits(paint);
      this.frame(paint, width, height);
    }

    frame(paint, width, height) {
      const { arena } = this;
      const ok = this.demand.test(this);
      box(paint, arena.x - 10, 12, arena.width + 20, 84, ok ? "#1f8a4c" : "#5b22d6", 13);
      words(paint, "Chat verlangt", arena.x + arena.width / 2, 33, 15, "#e6d9ff");
      words(paint, this.demand.text, arena.x + arena.width / 2, 67, Math.min(33, arena.width / 15), "#fff", { wide: arena.width - 20 });
      gauge(paint, arena.x + 8, 79, arena.width - 16, 7, this.left / this.term, "#ffe36a");
      const need = this.demand.steady;
      if (need && this.done > 0) gauge(paint, this.hero.x - 32, this.hero.y + 12, 64, 7, this.done / need, "#8dff9a");
      box(paint, arena.x, arena.y + 2, 65, 27, "#f0264a", 6);
      words(paint, "LIVE", arena.x + 32, arena.y + 22, 18, "#fff");
      words(paint, `${count(this.viewers)} Zuschauer`, arena.x + 76, arena.y + 24, 23, this.viewers < 90 ? "#ff3d55" : "#fff", { align: "left", edge: "#2a1305" });
      gauge(paint, arena.x + 2, arena.y + 40, 130, 9, this.hero.health / 100, "#4fe07a");
      words(paint, this.viewers > 8e9 ? "Auch Außerirdische schauen zu" : this.hype > 0.75 ? "Spannend!" : this.hype < 0.3 ? "Gähn …" : "Ganz okay", arena.x + 2, arena.y + 70, 17, this.hype > 0.75 ? "#ffe36a" : "#fff", { align: "left", edge: "#2a1305" });
      const chat = this.side ? { x: width - this.side, y: 12, width: this.side - 12, height: height - 24 } : { x: 12, y: height - 112, width: width - 24, height: 100 };
      box(paint, chat.x, chat.y, chat.width, chat.height, "#221a33", 11);
      paint.save();
      paint.beginPath();
      paint.rect(chat.x, chat.y, chat.width, chat.height);
      paint.clip();
      this.lines.slice().reverse().forEach((line, number) => {
        const top = chat.y + chat.height - 14 - number * 25;
        paint.font = "700 15px 'Segoe UI', sans-serif";
        paint.textAlign = "left";
        paint.fillStyle = line.tone;
        paint.fillText(line.name, chat.x + 11, top);
        const gap = paint.measureText(line.name).width + 18;
        paint.font = "400 15px 'Segoe UI', sans-serif";
        paint.fillStyle = "#f1ebff";
        paint.fillText(line.text, chat.x + gap, top, chat.width - gap - 8);
      });
      paint.restore();
    }

    drawHero(paint, hero) {
      disc(paint, hero.x, hero.y + 2, 19, "rgba(90,40,10,.35)", 7);
      if (this.spin > 0) {
        paint.strokeStyle = `rgba(255,255,255,${this.spin * 2.6})`;
        paint.lineWidth = 15;
        paint.beginPath();
        paint.arc(hero.x, hero.y - 15, 73, this.spin * 18, this.spin * 18 + 3.8);
        paint.stroke();
      }
      paint.save();
      paint.translate(hero.x, hero.y);
      if (this.guard > 0 && Math.floor(this.time * 20) % 2) paint.globalAlpha = 0.4;
      paint.scale(hero.face, 1);
      box(paint, -11, -10, 9, 12, "#6b3b1c", 3);
      box(paint, 3, -10, 9, 12, "#6b3b1c", 3);
      box(paint, -14, -36, 28, 29, "#c8313f", 7);
      box(paint, -14, -19, 28, 6, "#ffd24a");
      disc(paint, 0, -47, 14, "#f3c49a");
      paint.strokeStyle = "#191325";
      paint.lineWidth = 5;
      paint.beginPath();
      paint.arc(0, -48, 16, Math.PI, 0);
      paint.stroke();
      box(paint, -19, -51, 8, 14, "#7b3ff2", 4);
      box(paint, 11, -51, 8, 14, "#7b3ff2", 4);
      disc(paint, 5, -48, 2.5, "#191325");
      paint.rotate(this.spin > 0 ? this.spin * 18 : 0);
      box(paint, 15, -58, 6, 42, "#eef3fa", 3);
      box(paint, 10, -24, 16, 5, "#ffd24a", 2);
      paint.restore();
    }

    drawHater(paint, hater) {
      const bob = Math.abs(Math.sin(this.time * 6 + hater.seed)) * 5;
      const { size } = hater;
      disc(paint, hater.x, hater.y + 2, size, "rgba(90,40,10,.35)", size * 0.35);
      disc(paint, hater.x, hater.y - size * 0.8 - bob, size, "#5a4372", size * 0.95);
      disc(paint, hater.x, hater.y - size - bob, size * 0.82, "#76599a", size * 0.7);
      for (const side of [-1, 1]) {
        disc(paint, hater.x + side * size * 0.36, hater.y - size - bob, size * 0.24, "#fff");
        disc(paint, hater.x + side * size * 0.3, hater.y - size - bob, size * 0.11, "#200");
      }
      if (hater.seed > 6.5) words(paint, hater.word, hater.x, hater.y - size * 2.1 - bob, 14, "#fff", { edge: "#3a2050" });
    }

    drawCactus(paint, cactus) {
      disc(paint, cactus.x, cactus.y + 2, 29, "rgba(90,40,10,.35)", 9);
      box(paint, cactus.x - 15, cactus.y - 82, 30, 84, "#2f9e56", 15);
      box(paint, cactus.x - 41, cactus.y - 59, 17, 36, "#2f9e56", 8);
      box(paint, cactus.x - 37, cactus.y - 35, 30, 14, "#2f9e56", 7);
      box(paint, cactus.x + 24, cactus.y - 70, 17, 38, "#2f9e56", 8);
      box(paint, cactus.x + 7, cactus.y - 45, 30, 14, "#2f9e56", 7);
      disc(paint, cactus.x - 6, cactus.y - 56, 3, "#123");
      disc(paint, cactus.x + 7, cactus.y - 56, 3, "#123");
      disc(paint, cactus.x, cactus.y - 83, 8, "#ff6fa8", 6);
      paint.strokeStyle = "#123";
      paint.lineWidth = 2.5;
      paint.beginPath();
      paint.arc(cactus.x, cactus.y - 51, 7, 0.2, 2.9);
      paint.stroke();
    }

    bot() {
      const { hero, arena, input } = this;
      const text = this.demand.text;
      let goal = null;
      if (text.includes("KAKTUS")) goal = this.cactus;
      if (text.includes("WERBUNG")) goal = this.sponsor;
      if (text.includes("ECKE")) goal = { x: arena.x + (hero.x < arena.x + arena.width / 2 ? 20 : arena.width - 20), y: arena.y + (hero.y < arena.y + arena.height / 2 ? 28 : arena.height - 12) };
      if (!goal && !text.includes("STILL") && !text.includes("TREFFEN")) goal = { x: arena.x + arena.width * (0.5 + Math.cos(this.time) * 0.28), y: arena.y + arena.height * (0.5 + Math.sin(this.time) * 0.28) };
      const left = text.includes("LINKS");
      input.set("KeyA", left || Boolean(goal) && goal.x < hero.x - 9);
      input.set("KeyD", !left && Boolean(goal) && goal.x > hero.x + 9);
      input.set("KeyW", !left && Boolean(goal) && goal.y < hero.y - 9);
      input.set("KeyS", !left && Boolean(goal) && goal.y > hero.y + 9);
      const close = this.haters.filter(hater => Math.hypot(hater.x - hero.x, hater.y - hero.y) < 92).length;
      input.set("Space", text.includes("WIRBELN") || !text.includes("NICHT ZU") && !text.includes("TREFFEN") && close >= (text.includes("3 AUF") ? 3 : 1));
    }
  }
});
