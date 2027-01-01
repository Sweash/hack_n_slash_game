Loops.push({
  id: "mahnung",
  name: "Bestellte Kundschaft",
  line: "Du rufst die Masse selbst",
  hero: 1,
  core: "Von allein kommt niemand. Du verschickst Mahnungen und bestellst damit deine Gegner. Je mehr gleichzeitig vor dir stehen, desto mehr ist jeder einzelne wert.",
  choice: "Wie viel traust du dir zu? Das Amt erwartet außerdem einen Mindestandrang, und der steigt ohne Ende.",
  steps: [[21, "Mahnung verschicken"], [104, "Masse aufbauen"], [120, "Hoher Faktor kassieren"], [123, "Noch mehr bestellen"]],
  fit: "Zusatz für das ganze Spiel",
  fitText: "Ein Knopf neben den Stempeln reicht. Löst nebenbei das Problem der leeren Minuten, weil du das Tempo selbst bestimmst.",
  risk: "Der Mindestandrang muss fair steigen. Ist der Faktor zu großzügig, lohnt sich nur noch ein einziger Spielstil.",
  help: "1, 2 und 3 oder die Knöpfe unten verschicken Post. Die Leertaste schickt die einfache Mahnung, auch gedrückt gehalten.",

  setup(stage) {
    stage.room = { width: 2000, height: 1350, floor: "wood" };
    stage.weapons = [stage.weapon("letter"), stage.weapon("gavel")];
    stage.career = new Career(12, 1.24);
    stage.fees = 0;
    stage.sent = 0;
    stage.calm = 22;
    stage.top = 1;
    stage.rest = 0;
    for (let number = 0; number < 14; number += 1) stage.spawn("debtor");
  },
  factor: stage => 1 + Math.pow(stage.foes.length / 30, 1.15),
  minimum: stage => Math.min(600, 8 + stage.time * 0.55 + Math.pow(stage.time / 60, 2) * 14),
  send(stage, type) {
    if (stage.rest > 0 || stage.pending || stage.over) return;
    stage.rest = 0.3;
    stage.sent += 1;
    const minutes = stage.time / 60;
    const health = (1 + minutes * 0.7 + Math.pow(minutes, 3) * 0.14) * lateHealth(minutes);
    const grow = 1 + minutes * 0.5;
    const orders = { easy: [["debtor", 13 * grow], ["runaway", 4 * grow]], rich: [["safe", 7 * grow], ["box", 7 * grow]], hard: [["brute", 2 + minutes], ["ghost", 9 * grow], ["lawyer", 6 * grow]] };
    for (const [kind, count] of orders[type]) for (let number = 0; number < count; number += 1) stage.spawn(kind, { health, power: (1 + minutes * 0.12) * latePower(minutes) });
    stage.pulse(stage.hero.x, stage.hero.y, 210, "#ff8a7a");
    Sound.play("stamp");
  },
  press(stage) {
    this.send(stage, "easy");
  },
  holdable: true,
  buttons(stage) {
    return [
      { key: "1", icon: 21, label: "Mahnung", note: "viele Schwache", run: () => this.send(stage, "easy") },
      { key: "2", icon: 61, label: "Pfändung", note: "träge, aber reich", run: () => this.send(stage, "rich") },
      { key: "3", icon: 22, label: "Vorladung", note: "wenige Gefährliche", run: () => this.send(stage, "hard") }
    ];
  },
  step(stage, delta) {
    stage.rest = Math.max(0, stage.rest - delta);
    stage.hero.health = Math.min(stage.hero.top, stage.hero.health + delta * 1.2);
    stage.top = Math.max(stage.top, this.factor(stage));
    const low = stage.foes.length < this.minimum(stage);
    stage.calm = clamp(stage.calm + (low ? -delta : delta * 1.6), 0, 22);
    if (stage.calm <= 0) stage.finish("Zu wenig Andrang, das Amt spart dich weg", stage.fees, "Gebühren");
  },
  killed(stage, foe) {
    const value = foe.value * this.factor(stage);
    stage.fees += value;
    stage.drop(value > 20 ? 42 : value > 6 ? 41 : 40, foe.x, foe.y, value);
  },
  picked(stage, item) {
    stage.career.gain(stage, item.value);
  },
  died(stage) {
    stage.finish(`Überrannt bei Faktor ${stage.top.toFixed(1).replace(".", ",")}`, stage.fees, "Gebühren");
  },
  steer(stage) {
    const brave = stage.hero.health / stage.hero.top;
    if (stage.foes.length < this.minimum(stage) * 1.15 || brave > 0.85 && stage.foes.length < this.minimum(stage) * 2.2 && Math.random() < 0.02) this.send(stage, pickOne(["easy", "easy", "rich", "hard"]));
    const gem = stage.drops.length ? stage.drops[Math.floor(stage.time) % stage.drops.length] : null;
    return stage.avoid(gem, 1.15);
  },
  above(stage, paint) {
    const low = stage.foes.length < this.minimum(stage);
    if (low) stage.text(paint, stage.hero.x, stage.hero.y - 74, `Mehr Andrang! ${Math.ceil(stage.calm)}`, "#ff6a5e", 18);
  },
  hud(stage) {
    const minimum = Math.round(this.minimum(stage));
    return { title: `Andrang ${stage.foes.length}, Minimum ${minimum}, jeder zählt x ${this.factor(stage).toFixed(1).replace(".", ",")}`, share: stage.foes.length / (minimum * 2), tone: stage.foes.length < minimum ? "red" : "gold", facts: [[120, `${amountText(stage.fees)} Gebühren`], [123, `Stufe ${stage.career.level}`]] };
  }
});
