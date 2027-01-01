Loops.push({
  id: "warteschlange",
  name: "Bitte Nummer ziehen",
  line: "Die Warteschlange ist die Waffe",
  hero: 3,
  core: "Die Kundschaft will nicht zu dir, sondern zum Schalter. Mit Absperrbändern baust du die Schlange immer länger. Wer wartet, altert, und wer lange genug wartet, zerfällt zu Staub.",
  choice: "Jedes Band verlängert den Weg oder öffnet eine Abkürzung. Ganz zustellen darfst du den Schalter nicht, das wäre gegen die Vorschrift.",
  steps: [[26, "Absperren"], [121, "Warten lassen"], [122, "Reste eintreiben"], [123, "Mehr Band, mehr Andrang"]],
  fit: "Eigener Dungeon",
  fitText: "Das Amt von innen: eine Map, auf der du den Schalter verteidigst. Werkzeuge und Ausrüstung gelten weiter.",
  risk: "Bauen bremst das Tempo. Ein Dungeon mit dieser Regel reicht, als Kern des Spiels wäre es ein anderes Genre.",
  help: "Auf ein Feld klicken oder tippen setzt ein Absperrband oder nimmt es weg. Leertaste setzt eines unter die Figur. Bauen geht jederzeit.",
  action: { icon: 26, label: "Band setzen" },

  setup(stage) {
    stage.columns = 27;
    stage.rows = 17;
    stage.room = { width: 27 * 42, height: 17 * 42, floor: "wood" };
    stage.weapons = [stage.weapon("letter", { damage: 1.3 }), stage.weapon("gavel")];
    stage.desk = { column: 13, row: 8 };
    stage.hero.x = 13.5 * 42;
    stage.hero.y = 11 * 42;
    stage.hero.speed = 230;
    stage.walls = new Set();
    stage.stock = 64;
    stage.patience = 40;
    stage.aging = 1.25;
    stage.wave = 0;
    stage.pause = 9;
    stage.left = 0;
    stage.entries = [[0, 8], [26, 8], [13, 0], [13, 16]];
    stage.props.push({ figure: 62, x: 13.5 * 42, y: 9 * 42 - 4, scale: 1.1 });
    this.route(stage);
  },
  route(stage) {
    const steps = new Map();
    const start = stage.desk.column * 100 + stage.desk.row;
    steps.set(start, 0);
    const queue = [start];
    for (let index = 0; index < queue.length; index += 1) {
      const key = queue[index];
      const column = Math.floor(key / 100);
      const row = key % 100;
      for (const [side, lift] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nextColumn = column + side;
        const nextRow = row + lift;
        const next = nextColumn * 100 + nextRow;
        if (nextColumn < 0 || nextRow < 0 || nextColumn >= stage.columns || nextRow >= stage.rows || steps.has(next) || stage.walls.has(next)) continue;
        steps.set(next, steps.get(key) + 1);
        queue.push(next);
      }
    }
    return stage.steps = steps;
  },
  reachable: stage => stage.entries.every(([column, row]) => stage.steps.has(column * 100 + row)),
  length: stage => stage.entries.slice(0, stage.wave < 3 ? 2 : 4).reduce((sum, [column, row]) => sum + stage.steps.get(column * 100 + row), 0),
  toggle(stage, column, row, silent) {
    const key = column * 100 + row;
    const fixed = Math.abs(column - stage.desk.column) < 2 && Math.abs(row - stage.desk.row) < 2 || stage.entries.some(entry => entry[0] === column && entry[1] === row);
    if (column < 0 || row < 0 || column >= stage.columns || row >= stage.rows || fixed) return false;
    if (stage.walls.has(key)) {
      stage.walls.delete(key);
      stage.stock += 1;
      this.route(stage);
      return true;
    }
    if (stage.stock < 1) {
      if (!silent) stage.tell("Kein Absperrband mehr", "red");
      return false;
    }
    stage.walls.add(key);
    this.route(stage);
    const trapped = stage.foes.some(foe => !stage.steps.has(Math.floor(foe.x / 42) * 100 + Math.floor(foe.y / 42)));
    if (!this.reachable(stage) || trapped && !stage.auto) {
      stage.walls.delete(key);
      this.route(stage);
      if (!silent) stage.tell("Der Weg zum Schalter muss offen bleiben", "red");
      return false;
    }
    stage.stock -= 1;
    if (!silent) Sound.play("stamp");
    return true;
  },
  click(stage, spot) {
    this.toggle(stage, Math.floor(spot.x / 42), Math.floor(spot.y / 42));
  },
  press(stage) {
    this.click(stage, stage.hero);
  },
  step(stage, delta) {
    if (stage.left > 0) {
      stage.spawnRest += delta * (3 + stage.wave * 2.2);
      const doors = stage.entries.slice(0, stage.wave < 3 ? 2 : 4);
      while (stage.spawnRest >= 1 && stage.left > 0) {
        stage.spawnRest -= 1;
        stage.left -= 1;
        const [column, row] = pickOne(doors);
        const roll = Math.random();
        const kind = roll < 0.04 * stage.wave - 0.06 ? "safe" : roll < 0.3 ? "runaway" : "debtor";
        const foe = stage.spawn(kind, { x: column * 42 + between(8, 34), y: row * 42 + between(8, 34), health: 1.1 * Math.pow(1.3, stage.wave - 1) });
        if (foe) foe.lane = [between(-12, 12), between(-12, 12)];
      }
      return;
    }
    if (stage.foes.length && stage.wave) return;
    if (!stage.ready) {
      stage.ready = true;
      if (stage.wave) this.reward(stage);
      return;
    }
    stage.pause -= delta;
    if (stage.pause > 0) return;
    stage.ready = false;
    stage.wave += 1;
    stage.pause = 7;
    stage.left = Math.round(26 * Math.pow(1.34, stage.wave - 1));
    stage.tell(`Andrang ${stage.wave}: ${stage.left} Nummern gezogen`);
  },
  reward(stage) {
    stage.stock += 14;
    stage.offer(`Andrang ${stage.wave} abgearbeitet, dazu 14 Meter Band`, shuffled([
      { icon: 121, name: "Zähe Bearbeitung", text: "+45 % Alterung pro Feld", apply: () => stage.aging *= 1.45 },
      { icon: 26, name: "Großpackung", text: "+18 Absperrband", apply: () => stage.stock += 18 },
      { icon: 0, name: "Härterer Ton", text: "+60 % Schaden der Werkzeuge", apply: () => stage.stats.damage *= 1.6 },
      { icon: 11, name: "Kaffeepause", text: "+12 Geduld am Schalter", apply: () => stage.patience += 12 },
      { icon: 25, name: "Dienstglocke", text: "Neues Werkzeug oder +1 Anzahl", apply: () => stage.weapons.some(weapon => weapon.kind === "bell") ? stage.stats.amount += 1 : stage.weapons.push(stage.weapon("bell")) }
    ]).slice(0, 3));
  },
  moveFoe(stage, foe, delta) {
    const column = clamp(Math.floor(foe.x / 42), 0, stage.columns - 1);
    const row = clamp(Math.floor(foe.y / 42), 0, stage.rows - 1);
    const key = column * 100 + row;
    if (foe.cell !== key) {
      if (foe.cell !== undefined) foe.health -= stage.aging;
      foe.cell = key;
      foe.goal = this.next(stage, column, row);
      if (foe.health <= 0) {
        stage.kill(foe);
        return true;
      }
    }
    if (column === stage.desk.column && row === stage.desk.row) {
      foe.dead = true;
      stage.patience -= foe.kind === "safe" ? 3 : 1;
      stage.shake = Math.min(6, stage.shake + 2);
      stage.label(foe.x, foe.y - 50, "Beschwerde!", "#ff6a5e", 16);
      Sound.play("hurt");
      if (stage.patience <= 0) stage.finish("Der Schalter hat geschlossen", stage.wave, "Andrang überstanden");
      return true;
    }
    const lane = foe.lane || [0, 0];
    const goal = foe.goal || [stage.desk.column, stage.desk.row];
    const gapX = (goal[0] + 0.5) * 42 + lane[0] - foe.x;
    const gapY = (goal[1] + 0.5) * 42 + lane[1] - foe.y;
    const gap = Math.hypot(gapX, gapY) || 1;
    if (gap < 5) foe.cell = undefined;
    foe.facing = Math.atan2(gapY, gapX);
    const move = Math.min(gap, foe.speed * 1.25 * delta);
    foe.x += gapX / gap * move;
    foe.y += gapY / gap * move;
    return true;
  },
  next(stage, column, row) {
    let best = [stage.desk.column, stage.desk.row];
    let count = Infinity;
    for (const [side, lift] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const steps = stage.steps.get((column + side) * 100 + row + lift);
      if (steps === undefined || steps >= count) continue;
      count = steps;
      best = [column + side, row + lift];
    }
    return best;
  },
  killed() {},
  picked() {},
  hurt: () => true,
  died() {},
  steer(stage, delta) {
    stage.build = (stage.build || 0) + delta;
    if (stage.build > 0.07 && stage.stock > 0) {
      stage.build = 0;
      this.extend(stage);
    }
    const goal = stage.nearest(stage.desk.column * 42, stage.desk.row * 42, 700);
    return goal && distance(goal, stage.hero) > 90 ? { x: goal.x - stage.hero.x, y: goal.y - stage.hero.y } : { x: 0, y: 0 };
  },
  // The plan of the auto mode: long walls with a gap at alternating ends.
  plan() {
    const fields = [];
    const upright = (column, gap) => {
      for (let row = 0; row < 17; row += 1) if (row !== gap) fields.push([column, row]);
    };
    const level = (row, gap) => {
      for (let column = 10; column < 17; column += 1) if (column !== gap) fields.push([column, row]);
    };
    for (const [column, gap] of [[3, 16], [23, 0], [6, 0], [20, 16]]) upright(column, gap);
    for (const [row, gap] of [[2, 10], [14, 16], [5, 16], [11, 10]]) level(row, gap);
    for (const [column, gap] of [[9, 16], [17, 0]]) upright(column, gap);
    return fields;
  },
  extend(stage) {
    stage.plan = stage.plan || this.plan();
    while (stage.plan.length) {
      const [column, row] = stage.plan.shift();
      if (!stage.walls.has(column * 100 + row) && this.toggle(stage, column, row, true)) return;
    }
  },
  floor(stage, paint) {
    paint.strokeStyle = "rgba(255,226,180,.06)";
    paint.lineWidth = 1;
    paint.beginPath();
    for (let column = 1; column < stage.columns; column += 1) {
      paint.moveTo(column * 42, 0);
      paint.lineTo(column * 42, stage.room.height);
    }
    for (let row = 1; row < stage.rows; row += 1) {
      paint.moveTo(0, row * 42);
      paint.lineTo(stage.room.width, row * 42);
    }
    paint.stroke();
    const doors = stage.entries.slice(0, stage.wave < 2 ? 2 : 4);
    for (const [column, row] of doors) {
      stage.glowAt(paint, (column + 0.5) * 42, (row + 0.5) * 42, 60, "rgba(255,90,60,.7)");
      this.path(stage, paint, column, row);
    }
    stage.glowAt(paint, 13.5 * 42, 8.5 * 42, 110, "rgba(255,214,110,.55)");
  },
  path(stage, paint, startColumn, startRow) {
    let spot = [startColumn, startRow];
    paint.strokeStyle = "rgba(255,206,110,.5)";
    paint.lineWidth = 3;
    paint.setLineDash([3, 11]);
    paint.lineDashOffset = -stage.time * 22;
    paint.beginPath();
    for (let count = 0; count < 500; count += 1) {
      paint.lineTo((spot[0] + 0.5) * 42, (spot[1] + 0.5) * 42);
      if (spot[0] === stage.desk.column && spot[1] === stage.desk.row) break;
      spot = this.next(stage, spot[0], spot[1]);
    }
    paint.stroke();
    paint.setLineDash([]);
  },
  above(stage, paint) {
    const posts = [...stage.walls].map(key => [Math.floor(key / 100), key % 100]);
    paint.lineCap = "round";
    for (const [color, width, lift] of [["rgba(0,0,0,.4)", 6, 2], ["#a3162b", 6, 15], ["#e8475a", 2, 17]]) {
      paint.strokeStyle = color;
      paint.lineWidth = width;
      paint.beginPath();
      for (const [column, row] of posts) {
        const left = (column + 0.5) * 42;
        const top = (row + 0.5) * 42 + 8;
        for (const [side, down] of [[1, 0], [0, 1]]) {
          if (!stage.walls.has((column + side) * 100 + row + down)) continue;
          paint.moveTo(left, top - lift);
          paint.quadraticCurveTo(left + side * 21, top + down * 21 - lift + 7, left + side * 42, top + down * 42 - lift);
        }
      }
      paint.stroke();
    }
    for (const [column, row] of posts) {
      const left = (column + 0.5) * 42;
      const top = (row + 0.5) * 42 + 8;
      paint.fillStyle = "#3a2418";
      paint.fillRect(left - 8, top - 2, 16, 5);
      paint.fillStyle = "#d9a441";
      paint.fillRect(left - 3, top - 22, 6, 21);
      paint.fillStyle = "#ffe7a3";
      paint.fillRect(left - 3, top - 22, 2, 21);
      paint.beginPath();
      paint.arc(left, top - 24, 5, 0, TAU);
      paint.fill();
    }
    stage.text(paint, 13.5 * 42, 7 * 42 - 4, `Schalter: Geduld ${Math.max(0, stage.patience)}`, "#ffd76a", 15);
  },
  hud(stage) {
    const waiting = stage.left + stage.foes.length;
    return { title: waiting ? `Andrang ${stage.wave}: noch ${waiting} in der Schlange` : `Nächster Andrang in ${Math.ceil(Math.max(0, stage.pause))} Sekunden`, share: stage.patience / 40, tone: stage.patience < 12 ? "red" : "gold", facts: [[26, `${stage.stock} Band übrig`], [121, `Weg ${Math.round(this.length(stage) / (stage.wave < 3 ? 2 : 4))} Felder`]] };
  }
});
