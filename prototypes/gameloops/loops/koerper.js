Loops.push({
  id: "koerper",
  name: "Körperpfändung",
  line: "Dein Leben ist das Leben der anderen",
  hero: 1,
  core: "Du hast keinen eigenen Körper mehr. Du pfändest einen Schuldner, kämpfst mit dessen Fähigkeiten und springst weiter, bevor er zerfällt. Der verlassene Körper explodiert.",
  choice: "Ein Grobian ist stark und langsam, ein Flüchtiger schnell und zerbrechlich. Je länger du bleibst, desto größer die Explosion, aber auch das Risiko.",
  steps: [[33, "Körper pfänden"], [122, "Mit ihm wüten"], [143, "Körper zerfällt"], [107, "Springen, Explosion"]],
  fit: "Eigener Dungeon oder Charakter",
  fitText: "Nutzt alle vorhandenen Figuren als Spielfiguren. Ein Lauf ohne Uniform wäre der passende Einstieg.",
  risk: "In der Masse verliert man sich leicht aus den Augen. Und die Ausrüstung bräuchte eine neue Bedeutung.",
  help: "Laufen und mit Leertaste, Klick oder Tippen in den markierten Körper springen. Springen heilt, denn der neue Körper ist frisch.",
  action: { icon: 107, label: "Springen" },

  bodies: {
    debtor: { name: "Schuldner", kind: "gavel", life: 60, speed: 185, scale: 1.1, damage: 1.1, rate: 1.3, area: 0.95 },
    runaway: { name: "Flüchtiger", kind: "coin", life: 42, speed: 275, scale: 1.15, damage: 1, rate: 1.5, area: 1 },
    ghost: { name: "Altschuld", kind: "bell", life: 70, speed: 205, scale: 1.1, damage: 1.5, rate: 1.1, area: 0.9 },
    lawyer: { name: "Anwalt", kind: "letter", life: 55, speed: 190, scale: 1.1, damage: 1.5, rate: 1.7, area: 1.1, amount: 2 },
    safe: { name: "Tresor", kind: "coin", life: 190, speed: 125, scale: 1.1, damage: 2.2, rate: 1, area: 1.5, amount: 2 },
    box: { name: "Aktenkiste", kind: "fire", life: 95, speed: 175, scale: 1.1, damage: 2, rate: 1.5, area: 1.25 },
    brute: { name: "Grobian", kind: "gavel", life: 260, speed: 140, scale: 1.1, damage: 4.5, rate: 0.9, area: 1.7 }
  },

  setup(stage) {
    stage.room = { width: 1900, height: 1300, floor: "wax" };
    stage.jumps = 0;
    stage.chain = 0;
    stage.right = 1;
    stage.rest = 0;
    stage.inside = 0;
    stage.seen = {};
    this.enter(stage, "debtor");
    for (let number = 0; number < 30; number += 1) stage.spawn(pickOne(["debtor", "runaway", "ghost", "lawyer"]), { x: between(100, 1800), y: between(100, 1200) });
    stage.foes = stage.foes.filter(foe => Math.hypot(foe.x - 950, foe.y - 650) > 190);
  },
  enter(stage, kind) {
    const body = this.bodies[kind];
    const grow = 1 + stage.time / 60 * 0.35;
    Object.assign(stage.hero, { figure: KINDS[kind].figure, size: KINDS[kind].size, scale: body.scale, speed: body.speed, health: body.life * grow, top: body.life * grow, shield: 0.7 });
    stage.weapons = [stage.weapon(body.kind, { damage: body.damage * stage.right, rate: body.rate, area: body.area, amount: (body.amount || 0) + Math.floor(stage.jumps / 12), wait: 0.1 })];
    stage.body = kind;
    stage.inside = 0;
    stage.took = 0;
    stage.seen[kind] = true;
  },
  step(stage, delta) {
    const minutes = stage.time / 60;
    const hero = stage.hero;
    stage.rest = Math.max(0, stage.rest - delta);
    stage.inside += delta;
    hero.health -= delta * hero.top * (0.045 + stage.inside * 0.007);
    stage.goal = this.find(stage);
    stage.crowd(delta, 46 + minutes * 105 + minutes * minutes * 36, (1 + minutes * 0.85 + Math.pow(minutes, 3) * 0.55) * lateHealth(minutes), [["debtor", 8], ["runaway", 3], ["ghost", 2], ["lawyer", 1.4], ["box", 1 + minutes], ["safe", 0.8 + minutes * 0.6], ["brute", 0.3 + minutes * 0.25]], { power: (1 + minutes * 0.14) * latePower(minutes) });
    if (hero.health <= 0) this.died(stage);
  },
  find(stage) {
    const hero = stage.hero;
    const aim = stage.pointerSpot;
    let best = null;
    let most = -Infinity;
    for (const foe of stage.foes) {
      const gap = distance(foe, hero);
      if (foe.dead || gap > 330 || gap < 40) continue;
      const turn = Math.cos(Math.atan2(foe.y - hero.y, foe.x - hero.x) - hero.facing);
      const score = aim ? -distance(foe, aim) + foe.value * 4 : turn * 120 + foe.value * 22 - gap * 0.35 + (foe.kind === stage.body ? -50 : 0);
      if (score <= most) continue;
      most = score;
      best = foe;
    }
    return best;
  },
  press(stage) {
    const goal = stage.goal;
    if (!goal || goal.dead || stage.rest > 0 || stage.pending) return;
    const hero = stage.hero;
    const left = { x: hero.x, y: hero.y };
    const force = 26 * stage.right * (1 + stage.took * 0.12) * (1 + stage.inside * 0.12);
    const radius = Math.min(300, 125 + stage.took * 5);
    stage.jumps += 1;
    stage.right *= 1.07;
    stage.rest = 0.5;
    goal.dead = true;
    hero.x = goal.x;
    hero.y = goal.y;
    for (let number = 1; number < 9; number += 1) stage.puff(left.x + (goal.x - left.x) * number / 9, left.y + (goal.y - left.y) * number / 9 - 20, 2, "#d79bff");
    this.enter(stage, goal.kind);
    stage.blast(left.x, left.y, radius, force, "#d79bff");
    stage.label(hero.x, hero.y - 74, this.bodies[goal.kind].name, "#e6c2ff", 20);
    Sound.play("boom");
  },
  killed(stage) {
    stage.took += 1;
  },
  picked() {},
  died(stage) {
    stage.finish(`Im ${this.bodies[stage.body].name} zerfallen`, stage.jumps, "Körper gepfändet");
  },
  steer(stage) {
    stage.pointerSpot = null;
    if (stage.hero.health < stage.hero.top * 0.38) this.press(stage);
    return stage.avoid(null, 0.9);
  },
  above(stage, paint) {
    const hero = stage.hero;
    stage.glowAt(paint, hero.x, hero.y - 20, 70, "rgba(200,120,255,.5)");
    Art.icon(paint, 70, hero.x, hero.y - (stage.body === "brute" ? 86 : 64), 34);
    if (!stage.goal || stage.goal.dead) return;
    const ready = stage.rest <= 0;
    stage.ring(paint, stage.goal.x, stage.goal.y, stage.goal.size + 15, ready ? "#d79bff" : "#77688a", 1, 5);
    paint.strokeStyle = "rgba(215,155,255,.45)";
    paint.lineWidth = 3;
    paint.setLineDash([4, 9]);
    paint.beginPath();
    paint.moveTo(hero.x, hero.y);
    paint.lineTo(stage.goal.x, stage.goal.y);
    paint.stroke();
    paint.setLineDash([]);
    stage.text(paint, stage.goal.x, stage.goal.y - 62, this.bodies[stage.goal.kind].name, "#e6c2ff", 15);
  },
  hud(stage) {
    return { title: `${this.bodies[stage.body].name} zerfällt, Explosion x ${((1 + stage.took * 0.12) * (1 + stage.inside * 0.12)).toFixed(1).replace(".", ",")}`, share: stage.hero.health / stage.hero.top, tone: stage.hero.health < stage.hero.top * 0.35 ? "red" : "violet", facts: [[33, `${stage.jumps} gepfändet`], [0, `Stärke x ${stage.right.toFixed(1).replace(".", ",")}`]] };
  }
});
