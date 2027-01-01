Loops.push({
  id: "aktenkoffer",
  name: "Der Aktenkoffer",
  line: "Packen ist der halbe Kampf",
  hero: 3,
  core: "Zwischen kurzen Wellen packst du deinen Koffer. Nur was hineinpasst, kämpft mit. Hilfsmittel verstärken ihre Nachbarn, und zwei gleiche Teile verschmelzen zu einem stärkeren.",
  choice: "Platz ist das knappe Gut. Der große Hammer oder drei kleine Briefe um eine Lupe herum?",
  steps: [[149, "Welle überstehen"], [136, "Drei Teile erhalten"], [137, "Packen und verschmelzen"], [15, "Koffer wächst"]],
  fit: "Ersetzt Ausrüstung im Lauf",
  fitText: "Ausrüstung und Siegel liegen schon im Spiel. Der Koffer macht aus beiden ein sichtbares Puzzle.",
  risk: "Jede Packpause unterbricht das Gemetzel. Auf dem Gamepad braucht das Packen eine eigene, schnelle Bedienung.",
  help: "Teil anklicken, dann ein Feld im Koffer anklicken. Gleiches auf Gleiches verschmilzt. Die Pfeile zeigen, wer wen verstärkt.",

  parts: {
    gavel: { name: "Hammer", icon: 20, wide: 1, tall: 2, weapon: "gavel" },
    letter: { name: "Mahnbriefe", icon: 21, wide: 1, tall: 1, weapon: "letter" },
    bell: { name: "Dienstglocke", icon: 25, wide: 2, tall: 2, weapon: "bell" },
    fire: { name: "Brennende Akten", icon: 24, wide: 2, tall: 1, weapon: "fire" },
    bolt: { name: "Kettenbrief", icon: 31, wide: 2, tall: 1, weapon: "bolt" },
    coin: { name: "Kleingeld", icon: 23, wide: 1, tall: 1, weapon: "coin" },
    ink: { name: "Stempelkissen", icon: 0, wide: 1, tall: 1, help: "damage", share: 0.4, text: "Nachbarn +40 % Schaden" },
    coffee: { name: "Kaffee", icon: 1, wide: 1, tall: 1, help: "rate", share: 0.3, text: "Nachbarn +30 % Tempo" },
    lens: { name: "Lupe", icon: 2, wide: 1, tall: 1, help: "area", share: 0.25, text: "Nachbarn +25 % Fläche" },
    copier: { name: "Kopierer", icon: 7, wide: 2, tall: 1, help: "amount", share: 1, text: "Nachbarn +1 Anzahl" }
  },

  setup(stage) {
    stage.room = { width: 1700, height: 1150, floor: "wood" };
    stage.columns = 4;
    stage.rows = 3;
    stage.packed = [{ kind: "letter", rank: 1, column: 1, row: 1 }, { kind: "ink", rank: 1, column: 2, row: 1 }];
    stage.wave = 0;
    stage.clock = 0;
    stage.span = 18;
    this.load(stage);
    this.next(stage);
  },
  next(stage) {
    stage.wave += 1;
    stage.clock = stage.span;
    stage.hero.health = stage.hero.top;
  },
  strength: (part, rank) => part.weapon ? Math.pow(1.85, rank - 1) : part.share * rank,
  covers(stage, entry) {
    const part = this.parts[entry.kind];
    const cells = [];
    for (let side = 0; side < part.wide; side += 1) for (let down = 0; down < part.tall; down += 1) cells.push([entry.column + side, entry.row + down]);
    return cells;
  },
  touches(stage, first, second) {
    return this.covers(stage, first).some(([column, row]) => this.covers(stage, second).some(([otherColumn, otherRow]) => Math.abs(column - otherColumn) + Math.abs(row - otherRow) === 1));
  },
  // Turns the packed parts into weapons for the field.
  load(stage) {
    stage.weapons = stage.packed.filter(entry => this.parts[entry.kind].weapon).map(entry => {
      const weapon = stage.weapon(this.parts[entry.kind].weapon, { damage: this.strength(this.parts[entry.kind], entry.rank) });
      for (const other of stage.packed) {
        const part = this.parts[other.kind];
        if (!part.help || !this.touches(stage, entry, other)) continue;
        if (part.help === "amount") weapon.amount += other.rank;
        else weapon[part.help] *= 1 + part.share * other.rank;
      }
      return weapon;
    });
  },
  force(stage) {
    return stage.weapons.reduce((sum, weapon) => {
      const base = WEAPONS[weapon.kind];
      return sum + base.damage * weapon.damage * weapon.rate / base.pause * weapon.area * (1 + weapon.amount * 0.6);
    }, 0);
  },
  // Returns "free", "merge" or null for a part on this field.
  fits(stage, kind, rank, column, row) {
    const part = this.parts[kind];
    const cells = this.covers(stage, { kind, column, row });
    if (column < 0 || row < 0 || column + part.wide > stage.columns || row + part.tall > stage.rows) {
      const same = this.at(stage, column, row);
      return same && same.kind === kind && same.rank === rank ? "merge" : null;
    }
    const same = this.at(stage, column, row);
    if (same && same.kind === kind && same.rank === rank) return "merge";
    return cells.every(([left, top]) => !this.at(stage, left, top)) ? "free" : null;
  },
  at(stage, column, row) {
    return stage.packed.find(entry => this.covers(stage, entry).some(cell => cell[0] === column && cell[1] === row));
  },
  place(stage, item, column, row) {
    const result = this.fits(stage, item.kind, item.rank, column, row);
    if (!result) return false;
    if (result === "merge") this.at(stage, column, row).rank += 1;
    else stage.packed.push({ kind: item.kind, rank: item.rank, column, row });
    this.load(stage);
    return true;
  },
  step(stage, delta) {
    const wave = stage.wave;
    stage.clock -= delta;
    if (stage.clock > 0) {
      stage.crowd(delta, 30 * Math.pow(1.3, wave - 1) + (stage.span - stage.clock) * wave, 0.85 * Math.pow(1.3, wave - 1), [["debtor", 10], ["runaway", 3], ["box", wave * 0.7], ["safe", wave * 0.5], ["brute", Math.max(0, wave - 3) * 0.2]], { power: 1 + wave * 0.06 });
      return;
    }
    for (const foe of stage.foes) stage.puff(foe.x, foe.y, 2, "#d9c6a4");
    stage.foes = [];
    stage.shots = [];
    stage.zones = [];
    this.open(stage);
  },
  open(stage) {
    if (stage.wave % 2 === 0) {
      if (stage.columns <= stage.rows + 1 && stage.columns < 7) stage.columns += 1;
      else if (stage.rows < 5) stage.rows += 1;
    }
    const kinds = Object.keys(this.parts);
    const owned = stage.packed.map(entry => entry.kind);
    const rank = Math.floor(stage.wave / 5) + 1;
    stage.bench = Array.from({ length: 3 }, () => {
      const known = owned.length && Math.random() < 0.42 ? pickOne(stage.packed) : null;
      return known ? { kind: known.kind, rank: known.rank } : { kind: pickOne(kinds), rank };
    });
    stage.held = null;
    stage.offer(`Welle ${stage.wave} überstanden: Koffer packen`, [], { panel: element => this.panel(stage, element), auto: () => this.autoPack(stage) });
  },
  close(stage) {
    stage.pending = null;
    this.load(stage);
    this.next(stage);
  },
  autoPack(stage) {
    for (const item of stage.bench) {
      let best = null;
      let most = this.force(stage) * 1.001;
      for (let column = 0; column < stage.columns; column += 1) {
        for (let row = 0; row < stage.rows; row += 1) {
          const kept = stage.packed.map(entry => ({ ...entry }));
          if (!this.place(stage, item, column, row)) continue;
          const force = this.force(stage);
          if (force > most) {
            most = force;
            best = [column, row];
          }
          stage.packed = kept;
          this.load(stage);
        }
      }
      if (best) this.place(stage, item, best[0], best[1]);
    }
    this.close(stage);
  },
  panel(stage, element) {
    const tile = (entry, extra) => {
      const part = this.parts[entry.kind];
      return `<button class="part ${part.help ? "help" : ""} ${stage.held === entry ? "held" : ""}" ${extra}><i data-icon="${part.icon}"></i><b>${entry.rank > 1 ? `Rang ${entry.rank}` : ""}</b></button>`;
    };
    const fields = [];
    for (let row = 0; row < stage.rows; row += 1) for (let column = 0; column < stage.columns; column += 1) fields.push(`<button class="field ${stage.held && this.fits(stage, stage.held.kind, stage.held.rank, column, row) ? "fits" : ""}" data-field="${column},${row}" style="grid-area:${row + 1}/${column + 1}" aria-label="Feld ${column + 1}, ${row + 1}"></button>`);
    const packed = stage.packed.map((entry, number) => {
      const part = this.parts[entry.kind];
      const near = part.help ? "" : stage.packed.filter(other => this.parts[other.kind].help && this.touches(stage, entry, other)).length;
      return tile(entry, `data-packed="${number}" title="${part.name}" aria-label="${part.name}, Rang ${entry.rank}" style="grid-area:${entry.row + 1}/${entry.column + 1}/span ${part.tall}/span ${part.wide}"`).replace("</button>", near ? `<em>+${near}</em></button>` : "</button>");
    });
    const bench = stage.bench.map((entry, number) => {
      const part = this.parts[entry.kind];
      return `<div class="offer ${stage.held === entry ? "held" : ""}">${tile(entry, `data-bench="${number}" aria-label="${part.name} nehmen"`)}<span><strong>${part.name}</strong>${part.text || "Werkzeug"}, ${part.wide} x ${part.tall} Felder</span></div>`;
    }).join("");
    const held = stage.held ? `${this.parts[stage.held.kind].name}: Feld wählen` : "Teil nehmen, dann Feld wählen. Was draußen bleibt, geht verloren.";
    element.innerHTML = `<div class="case"><div class="grid" style="grid-template-columns:repeat(${stage.columns},1fr);aspect-ratio:${stage.columns}/${stage.rows}">${fields.join("")}${packed.join("")}</div><div class="bench">${bench || "<p>Alles verpackt.</p>"}</div></div><p class="caseline">${held}</p><div class="caseend"><span>Stärke ${amountText(this.force(stage))}</span>${stage.held ? "<button class=\"plain\" data-trash>Wegwerfen</button>" : ""}<button class="seal" data-close>Koffer zu, weiter</button></div>`;
    element.onclick = event => this.tap(stage, element, event.target.closest("button"));
  },
  tap(stage, element, button) {
    if (!button) return;
    if (button.dataset.close !== undefined) {
      this.close(stage);
      return;
    }
    if (button.dataset.trash !== undefined) stage.held = this.forget(stage);
    else if (button.dataset.bench) stage.held = stage.bench[Number(button.dataset.bench)];
    else if (button.dataset.field) this.put(stage, ...button.dataset.field.split(",").map(Number));
    else if (button.dataset.packed) {
      const entry = stage.packed[Number(button.dataset.packed)];
      if (stage.held && stage.held !== entry) this.put(stage, entry.column, entry.row);
      else {
        stage.packed = stage.packed.filter(other => other !== entry);
        stage.bench.push({ kind: entry.kind, rank: entry.rank });
        stage.held = stage.bench[stage.bench.length - 1];
        this.load(stage);
      }
    }
    this.panel(stage, element);
  },
  forget(stage) {
    stage.bench = stage.bench.filter(entry => entry !== stage.held);
    return null;
  },
  put(stage, column, row) {
    if (!stage.held || !this.place(stage, stage.held, column, row)) return;
    this.forget(stage);
    stage.held = null;
    Sound.play("stamp");
  },
  killed() {},
  picked() {},
  died(stage) {
    stage.finish(`Koffer mit ${stage.packed.length} Teilen verloren`, stage.wave - 1, "Wellen überstanden");
  },
  steer: stage => stage.avoid(null, 1.2),
  hud(stage) {
    return { title: `Welle ${stage.wave}, noch ${Math.ceil(Math.max(0, stage.clock))} Sekunden`, share: 1 - stage.clock / stage.span, tone: "gold", facts: [[136, `${stage.packed.length} Teile im Koffer`], [0, `Stärke ${amountText(this.force(stage))}`]] };
  }
});
