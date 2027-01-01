Loops.push({
  id: "doppelschicht",
  name: "Doppelschicht",
  line: "Du bist deine eigene Armee",
  hero: 0,
  core: "Eine Schicht dauert 20 Sekunden, dann springt die Uhr zurück. Alle früheren Schichten laufen als Geister noch einmal mit und kämpfen an deiner Seite. Dafür kommen jedes Mal mehr Schuldner.",
  choice: "Wo du heute stehst, steht morgen dein Geist. Geister nahe beieinander arbeiten im Team und treffen härter.",
  steps: [[121, "20 Sekunden kämpfen"], [65, "Zeit zurück"], [35, "Geist kommt dazu"], [104, "Mehr Andrang"]],
  fit: "Eigener Modus",
  fitText: "Die Bosse und Werkzeuge bleiben, nur die Uhr ist neu. Könnte als Ritual in der Lobby freigeschaltet werden.",
  risk: "Mit 15 Geistern wird es schwer zu lesen, und der Lauf braucht einen kurzen Zeitschnitt statt 20 Minuten am Stück.",
  help: "Laufen, das Werkzeug schlägt selbst zu. Die Quote der Schicht muss erfüllt sein, bevor die Uhr abläuft.",

  setup(stage) {
    stage.room = { width: 1500, height: 1000, floor: "wax" };
    stage.length = 20;
    stage.shift = 1;
    stage.records = [];
    stage.counted = 0;
    this.begin(stage, stage.weapon("gavel", { damage: 1.5 }));
  },
  quota: stage => Math.round(16 * Math.pow(1.33, stage.shift - 1)),
  begin(stage, weapon) {
    stage.foes = [];
    stage.shots = [];
    stage.zones = [];
    stage.clock = 0;
    stage.counted = 0;
    stage.weapons = [weapon];
    stage.record = { weapon: { ...weapon }, path: [], figure: stage.hero.figure };
    stage.hero.health = stage.hero.top;
    stage.hero.x = stage.room.width / 2;
    stage.hero.y = stage.room.height / 2;
    stage.actors = stage.records.map(record => ({ record, x: stage.hero.x, y: stage.hero.y, figure: record.figure, size: 14, facing: 0, stride: 0, ghostly: true, tone: "#8fe3ff", weapon: { ...record.weapon, wait: 0.2 }, moving: true }));
    stage.rewind = 0.6;
    for (let number = 0; number < 12 + stage.shift * 7; number += 1) this.enter(stage);
  },
  enter(stage) {
    const side = Math.floor(Math.random() * 4);
    const along = Math.random();
    const spot = side < 2 ? { x: along * stage.room.width, y: side ? stage.room.height - 12 : 16 } : { x: side === 2 ? 12 : stage.room.width - 12, y: along * stage.room.height };
    const roll = Math.random();
    const kind = roll < 0.03 * stage.shift - 0.06 ? "safe" : roll < 0.28 ? "runaway" : roll < 0.4 ? "ghost" : "debtor";
    const foe = stage.spawn(kind, { ...spot, health: 0.8 * Math.pow(1.16, stage.shift - 1), power: 0.8 });
    if (foe && stage.actors.length && Math.random() < 0.72) foe.target = pickOne(stage.actors);
  },
  step(stage, delta) {
    stage.clock += delta;
    stage.rewind = Math.max(0, stage.rewind - delta);
    const wanted = Math.min(900, 26 * Math.pow(1.3, stage.shift - 1) * (0.5 + stage.clock / stage.length));
    stage.spawnRest = Math.min(40, stage.spawnRest + delta * (6 + wanted * 0.35));
    while (stage.spawnRest >= 1) {
      stage.spawnRest -= 1;
      if (stage.foes.length < wanted) this.enter(stage);
    }
    stage.record.path.push([Math.round(stage.hero.x), Math.round(stage.hero.y)]);
    for (const actor of stage.actors) {
      const point = actor.record.path[Math.min(actor.record.path.length - 1, stage.record.path.length - 1)];
      if (!point) continue;
      actor.moving = Math.hypot(point[0] - actor.x, point[1] - actor.y) > 0.3;
      if (actor.moving) actor.facing = Math.atan2(point[1] - actor.y, point[0] - actor.x);
      actor.stride += actor.moving ? delta * 10 : 0;
      actor.x = point[0];
      actor.y = point[1];
      const mates = stage.actors.filter(other => other !== actor && distance(other, actor) < 110).length + (distance(stage.hero, actor) < 110 ? 1 : 0);
      actor.mates = mates;
      actor.boost = 1 + mates * 0.25;
      stage.fire(actor, actor.weapon, delta);
    }
    stage.hero.boost = 1 + stage.actors.filter(actor => distance(stage.hero, actor) < 110).length * 0.25;
    if (stage.clock >= stage.length) this.end(stage);
  },
  end(stage) {
    if (stage.counted < this.quota(stage)) {
      stage.finish(`Quote verfehlt: ${stage.counted} von ${this.quota(stage)}`, stage.shift - 1, "Schichten geschafft");
      return;
    }
    stage.records.push(stage.record);
    if (stage.records.length > 24) stage.records.shift();
    stage.shift += 1;
    const names = [0, 1, 2, 3];
    const level = 1.5 * Math.pow(1.12, stage.shift - 1);
    stage.offer(`Schicht ${stage.shift - 1} geschafft: Werkzeug für die nächste wählen`, shuffled(Object.keys(WEAPONS)).slice(0, 3).map(kind => ({
      icon: WEAPONS[kind].icon,
      name: WEAPONS[kind].name,
      text: `Schaden x ${level.toFixed(1).replace(".", ",")}, bleibt als Geist`,
      apply: () => {
        stage.hero.figure = names[stage.shift % 4];
        this.begin(stage, stage.weapon(kind, { damage: level, amount: Math.floor(stage.shift / 5) }));
      }
    })));
  },
  killed(stage) {
    stage.counted += 1;
  },
  picked() {},
  died(stage) {
    stage.finish("Mitten in der Schicht umgefallen", stage.shift - 1, "Schichten geschafft");
  },
  steer(stage) {
    const friend = stage.actors[0];
    return stage.avoid(friend ? { x: friend.x + 60, y: friend.y + 40 } : null, 1.3);
  },
  floor(stage, paint) {
    stage.glowAt(paint, 750, 500, 330, "rgba(90,170,255,.28)");
    paint.save();
    paint.translate(750, 500);
    paint.scale(1, 0.72);
    paint.strokeStyle = "rgba(255,226,180,.16)";
    paint.lineWidth = 6;
    for (let hour = 0; hour < 12; hour += 1) {
      const angle = hour / 12 * TAU;
      paint.beginPath();
      paint.moveTo(Math.cos(angle) * 250, Math.sin(angle) * 250);
      paint.lineTo(Math.cos(angle) * 285, Math.sin(angle) * 285);
      paint.stroke();
    }
    const angle = stage.clock / stage.length * TAU - Math.PI / 2;
    paint.strokeStyle = "rgba(143,227,255,.5)";
    paint.beginPath();
    paint.moveTo(0, 0);
    paint.lineTo(Math.cos(angle) * 240, Math.sin(angle) * 240);
    paint.stroke();
    paint.restore();
    paint.strokeStyle = "rgba(143,227,255,.3)";
    paint.lineWidth = 2;
    for (const actor of stage.actors) {
      if (!actor.mates) continue;
      for (const other of [...stage.actors, stage.hero]) {
        if (other === actor || distance(other, actor) > 110) continue;
        paint.beginPath();
        paint.moveTo(actor.x, actor.y);
        paint.lineTo(other.x, other.y);
        paint.stroke();
      }
    }
  },
  above(stage, paint) {
    if (stage.rewind <= 0) return;
    paint.fillStyle = `rgba(143,210,255,${stage.rewind * 0.7})`;
    paint.fillRect(0, 0, stage.room.width, stage.room.height);
  },
  hud(stage) {
    const quota = this.quota(stage);
    return { title: `Schicht ${stage.shift}: ${Math.min(stage.counted, quota)} von ${quota}, noch ${Math.ceil(stage.length - stage.clock)} Sekunden`, share: stage.counted / quota, tone: stage.counted >= quota ? "green" : "blue", facts: [[35, `${stage.records.length} Geister`], [0, `Team x ${(stage.hero.boost || 1).toFixed(2).replace(".", ",")}`]] };
  }
});
