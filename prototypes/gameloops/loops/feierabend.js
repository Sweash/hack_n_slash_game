Loops.push({
  id: "feierabend",
  name: "Gestundet",
  line: "Zeit ist Leben, Währung und Gegner",
  hero: 1,
  core: "Es gibt nur eine Zahl: deine Restzeit. Sie ist Leben und Geldbeutel zugleich. Jeder Schuldner zahlt in Sekunden, jeder Treffer kostet welche, und auch jede Verbesserung bezahlst du mit Lebenszeit.",
  choice: "Die Uhr läuft immer schneller. Du musst investieren, aber jeder Kauf bringt dich näher an das Ende.",
  steps: [[122, "Sekunden erbeuten"], [121, "Uhr läuft schneller"], [65, "Sekunden ausgeben"], [123, "Mehr Ertrag pro Sekunde"]],
  fit: "Modus für die Arena",
  fitText: "Kurze Läufe von drei bis acht Minuten mit Rekordjagd. In der Arena wäre das die Alternative zu Wellen.",
  risk: "Durchgehender Druck ohne Pause. Für Läufe über 20 Minuten wohl zu anstrengend.",
  help: "Auf einer Platte stehen bleiben, um mit Sekunden zu bezahlen. Bei null ist Feierabend.",
  noBar: true,

  setup(stage) {
    stage.room = { width: 1700, height: 1150, floor: "tile" };
    stage.weapons = [stage.weapon("gavel", { damage: 1.5, rate: 1.3 }), stage.weapon("coin", { damage: 1.3 })];
    stage.clock = 50;
    stage.spent = 0;
    const wares = [
      { name: "Schaden", icon: 0, buy: () => stage.stats.damage *= 1.42 },
      { name: "Tempo", icon: 1, buy: () => stage.stats.rate *= 1.28 },
      { name: "Fläche", icon: 2, buy: () => stage.stats.area *= 1.17 },
      { name: "Lauftempo", icon: 12, buy: () => stage.hero.speed *= 1.08 },
      { name: "Werkzeug", icon: 35, buy: () => this.tool(stage) }
    ];
    const spots = [[850, 250], [1330, 440], [1180, 880], [520, 880], [370, 440]];
    stage.pads = wares.map((ware, number) => ({ ...ware, x: spots[number][0], y: spots[number][1], price: 9, share: 0 }));
  },
  tool(stage) {
    const fresh = Object.keys(WEAPONS).filter(kind => !stage.weapons.some(weapon => weapon.kind === kind));
    if (fresh.length) stage.weapons.push(stage.weapon(pickOne(fresh)));
    else stage.stats.amount += 1;
  },
  pace: stage => (1 + stage.time / 75 + Math.pow(stage.time / 160, 2)) * latePower(stage.time / 60),
  step(stage, delta) {
    const minutes = stage.time / 60;
    stage.clock -= delta * this.pace(stage);
    stage.crowd(delta, 44 + minutes * 105 + minutes * minutes * 40, (0.8 + minutes * 0.7 + Math.pow(minutes, 3) * 0.22) * lateHealth(minutes), [["debtor", 10], ["runaway", 4], ["box", minutes * 1.6], ["safe", minutes], ["brute", minutes * 0.3]]);
    for (const pad of stage.pads) {
      const inside = distance(pad, stage.hero) < 62 && stage.clock > pad.price * (1 - pad.share) + 1;
      if (!inside) {
        pad.share = Math.max(0, pad.share - delta * 0.15);
        continue;
      }
      const part = Math.min(1 - pad.share, delta / 0.8);
      pad.share += part;
      stage.clock -= part * pad.price;
      stage.spent += part * pad.price;
      if (pad.share < 1) continue;
      pad.share = 0;
      pad.price *= 1.33;
      pad.buy();
      stage.label(pad.x, pad.y - 60, `${pad.name} gekauft`, "#8ff08a", 19);
      stage.blast(pad.x, pad.y, 170, 14 * stage.stats.damage, "#8ff0c4");
      Sound.play("good");
    }
    if (stage.clock <= 0) stage.finish("Die Uhr steht still", stage.time, "Sekunden durchgehalten");
  },
  hurt(stage, amount) {
    const loss = 0.9 + amount * 0.13;
    stage.clock -= loss;
    stage.label(stage.hero.x, stage.hero.y - 60, `-${loss.toFixed(1).replace(".", ",")} s`, "#ff6a5e", 18);
    return true;
  },
  killed(stage, foe) {
    const gain = 0.24 * Math.pow(foe.value, 0.8);
    stage.clock = Math.min(180, stage.clock + gain);
    if (stage.labels.length < 30) stage.label(foe.x, foe.y - 50, `+${gain.toFixed(1).replace(".", ",")} s`, "#8ff0c4", 14);
  },
  picked() {},
  died() {},
  steer(stage) {
    const pad = stage.pads.filter(entry => entry.price < stage.clock - 20).sort((left, right) => left.price - right.price || distance(left, stage.hero) - distance(right, stage.hero))[0];
    if (pad && distance(pad, stage.hero) < 40) return { x: 0, y: 0 };
    return stage.avoid(pad, pad ? 0.6 : 0.9);
  },
  floor(stage, paint) {
    for (const pad of stage.pads) {
      const open = pad.price < stage.clock - 1;
      stage.glowAt(paint, pad.x, pad.y, 110, open ? "rgba(90,235,180,.42)" : "rgba(120,110,130,.2)");
      stage.ring(paint, pad.x, pad.y, 62, open ? "#58c99a" : "#6a6470", 1, 4);
      if (pad.share > 0) stage.ring(paint, pad.x, pad.y, 62, "#d9ffe9", pad.share, 9);
      Art.icon(paint, pad.icon, pad.x, pad.y - 4, 50);
    }
  },
  above(stage, paint) {
    for (const pad of stage.pads) stage.text(paint, pad.x, pad.y + 38, `${pad.name} ${Math.ceil(pad.price)} s`, pad.price < stage.clock - 1 ? "#d9ffe9" : "#b9adb4", 14);
    stage.text(paint, stage.hero.x, stage.hero.y + 28, `${Math.max(0, stage.clock).toFixed(1).replace(".", ",")} s`, stage.clock < 12 ? "#ff6a5e" : "#d9ffe9", 19);
  },
  hud(stage) {
    return { title: `Restzeit ${Math.max(0, stage.clock).toFixed(1).replace(".", ",")} Sekunden, Uhr läuft x ${this.pace(stage).toFixed(1).replace(".", ",")}`, share: stage.clock / 90, tone: stage.clock < 12 ? "red" : "green", facts: [[65, `${Math.round(stage.spent)} s investiert`]] };
  }
});
