Loops.push({
  id: "geldsack",
  name: "Der schwere Sack",
  line: "Gier als Lautstärkeregler",
  hero: 0,
  core: "Jeder Schuldner lässt Münzen fallen, und die landen in deinem Sack. Der Sack macht dich langsamer und lockt mehr Kundschaft an. Erst an der Kasse wird daraus Macht.",
  choice: "Eine große Einzahlung ist mehr wert als drei kleine. Wer mit vollem Sack stirbt, hat nichts davon.",
  steps: [[22, "Eintreiben"], [120, "Sack füllt sich"], [104, "Masse wächst"], [150, "Einzahlen, stärker werden"]],
  fit: "Zusatz für das ganze Spiel",
  fitText: "Die Gebühren im Lauf werden zum Sack, die Altäre zu Kassen. Passt auf jede Map.",
  risk: "Wer nie gierig wird, erlebt ein normales Survivors Spiel. Die Belohnung für große Säcke muss deutlich sichtbar sein.",
  help: "Laufen mit WASD oder Pfeiltasten. Im leuchtenden Kreis stehen bleiben, um einzuzahlen.",

  setup(stage) {
    stage.room = { width: 2300, height: 1500, floor: "wood" };
    stage.weapons = [stage.weapon("gavel", { damage: 1.4 }), stage.weapon("letter", { damage: 1.3, amount: 1 })];
    stage.sack = 0;
    stage.banked = 0;
    stage.visits = 0;
    stage.progress = 0;
    stage.counters = [[360, 300], [1940, 320], [1150, 1240], [380, 1180], [1950, 1200]].map(([left, top]) => ({ figure: 62, x: left, y: top, scale: 1.25 }));
    stage.props.push(...stage.counters);
    stage.open = stage.counters[2];
  },
  grade(sack) {
    return Math.floor(Math.pow(sack / 40, 0.72));
  },
  step(stage, delta) {
    const minutes = stage.time / 60;
    const pull = 1 + Math.min(1.6, stage.sack / 500);
    stage.hero.speed = 205 * Math.max(0.56, 1 - Math.pow(stage.sack, 0.62) / 150);
    stage.hero.health = Math.min(stage.hero.top, stage.hero.health + delta * 1.3);
    stage.crowd(delta, (20 + minutes * 62 + minutes * minutes * 26) * pull, (1 + minutes * 0.5 + Math.pow(minutes, 3) * 0.13) * lateHealth(minutes), [["debtor", 10], ["runaway", 3], ["box", minutes * 1.5], ["safe", minutes * 1.3], ["brute", minutes * 0.3]], { power: (1 + minutes * 0.2) * latePower(minutes) });
    const spot = { x: stage.open.x, y: stage.open.y + 56 };
    const close = distance(stage.hero, spot) < 72;
    stage.progress = clamp(stage.progress + (close && this.grade(stage.sack) ? delta / 1.4 : -delta), 0, 1);
    if (stage.progress >= 1) this.pay(stage);
  },
  pay(stage) {
    const grade = this.grade(stage.sack);
    const sum = stage.sack;
    stage.banked += sum;
    stage.visits += 1;
    stage.sack = 0;
    stage.progress = 0;
    stage.blast(stage.hero.x, stage.hero.y, 260, 20 * stage.stats.damage * grade, "#ffd36b");
    stage.open = pickOne(stage.counters.filter(counter => counter !== stage.open && distance(counter, stage.open) > 700));
    const forms = Forms.draw(stage).map(form => ({ ...form, text: form.text === "Neues Werkzeug" ? `Neues Werkzeug und ${(grade - 1) * 14} % Schaden` : `${form.text}, ${grade} mal`, apply: () => this.sign(stage, form, grade) }));
    stage.offer(`${amountText(sum)} Gebühren eingezahlt: Wirkung x ${grade}`, forms);
  },
  sign(stage, form, grade) {
    if (form.text === "Neues Werkzeug") {
      form.apply();
      stage.stats.damage *= 1 + (grade - 1) * 0.14;
      return;
    }
    for (let count = 0; count < grade; count += 1) form.apply();
  },
  killed(stage, foe) {
    stage.drop(33, foe.x, foe.y, foe.value * 2);
  },
  picked(stage, item) {
    stage.sack += item.value;
  },
  died(stage) {
    stage.finish(`Mit ${amountText(stage.sack)} Gebühren im Sack umgefallen`, stage.banked, "eingezahlt");
  },
  steer(stage) {
    const goal = this.grade(stage.sack) >= 3 + stage.visits * 0.6 || stage.hero.health < 45 && stage.sack > 50 ? { x: stage.open.x, y: stage.open.y + 56 } : null;
    return goal && distance(stage.hero, goal) < 50 ? { x: 0, y: 0 } : stage.avoid(goal, goal ? 0.7 : 1);
  },
  floor(stage, paint) {
    for (const counter of stage.counters) {
      const open = counter === stage.open;
      paint.globalAlpha = open ? 1 : 0.25;
      if (open) stage.glowAt(paint, counter.x, counter.y + 56, 150, "rgba(255,206,92,.6)");
      stage.ring(paint, counter.x, counter.y + 56, 72, open ? "#ffd76a" : "#8b7a72", 1, 3);
      if (open && stage.progress > 0) stage.ring(paint, counter.x, counter.y + 56, 72, "#8ff08a", stage.progress, 9);
      paint.globalAlpha = 1;
    }
  },
  above(stage, paint) {
    const size = 15 + Math.min(34, Math.pow(stage.sack, 0.45) * 1.5);
    if (stage.sack) Art.icon(paint, 120, stage.hero.x, stage.hero.y - 66 - size / 3, size * 1.5);
    stage.text(paint, stage.open.x, stage.open.y - 52, "Kasse offen", "#ffd76a");
    stage.pointer(paint, stage.open, 150);
  },
  hud(stage) {
    const grade = this.grade(stage.sack);
    const next = Math.pow(grade + 1, 1 / 0.72) * 40;
    return { title: grade ? `Im Sack ${amountText(stage.sack)}: nächste Einzahlung wirkt x ${grade}` : `Im Sack ${amountText(stage.sack)}: noch zu wenig für die Kasse`, share: stage.sack / next, facts: [[150, `${amountText(stage.banked)} eingezahlt`]] };
  }
});
