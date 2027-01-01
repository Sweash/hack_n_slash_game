Loops.push({
  id: "stempeltakt",
  name: "Im Stempeltakt",
  line: "Ein Knopf, perfektes Timing",
  hero: 2,
  core: "Hier schlägt nichts von selbst zu. Ein Ring zieht sich im Takt um dich zusammen. Stempelst du genau im richtigen Moment, trifft der Schlag und die Serie wächst. Serien haben keine Obergrenze.",
  choice: "Jeder Stempel ist zugleich ein Sprung nach vorn. Du wählst also im Takt, ob du in die Masse springst oder aus ihr heraus.",
  steps: [[143, "Takt lesen"], [20, "Stempeln und springen"], [123, "Serie wächst"], [43, "Amtssiegel räumt auf"]],
  fit: "Eigenes Werkzeug oder Charakter",
  fitText: "Ein Hammer, der nur im Takt schlägt, aber viel stärker ist. Gut für alle, die den Auto Modus zu ruhig finden.",
  risk: "Anstrengend über lange Zeit. Taktgefühl liegt nicht jedem, deshalb nie als Pflicht.",
  help: "Leertaste, Klick oder Tippen im Moment, in dem der helle Ring den goldenen trifft. Jeder achte Treffer löst das Amtssiegel aus.",
  action: { icon: 20, label: "Stempeln" },

  onlyStamp: true,

  setup(stage) {
    stage.room = { width: 1700, height: 1150, floor: "stone" };
    stage.beat = 0;
    stage.combo = 0;
    stage.best = 0;
    stage.hits = 0;
    stage.pressed = false;
    stage.career = new Career(22, 1.3);
    stage.hero.top = stage.hero.health = 120;
    stage.hero.speed = 165;
    stage.leap = 0;
  },
  pace: stage => Math.max(0.46, 0.74 - stage.time / 900),
  step(stage, delta) {
    const minutes = stage.time / 60;
    const pace = this.pace(stage);
    stage.beat += delta / pace;
    stage.hero.health = Math.min(stage.hero.top, stage.hero.health + delta * 0.9);
    if (stage.beat >= 1.5) {
      if (!stage.pressed) stage.combo = Math.floor(stage.combo * 0.8);
      stage.beat -= 1;
      stage.pressed = false;
    }
    stage.leap = Math.max(0, stage.leap - delta);
    if (stage.leap > 0) {
      stage.hero.x = clamp(stage.hero.x + Math.cos(stage.hero.facing) * 560 * delta, 20, stage.room.width - 20);
      stage.hero.y = clamp(stage.hero.y + Math.sin(stage.hero.facing) * 560 * delta, 30, stage.room.height - 12);
    }
    stage.crowd(delta, 30 + minutes * 100 + minutes * minutes * 34, (1 + minutes * 0.85 + Math.pow(minutes, 3) * 0.6) * lateHealth(minutes), [["debtor", 10], ["runaway", 3], ["ghost", minutes * 2], ["box", minutes * 1.5], ["brute", minutes * 0.35]], { power: (1 + minutes * 0.15) * latePower(minutes) });
  },
  press(stage) {
    if (stage.pressed || stage.pending || stage.over) return;
    stage.pressed = true;
    const miss = Math.abs(stage.beat - 1) * this.pace(stage);
    const hero = stage.hero;
    if (miss > 0.15) {
      stage.combo = Math.floor(stage.combo / 2);
      stage.label(hero.x, hero.y - 70, miss > 0 && stage.beat < 1 ? "zu früh" : "zu spät", "#ff8a7a", 18);
      Sound.play("bad");
      return;
    }
    const perfect = miss < 0.065;
    stage.combo += perfect ? 2 : 1;
    stage.best = Math.max(stage.best, stage.combo);
    stage.hits += 1;
    const big = stage.hits % 8 === 0;
    const power = (1 + stage.combo * 0.045) * stage.stats.damage * stage.stats.rate * (perfect ? 1.4 : 1);
    const radius = Math.min(430, (big ? 250 : 108) * stage.stats.area * (1 + Math.min(0.9, stage.combo * 0.008)));
    stage.pulse(hero.x, hero.y, radius, big ? "#ff6250" : perfect ? "#ffe08a" : "#d9b98c", big ? 0.5 : 0.3);
    stage.near(hero.x, hero.y, radius, foe => stage.strike(foe, (big ? 30 : 17) * power, { fromX: hero.x, fromY: hero.y, push: big ? 430 : 210 }));
    stage.label(hero.x, hero.y - 74, big ? "Amtssiegel!" : perfect ? "perfekt" : "gut", big ? "#ff8a7a" : "#ffe08a", big ? 30 : 18);
    stage.shake = big ? 9 : 3;
    stage.leap = hero.moving ? 0.13 : 0;
    hero.shield = Math.max(hero.shield, big ? 0.5 : 0.24);
    Sound.play(big ? "boom" : perfect ? "perfect" : "stamp", 1 + Math.min(0.8, stage.combo / 80));
  },
  killed(stage, foe) {
    stage.career.gain(stage, foe.value);
  },
  picked() {},
  died(stage) {
    stage.finish(`Längste Serie: ${stage.best}`, stage.kills, "abgestempelt");
  },
  steer(stage) {
    if (!stage.pressed && stage.beat >= 1 + (stage.slip || 0)) {
      stage.slip = between(-0.03, Math.random() < 0.12 ? 0.3 : 0.1);
      this.press(stage);
    }
    return stage.avoid(stage.nearest(stage.hero.x, stage.hero.y, 400), 0.9);
  },
  floor(stage, paint) {
    const radius = Math.min(430, 108 * stage.stats.area * (1 + Math.min(0.9, stage.combo * 0.008)));
    stage.ring(paint, stage.hero.x, stage.hero.y, radius, "rgba(255,215,106,.34)", 1, 2);
  },
  above(stage, paint) {
    const hero = stage.hero;
    const away = 1 - stage.beat;
    const exact = Math.abs(away) * this.pace(stage) < 0.065;
    stage.ring(paint, hero.x, hero.y, 44, exact ? "#ffffff" : "#ffcf5a", 1, exact ? 9 : 5);
    if (away > 0) {
      paint.globalAlpha = clamp(1.25 - away, 0, 1);
      stage.ring(paint, hero.x, hero.y, 44 + away * 120, "#f4f0ff", 1, 4);
      paint.globalAlpha = 1;
    }
    if (stage.combo > 2) stage.text(paint, hero.x, hero.y + 52, `Serie ${stage.combo}`, "#ffe08a", clamp(16 + stage.combo / 8, 16, 32));
  },
  hud(stage) {
    return { title: `Serie ${stage.combo}: Schaden x ${(1 + stage.combo * 0.045).toFixed(1).replace(".", ",")}`, share: stage.hits % 8 / 8, tone: "gold", facts: [[43, `Siegel in ${8 - stage.hits % 8}`], [123, `Stufe ${stage.career.level}`]] };
  }
});
