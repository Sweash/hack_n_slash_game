Loops.push({
  id: "auf-pump",
  name: "Alles auf Pump",
  line: "Macht sofort, Rechnung später",
  hero: 3,
  core: "Stufenaufstiege gibt es nicht. Du leihst dir jederzeit Stärke, sofort und ohne Obergrenze. Die Schulden wachsen mit Zinsen, und alle 25 Sekunden ist eine Rate fällig.",
  choice: "Früh viel leihen bringt den Schneeball ins Rollen. Platzt eine Rate, kommt der Kredithai und pfändet dein bestes Stück.",
  steps: [[120, "Kredit aufnehmen"], [0, "Stärker eintreiben"], [32, "Zinsen laufen"], [121, "Rate zahlen oder Hai"]],
  fit: "Ersetzt den Stufenaufstieg",
  fitText: "Das Regal sammelt Zinsen für dich, hier laufen sie gegen dich. Als Dungeon Regel oder Charakter sofort denkbar.",
  risk: "Schulden ohne Ende können sich lähmend anfühlen. Der Hai muss besiegbar bleiben, damit eine geplatzte Rate spannend ist und nicht das Ende.",
  help: "Mit 1, 2, 3 und 4 oder den Knöpfen unten leihen, auch mitten im Kampf. Münzen tilgen von selbst.",

  setup(stage) {
    stage.room = { width: 2100, height: 1400, floor: "tile" };
    stage.weapons = [stage.weapon("letter")];
    stage.debt = 0;
    stage.cash = 0;
    stage.paid = 0;
    stage.missed = 0;
    stage.due = 25;
    stage.loans = [];
    stage.lent = 0;
  },
  price(stage) {
    return Math.round(16 * Math.pow(1.17, stage.lent));
  },
  offers: [
    { key: "1", icon: 0, name: "Schaden", gain: stage => stage.stats.damage *= 1.3, lose: stage => stage.stats.damage /= 1.3 },
    { key: "2", icon: 1, name: "Tempo", gain: stage => stage.stats.rate *= 1.2, lose: stage => stage.stats.rate /= 1.2 },
    { key: "3", icon: 2, name: "Fläche", gain: stage => stage.stats.area *= 1.16, lose: stage => stage.stats.area /= 1.16 }
  ],
  lend(stage, offer) {
    stage.debt += this.price(stage);
    stage.lent += 1;
    offer.gain(stage);
    stage.loans.push(offer);
    stage.label(stage.hero.x, stage.hero.y - 70, `${offer.name} geliehen`, "#8ff08a", 17);
    Sound.play("good");
  },
  tool(stage) {
    const kind = Object.keys(WEAPONS).find(name => !stage.weapons.some(weapon => weapon.kind === name));
    const price = this.price(stage) * 2;
    stage.debt += price;
    stage.lent += 2;
    const weapon = kind ? stage.weapon(kind) : null;
    if (weapon) stage.weapons.push(weapon);
    else stage.stats.amount += 1;
    const label = kind ? WEAPONS[kind].name : "Durchschlag";
    stage.loans.push({ name: label, lose: () => weapon ? stage.weapons = stage.weapons.filter(entry => entry !== weapon) : stage.stats.amount -= 1 });
    stage.label(stage.hero.x, stage.hero.y - 70, `${label} geliehen`, "#8ff08a", 17);
    Sound.play("good");
  },
  buttons(stage) {
    const price = amountText(this.price(stage));
    return [
      ...this.offers.map(offer => ({ key: offer.key, icon: offer.icon, label: offer.name, note: `${price} leihen`, run: () => this.lend(stage, offer) })),
      { key: "4", icon: 35, label: "Werkzeug", note: `${amountText(this.price(stage) * 2)} leihen`, run: () => this.tool(stage) }
    ];
  },
  rate: stage => Math.ceil(stage.debt * 0.3),
  step(stage, delta) {
    const minutes = stage.time / 60;
    stage.debt *= 1 + delta * 0.006;
    stage.hero.health = Math.min(stage.hero.top, stage.hero.health + delta * 1.1);
    stage.crowd(delta, 18 + minutes * 95 + minutes * minutes * 36, (1 + minutes * 0.9 + Math.pow(minutes, 3) * 0.34) * lateHealth(minutes), [["debtor", 10], ["runaway", 3], ["ghost", minutes * 1.6], ["safe", minutes * 1.2], ["brute", minutes * 0.3]], { power: (1 + minutes * 0.16) * latePower(minutes) });
    stage.due -= delta;
    if (stage.due > 0) return;
    stage.due = 25;
    this.collect(stage);
  },
  collect(stage) {
    const rate = this.rate(stage);
    if (!rate) return;
    if (stage.cash >= rate) {
      stage.cash -= rate;
      stage.debt -= rate;
      stage.paid += rate;
      stage.heal(6);
      stage.tell(`Rate über ${amountText(rate)} bezahlt`);
      Sound.play("perfect");
      return;
    }
    stage.missed += 1;
    stage.tell("Rate geplatzt: der Kredithai kommt", "red");
    stage.shake = 8;
    Sound.play("boom");
    stage.spawn("shark", { health: (0.5 + stage.missed * 0.4) * (1 + stage.time / 60 * 0.9), power: 0.8 });
  },
  hurt(stage) {
    const shark = stage.foes.find(foe => foe.boss && !foe.dead && distance(foe, stage.hero) < 80);
    if (!shark || !stage.loans.length) return false;
    const loan = stage.loans.pop();
    loan.lose(stage);
    stage.tell(`Gepfändet: ${loan.name}`, "red");
    shark.pushX = (shark.x - stage.hero.x) * 9;
    shark.pushY = (shark.y - stage.hero.y) * 9;
    stage.hero.shield = 1.6;
    return true;
  },
  killed(stage, foe) {
    if (foe.boss) {
      stage.debt *= 0.5;
      stage.tell("Kredithai erledigt: halbe Schulden erlassen");
    }
    stage.drop(33, foe.x, foe.y, foe.value);
  },
  picked(stage, item) {
    stage.cash += item.value;
  },
  died(stage) {
    stage.finish(`Zahlungsunfähig mit ${amountText(stage.debt)} Schulden`, stage.paid, "getilgt");
  },
  steer(stage, delta) {
    stage.borrow = (stage.borrow || 0) + delta;
    const wanted = 2 + stage.time / 6;
    if (stage.borrow > 1.2 && stage.loans.length < wanted && this.rate(stage) < stage.cash * 1.2 + 30 + stage.time * 1.5) {
      stage.borrow = 0;
      if (Math.random() < 0.22 && stage.weapons.length < 5) this.tool(stage);
      else this.lend(stage, pickOne(this.offers));
    }
    return stage.avoid(null, 1.15);
  },
  hud(stage) {
    const rate = this.rate(stage);
    const safe = stage.cash >= rate;
    return { title: rate ? `Rate ${amountText(rate)} in ${Math.ceil(stage.due)} Sekunden, Bargeld ${amountText(stage.cash)}` : "Noch schuldenfrei: leih dir etwas", share: rate ? stage.cash / rate : 1, tone: safe ? "green" : "red", facts: [[32, `${amountText(stage.debt)} Schulden`]] };
  }
});
