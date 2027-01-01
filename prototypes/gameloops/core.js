// Shared field for all ten prototypes: hero, crowd, weapons, drops, effects and drawing.
// A loop is a plain object with hooks: setup, step, moveFoe, hit, killed, picked, hurt, action, buttons, hud, floor, above, steer.
const Loops = [];

const KINDS = {
  debtor: { figure: 10, health: 10, speed: 62, power: 6, size: 15, value: 1 },
  runaway: { figure: 11, health: 6, speed: 104, power: 4, size: 13, value: 1 },
  safe: { figure: 12, health: 46, speed: 42, power: 10, size: 20, value: 5 },
  lawyer: { figure: 13, health: 14, speed: 66, power: 7, size: 15, value: 2 },
  ghost: { figure: 14, health: 16, speed: 74, power: 7, size: 15, value: 2 },
  box: { figure: 15, health: 24, speed: 56, power: 9, size: 17, value: 3 },
  brute: { figure: 16, health: 130, speed: 50, power: 16, size: 26, value: 12 },
  shark: { figure: 20, health: 900, speed: 84, power: 22, size: 42, value: 80, boss: true },
  auditor: { figure: 21, health: 1600, speed: 58, power: 26, size: 48, value: 120, boss: true }
};

const WEAPONS = {
  gavel: { name: "Hammer", icon: 20, damage: 11, pause: 0.62, reach: 104 },
  letter: { name: "Mahnbriefe", icon: 21, damage: 8, pause: 0.5, reach: 440 },
  bell: { name: "Dienstglocke", icon: 25, damage: 7, pause: 1.35, reach: 165 },
  fire: { name: "Brennende Akten", icon: 24, damage: 5, pause: 0.95, reach: 56 },
  bolt: { name: "Kettenbrief", icon: 31, damage: 15, pause: 0.85, reach: 430 },
  coin: { name: "Kleingeld", icon: 23, damage: 6, pause: 0.7, reach: 340 }
};

const TAU = Math.PI * 2;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const between = (low, high) => low + Math.random() * (high - low);
const pickOne = list => list[Math.floor(Math.random() * list.length)];
const distance = (first, second) => Math.hypot(first.x - second.x, first.y - second.y);
const shuffled = list => list.map(entry => ({ entry, order: Math.random() })).sort((left, right) => left.order - right.order).map(row => row.entry);

function amountText(value) {
  const size = Math.abs(value);
  if (size < 10000) return Math.round(value).toLocaleString("de-DE");
  const names = ["Tsd", "Mio", "Mrd", "Bio", "Brd", "Trio"];
  const step = Math.min(names.length, Math.floor(Math.log10(size) / 3));
  const short = value / Math.pow(1000, step);
  return `${short.toLocaleString("de-DE", { maximumFractionDigits: short < 100 ? 1 : 0 })} ${names[step - 1]}`;
}

// Every prototype ends at some point: after three and a half minutes rivals grow exponentially.
const lateHealth = minutes => Math.pow(1.7, Math.max(0, minutes - 3.5));
const latePower = minutes => Math.pow(1.3, Math.max(0, minutes - 3.5));

const clockText = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

const Sound = {
  on: false,
  context: null,
  last: {},
  play(name, pitch = 1) {
    if (!this.on) return;
    const now = performance.now();
    if (now - (this.last[name] || 0) < 45) return;
    this.last[name] = now;
    const shapes = {
      hit: ["triangle", 190, 70, 0.07, 0.10],
      coin: ["sine", 880, 1320, 0.09, 0.06],
      stamp: ["square", 110, 42, 0.15, 0.13],
      perfect: ["triangle", 520, 1040, 0.16, 0.14],
      hurt: ["sawtooth", 150, 60, 0.18, 0.10],
      good: ["triangle", 440, 880, 0.24, 0.14],
      bad: ["sawtooth", 220, 70, 0.32, 0.10],
      boom: ["square", 84, 26, 0.34, 0.15]
    };
    const [wave, start, end, length, volume] = shapes[name];
    try {
      this.context = this.context || new AudioContext();
      const begin = this.context.currentTime;
      const tone = this.context.createOscillator();
      const gain = this.context.createGain();
      tone.type = wave;
      tone.frequency.setValueAtTime(start * pitch, begin);
      tone.frequency.exponentialRampToValueAtTime(end * pitch, begin + length);
      gain.gain.setValueAtTime(volume, begin);
      gain.gain.exponentialRampToValueAtTime(0.0001, begin + length);
      tone.connect(gain).connect(this.context.destination);
      tone.start(begin);
      tone.stop(begin + length);
    } catch {
      this.on = false;
    }
  }
};

const Art = {
  sheet: null,
  bright: null,
  blue: null,
  floors: {},
  glows: {},
  async load(source) {
    const image = new Image();
    image.src = source;
    await image.decode();
    this.sheet = this.tint(image, null, 0);
    this.bright = this.tint(image, "#ffe9c0", 0.42);
    this.blue = this.tint(image, "#63c8ff", 0.55);
  },
  tint(image, color, strength) {
    const copy = document.createElement("canvas");
    copy.width = image.width;
    copy.height = image.height;
    const paint = copy.getContext("2d");
    paint.drawImage(image, 0, 0);
    if (!color) return copy;
    paint.globalCompositeOperation = "source-atop";
    paint.globalAlpha = strength;
    paint.fillStyle = color;
    paint.fillRect(0, 0, copy.width, copy.height);
    return copy;
  },
  figure(paint, number, left, top, options = {}) {
    const figure = Sprites.figures[number];
    const facing = options.direction || 0;
    const mirrored = figure.directions > 1 && facing > 4;
    const row = figure.directions > 1 ? (mirrored ? 8 - facing : facing) : 0;
    const rect = figure.rects[row * figure.frames + (options.frame || 0) % figure.frames];
    const scale = figure.unit * (options.scale || 1);
    const sheet = options.sheet || this.sheet;
    if (!mirrored) {
      paint.drawImage(sheet, rect[0], rect[1], rect[2], rect[3], left - rect[4] * scale, top - rect[5] * scale, rect[2] * scale, rect[3] * scale);
      return;
    }
    paint.save();
    paint.translate(left, top);
    paint.scale(-1, 1);
    paint.drawImage(sheet, rect[0], rect[1], rect[2], rect[3], -rect[4] * scale, -rect[5] * scale, rect[2] * scale, rect[3] * scale);
    paint.restore();
  },
  icon(paint, number, left, top, size) {
    const rect = Sprites.icons[number];
    if (rect) paint.drawImage(this.sheet, rect[0], rect[1], rect[2], rect[3], left - size / 2, top - size / 2, size, size);
  },
  glow(color) {
    if (this.glows[color]) return this.glows[color];
    const copy = document.createElement("canvas");
    copy.width = copy.height = 128;
    const paint = copy.getContext("2d");
    const shade = paint.createRadialGradient(64, 64, 0, 64, 64, 64);
    shade.addColorStop(0, color);
    shade.addColorStop(1, "rgba(0,0,0,0)");
    paint.fillStyle = shade;
    paint.fillRect(0, 0, 128, 128);
    this.glows[color] = copy;
    return copy;
  },
  floor(tone) {
    if (this.floors[tone]) return this.floors[tone];
    const size = 480;
    const copy = document.createElement("canvas");
    copy.width = copy.height = size;
    const paint = copy.getContext("2d");
    const [dark, light, line] = { wood: [[62, 40, 36], 17, "#27171a"], stone: [[55, 53, 72], 13, "#232130"], tile: [[39, 64, 65], 12, "#182c2e"], wax: [[78, 35, 44], 14, "#2f121b"] }[tone];
    let seed = 7;
    const noise = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const plank = tone === "wood" || tone === "wax" ? [60, 20] : [60, 60];
    for (let top = 0; top < size; top += plank[1]) {
      for (let left = 0; left < size; left += plank[0]) {
        const turn = noise() * light;
        paint.fillStyle = `rgb(${dark.map(part => Math.round(part + turn)).join(",")})`;
        paint.fillRect(left, top, plank[0], plank[1]);
        paint.fillStyle = "rgba(255,225,190,.045)";
        paint.fillRect(left, top, plank[0], 1.5);
        paint.fillStyle = line;
        paint.fillRect(left, top + plank[1] - 1.5, plank[0], 1.5);
        paint.fillRect(left + plank[0] - 1.5, top, 1.5, plank[1]);
      }
    }
    this.floors[tone] = copy;
    return copy;
  }
};

class Stage {
  constructor(loop, options = {}) {
    this.loop = loop;
    this.time = 0;
    this.auto = Boolean(options.auto);
    this.view = { width: 1060, height: 640 };
    this.camera = { x: 0, y: 0 };
    this.room = { width: 2000, height: 1400, floor: "wood" };
    this.hero = { x: 0, y: 0, figure: 0, health: 100, top: 100, speed: 190, size: 14, face: 0, facing: 0, stride: 0, shield: 0, pickup: 90, moving: false };
    this.stats = { damage: 1, rate: 1, area: 1, amount: 0, pierce: 0 };
    this.weapons = [];
    this.foes = [];
    this.drops = [];
    this.shots = [];
    this.zones = [];
    this.effects = [];
    this.labels = [];
    this.props = [];
    this.actors = [];
    this.cells = new Map();
    this.input = { x: 0, y: 0 };
    this.kills = 0;
    this.shake = 0;
    this.pending = null;
    this.over = null;
    this.notice = null;
    this.spawnRest = 0;
    this.autoWait = 0;
    loop.setup(this);
    this.hero.x = this.hero.x || this.room.width / 2;
    this.hero.y = this.hero.y || this.room.height / 2;
    this.follow(1);
    this.scatter();
  }

  // ---------- flow ----------

  step(delta) {
    if (this.over) return;
    if (this.pending) {
      if (this.auto) this.autoPick(delta);
      return;
    }
    this.time += delta;
    this.shake = Math.max(0, this.shake - delta * 22);
    if (this.notice && (this.notice.left -= delta) <= 0) this.notice = null;
    this.buildCells();
    this.loop.step(this, delta);
    if (this.over || this.pending) return;
    this.moveHero(delta);
    this.moveFoes(delta);
    for (const weapon of this.weapons) this.fire(this.hero, weapon, delta);
    this.moveShots(delta);
    this.burnZones(delta);
    this.moveDrops(delta);
    this.age(delta);
    this.follow(delta * 7);
  }

  autoPick(delta) {
    this.autoWait += delta;
    if (this.autoWait < 0.7) return;
    this.autoWait = 0;
    if (this.pending.auto) this.pending.auto();
    else this.choose(Math.floor(Math.random() * this.pending.options.length));
  }

  offer(title, options, extra = {}) {
    this.pending = { title, options, ...extra };
    this.autoWait = 0;
  }

  choose(number) {
    const option = this.pending && this.pending.options[number];
    if (!option) return;
    this.pending = null;
    option.apply();
    Sound.play("good");
  }

  finish(title, score, unit) {
    if (this.over) return;
    this.over = { title, score, unit };
    Sound.play("bad");
  }

  tell(text, tone = "gold") {
    this.notice = { text, tone, left: 2.4 };
  }

  follow(share) {
    const goalX = this.room.width <= this.view.width ? this.room.width / 2 : clamp(this.hero.x, this.view.width / 2, this.room.width - this.view.width / 2);
    const goalY = this.room.height <= this.view.height ? this.room.height / 2 : clamp(this.hero.y, this.view.height / 2, this.room.height - this.view.height / 2);
    this.camera.x += (goalX - this.camera.x) * Math.min(1, share);
    this.camera.y += (goalY - this.camera.y) * Math.min(1, share);
  }

  scatter() {
    const count = this.room.width * this.room.height / 52000;
    this.decals = Array.from({ length: Math.round(count) }, () => ({ figure: pickOne([81, 82, 82, 84]), x: between(40, this.room.width - 40), y: between(40, this.room.height - 40), scale: between(0.7, 1.2) }));
    const things = [60, 61, 64, 68, 71, 102, 105];
    const border = Math.round((this.room.width + this.room.height) / 130);
    this.decor = Array.from({ length: border }, (unused, number) => ({ figure: things[number % things.length], x: between(30, this.room.width - 30), y: number % 3 ? -6 : this.room.height + 34 }));
  }

  // ---------- hero ----------

  moveHero(delta) {
    const hero = this.hero;
    hero.shield = Math.max(0, hero.shield - delta);
    if (this.loop.moveHero && this.loop.moveHero(this, delta)) return;
    const wish = this.auto ? this.loop.steer(this, delta) : this.input;
    const length = Math.hypot(wish.x, wish.y);
    hero.moving = length > 0.12;
    if (!hero.moving) return;
    const share = Math.min(1, length) / length * hero.speed * delta;
    hero.x = clamp(hero.x + wish.x * share, 20, this.room.width - 20);
    hero.y = clamp(hero.y + wish.y * share, 30, this.room.height - 12);
    hero.facing = Math.atan2(wish.y, wish.x);
    hero.stride += delta * hero.speed / 19;
  }

  hurt(amount) {
    const hero = this.hero;
    if (hero.shield > 0 || this.over) return;
    hero.shield = 0.42;
    this.shake = Math.min(7, this.shake + 4);
    Sound.play("hurt");
    if (this.loop.hurt && this.loop.hurt(this, amount)) return;
    hero.health -= amount;
    this.label(hero.x, hero.y - 56, `-${Math.round(amount)}`, "#ff6a5e", 17);
    if (hero.health > 0) return;
    hero.health = 0;
    this.loop.died(this);
  }

  // ---------- crowd ----------

  spawn(kind, options = {}) {
    if (this.foes.length >= 950) return null;
    const base = KINDS[kind];
    const spot = options.x === undefined ? this.edgeSpot() : options;
    const health = base.health * (options.health || 1);
    const foe = { kind, figure: base.figure, x: spot.x, y: spot.y, health, top: health, speed: base.speed * between(0.88, 1.14) * (options.speed || 1), power: base.power * (options.power || 1), size: base.size, value: base.value, boss: Boolean(base.boss), flash: 0, pushX: 0, pushY: 0, facing: 0, stride: between(0, 8), scale: options.scale || 1, dead: false };
    this.foes.push(foe);
    return foe;
  }

  edgeSpot() {
    const radius = Math.hypot(this.view.width, this.view.height) / 2 + 40;
    let spot = null;
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const angle = Math.random() * TAU;
      spot = { x: clamp(this.hero.x + Math.cos(angle) * radius, 16, this.room.width - 16), y: clamp(this.hero.y + Math.sin(angle) * radius, 20, this.room.height - 10) };
      const hidden = Math.abs(spot.x - this.camera.x) > this.view.width / 2 + 12 || Math.abs(spot.y - this.camera.y) > this.view.height / 2 + 12;
      if (hidden) return spot;
    }
    return spot;
  }

  // Keeps the crowd at a target size. mix is a list of [kind, weight].
  crowd(delta, target, health, mix, options = {}) {
    const missing = Math.min(900, target) - this.foes.length;
    if (missing <= 0) return;
    this.spawnRest += delta * (options.pace || Math.max(8, missing * 0.9));
    const total = mix.reduce((sum, row) => sum + row[1], 0);
    while (this.spawnRest >= 1) {
      this.spawnRest -= 1;
      let roll = Math.random() * total;
      const row = mix.find(entry => (roll -= entry[1]) <= 0) || mix[0];
      this.spawn(row[0], { health, power: options.power || 1 });
    }
  }

  buildCells() {
    this.cells.clear();
    for (const foe of this.foes) {
      const key = Math.floor(foe.x / 44) * 1000 + Math.floor(foe.y / 44);
      const cell = this.cells.get(key);
      if (cell) cell.push(foe);
      else this.cells.set(key, [foe]);
    }
  }

  near(left, top, radius, visit) {
    const reach = radius + 48;
    const lastColumn = Math.floor((left + reach) / 44);
    const lastRow = Math.floor((top + reach) / 44);
    for (let column = Math.floor((left - reach) / 44); column <= lastColumn; column += 1) {
      for (let row = Math.floor((top - reach) / 44); row <= lastRow; row += 1) {
        const cell = this.cells.get(column * 1000 + row);
        if (!cell) continue;
        for (const foe of cell) {
          if (foe.dead) continue;
          const gap = Math.hypot(foe.x - left, foe.y - top);
          if (gap <= radius + foe.size && visit(foe, gap) === false) return;
        }
      }
    }
  }

  nearest(left, top, radius, skip) {
    let best = null;
    let bestGap = radius;
    for (const foe of this.foes) {
      if (foe.dead || (skip && skip.has(foe))) continue;
      const gap = Math.hypot(foe.x - left, foe.y - top) - foe.size;
      if (gap >= bestGap) continue;
      best = foe;
      bestGap = gap;
    }
    return best;
  }

  moveFoes(delta) {
    const hero = this.hero;
    for (const foe of this.foes) {
      foe.flash = Math.max(0, foe.flash - delta);
      foe.stride += delta * foe.speed / 15;
      if (this.loop.moveFoe && this.loop.moveFoe(this, foe, delta)) continue;
      const target = foe.target && !foe.target.gone ? foe.target : hero;
      const gapX = target.x - foe.x;
      const gapY = target.y - foe.y;
      const gap = Math.hypot(gapX, gapY) || 1;
      foe.facing = Math.atan2(gapY, gapX);
      let moveX = gapX / gap * foe.speed;
      let moveY = gapY / gap * foe.speed;
      if (gap < foe.size + target.size - 4) moveX = moveY = 0;
      const column = Math.floor(foe.x / 44);
      const row = Math.floor(foe.y / 44);
      let looks = 0;
      for (let side = -1; side <= 1 && looks < 14; side += 1) {
        for (let lift = -1; lift <= 1 && looks < 14; lift += 1) {
          const cell = this.cells.get((column + side) * 1000 + row + lift);
          if (!cell) continue;
          for (let index = 0; index < cell.length && looks < 14; index += 1) {
            const other = cell[index];
            const awayX = foe.x - other.x;
            const awayY = foe.y - other.y;
            const room = (foe.size + other.size) * 0.86;
            const apart = awayX * awayX + awayY * awayY;
            if (apart > room * room || other === foe) continue;
            looks += 1;
            const width = Math.sqrt(apart) || 1;
            const force = (1 - width / room) * 120 * (other.size / foe.size);
            moveX += (awayX / width || between(-1, 1)) * force;
            moveY += (awayY / width || between(-1, 1)) * force;
          }
        }
      }
      const pace = Math.hypot(moveX, moveY);
      const limit = foe.speed * 1.35;
      const share = pace > limit ? limit / pace : 1;
      foe.x = clamp(foe.x + (moveX * share + foe.pushX) * delta, 8, this.room.width - 8);
      foe.y = clamp(foe.y + (moveY * share + foe.pushY) * delta, 12, this.room.height - 6);
      foe.pushX *= 1 - Math.min(1, delta * 9);
      foe.pushY *= 1 - Math.min(1, delta * 9);
      if (Math.hypot(hero.x - foe.x, hero.y - foe.y) < foe.size + hero.size) this.hurt(foe.power);
    }
    if (this.foes.some(foe => foe.dead)) this.foes = this.foes.filter(foe => !foe.dead);
  }

  strike(foe, amount, options = {}) {
    if (foe.dead) return;
    const critical = Math.random() < (this.stats.critical || 0.08);
    const damage = amount * (critical ? 2.2 : 1) * between(0.9, 1.1);
    foe.health -= damage;
    if (Math.random() < 0.6) foe.flash = 0.07;
    if (options.fromX !== undefined && !foe.boss) {
      const gapX = foe.x - options.fromX;
      const gapY = foe.y - options.fromY;
      const gap = Math.hypot(gapX, gapY) || 1;
      const push = (options.push || 130) / (foe.size / 15);
      foe.pushX += gapX / gap * push;
      foe.pushY += gapY / gap * push;
    }
    if (this.labels.length < 46 && !options.quiet) this.label(foe.x + between(-8, 8), foe.y - 40, amountText(Math.max(1, damage)), critical ? "#ffd447" : "#f7e9d2", critical ? 19 : 13);
    if (foe.health <= 0) this.kill(foe);
    else Sound.play("hit", between(0.9, 1.15));
  }

  kill(foe) {
    if (foe.dead) return;
    foe.dead = true;
    this.kills += 1;
    this.puff(foe.x, foe.y - 16, foe.boss ? 26 : 4, foe.boss ? "#ffcf5a" : "#d9c6a4");
    if (this.loop.killed) this.loop.killed(this, foe);
  }

  // ---------- weapons ----------

  weapon(kind, options = {}) {
    return { kind, wait: between(0, 0.4), damage: 1, rate: 1, area: 1, amount: 0, ...options };
  }

  fire(owner, weapon, delta) {
    weapon.wait -= delta * weapon.rate * this.stats.rate * (owner.haste || 1);
    if (weapon.wait > 0) return;
    const base = WEAPONS[weapon.kind];
    // Area and amount stop growing on the screen at some point, the rest turns into damage.
    const wide = weapon.area * this.stats.area;
    const area = Math.min(2.4, wide);
    const many = weapon.amount + this.stats.amount;
    const amount = Math.min(8, many);
    const damage = base.damage * weapon.damage * this.stats.damage * (owner.boost || 1) * wide / area * (1 + (many - amount) * 0.12);
    const done = this[`use_${weapon.kind}`](owner, damage, area, amount, base.reach);
    weapon.wait = done === false ? 0.12 : weapon.wait + base.pause;
    if (weapon.wait < 0) weapon.wait = 0;
  }

  use_gavel(owner, damage, area, amount, reach) {
    const radius = reach * area;
    const goal = this.nearest(owner.x, owner.y, radius);
    if (!goal) return false;
    for (let swing = 0; swing <= Math.min(5, amount); swing += 1) {
      const angle = Math.atan2(goal.y - owner.y, goal.x - owner.x) + swing * 1.5;
      this.effects.push({ type: "slash", x: owner.x, y: owner.y - 16, angle, radius, left: 0.2, life: 0.2, color: owner.tone || "#ffdf9a" });
      this.near(owner.x, owner.y, radius, foe => {
        const turn = Math.abs(((Math.atan2(foe.y - owner.y, foe.x - owner.x) - angle + Math.PI * 5) % TAU) - Math.PI);
        if (turn < 1.05) this.strike(foe, damage, { fromX: owner.x, fromY: owner.y, push: 210 });
      });
    }
    return true;
  }

  use_letter(owner, damage, area, amount, reach) {
    const used = new Set();
    for (let count = 0; count < 1 + amount; count += 1) {
      const goal = this.nearest(owner.x, owner.y, reach, used) || (count ? pickOne([...used]) : null);
      if (!goal) return false;
      used.add(goal);
      const angle = Math.atan2(goal.y - owner.y, goal.x - owner.x) + (count ? between(-0.12, 0.12) : 0);
      this.shots.push({ figure: 32, x: owner.x, y: owner.y - 18, angle, speed: 470, damage, size: 9 * area, pierce: 1 + this.stats.pierce, left: 1.1, seen: new Set(), blue: Boolean(owner.tone) });
    }
    return true;
  }

  use_coin(owner, damage, area, amount) {
    const count = 4 + amount * 2;
    const start = Math.random() * TAU;
    for (let number = 0; number < count; number += 1) this.shots.push({ figure: 33, x: owner.x, y: owner.y - 16, angle: start + number / count * TAU, speed: 330, damage, size: 9 * area, pierce: 3 + this.stats.pierce, left: 0.85, seen: new Set(), blue: Boolean(owner.tone) });
    return true;
  }

  use_bell(owner, damage, area, amount, reach) {
    const radius = reach * area;
    if (!this.nearest(owner.x, owner.y, radius)) return false;
    this.pulse(owner.x, owner.y - 8, radius, owner.tone || "#ffd36b");
    this.near(owner.x, owner.y, radius, foe => this.strike(foe, damage * (1 + amount * 0.6), { fromX: owner.x, fromY: owner.y, push: 260 }));
    return true;
  }

  use_fire(owner, damage, area, amount, reach) {
    if (this.zones.length > 90) return false;
    for (let count = 0; count <= Math.min(5, amount); count += 1) this.zones.push({ x: owner.x + (count ? between(-90, 90) : 0), y: owner.y + (count ? between(-90, 90) : 0), radius: reach * area, damage, left: 3.4, tick: between(0, 0.3), seed: Math.random() * 9 });
    return true;
  }

  use_bolt(owner, damage, area, amount, reach) {
    const close = this.foes.filter(foe => !foe.dead && distance(foe, owner) < reach);
    if (!close.length) return false;
    for (let count = 0; count < 2 + amount; count += 1) {
      const goal = pickOne(close);
      this.effects.push({ type: "bolt", x: goal.x, y: goal.y - 12, left: 0.18, life: 0.18, seed: Math.random() * 99 });
      this.near(goal.x, goal.y, 44 * area, foe => this.strike(foe, damage));
    }
    return true;
  }

  moveShots(delta) {
    for (const shot of this.shots) {
      shot.left -= delta;
      shot.x += Math.cos(shot.angle) * shot.speed * delta;
      shot.y += Math.sin(shot.angle) * shot.speed * delta;
      this.near(shot.x, shot.y + 14, shot.size, foe => {
        if (shot.seen.has(foe)) return true;
        shot.seen.add(foe);
        this.strike(foe, shot.damage, { fromX: shot.x - Math.cos(shot.angle) * 20, fromY: shot.y - Math.sin(shot.angle) * 20, push: 90 });
        shot.pierce -= 1;
        if (shot.pierce >= 0) return true;
        shot.left = 0;
        return false;
      });
    }
    this.shots = this.shots.filter(shot => shot.left > 0);
  }

  burnZones(delta) {
    for (const zone of this.zones) {
      zone.left -= delta;
      zone.tick -= delta;
      if (zone.tick > 0) continue;
      zone.tick = 0.38;
      this.near(zone.x, zone.y, zone.radius, foe => this.strike(foe, zone.damage, { quiet: Math.random() < 0.6 }));
    }
    this.zones = this.zones.filter(zone => zone.left > 0);
  }

  // ---------- drops and effects ----------

  drop(figure, left, top, value, kind = "fee") {
    if (this.drops.length > 320) {
      pickOne(this.drops).value += value;
      return;
    }
    this.drops.push({ figure, x: left + between(-9, 9), y: top + between(-7, 7), value, kind, pull: 0 });
  }

  moveDrops(delta) {
    const hero = this.hero;
    for (const item of this.drops) {
      const gap = distance(item, hero);
      if (gap < hero.pickup) item.pull = 1;
      if (!item.pull) continue;
      item.pull += delta * 5;
      const share = Math.min(1, item.pull * 190 * delta / (gap || 1));
      item.x += (hero.x - item.x) * share;
      item.y += (hero.y - item.y) * share;
      if (gap > 20) continue;
      item.taken = true;
      Sound.play("coin", between(0.94, 1.08));
      this.loop.picked(this, item);
    }
    this.drops = this.drops.filter(item => !item.taken);
  }

  label(left, top, text, color, size = 14) {
    this.labels.push({ x: left, y: top, text, color, size, left: 0.75 });
  }

  pulse(left, top, radius, color, life = 0.34) {
    this.effects.push({ type: "wave", x: left, y: top, radius, color, left: life, life });
  }

  puff(left, top, count, color) {
    if (this.effects.length > 420) return;
    for (let number = 0; number < count; number += 1) this.effects.push({ type: "dust", x: left, y: top, moveX: between(-90, 90), moveY: between(-130, 10), size: between(2, 5), color, left: 0.45, life: 0.45 });
  }

  blast(left, top, radius, damage, color = "#ff9a4d") {
    this.pulse(left, top, radius, color, 0.4);
    this.puff(left, top, 14, color);
    this.shake = Math.min(9, this.shake + 3);
    this.near(left, top, radius, foe => this.strike(foe, damage, { fromX: left, fromY: top, push: 320 }));
  }

  age(delta) {
    for (const effect of this.effects) {
      effect.left -= delta;
      if (effect.type !== "dust") continue;
      effect.x += effect.moveX * delta;
      effect.y += effect.moveY * delta;
      effect.moveY += 320 * delta;
    }
    for (const label of this.labels) {
      label.left -= delta;
      label.y -= delta * 38;
    }
    this.effects = this.effects.filter(effect => effect.left > 0);
    this.labels = this.labels.filter(label => label.left > 0);
  }

  // ---------- steering for the auto mode ----------

  // Walks towards a goal and keeps away from the crowd. fear 0 ignores rivals.
  avoid(goal, fear = 1) {
    const hero = this.hero;
    let moveX = 0;
    let moveY = 0;
    this.near(hero.x, hero.y, 150, (foe, gap) => {
      const force = Math.pow(1 - Math.min(0.96, gap / 200), 3) * foe.power / 6;
      moveX += (hero.x - foe.x) / (gap || 1) * force * fear;
      moveY += (hero.y - foe.y) / (gap || 1) * force * fear;
    });
    const middleX = this.room.width / 2 - hero.x;
    const middleY = this.room.height / 2 - hero.y;
    moveX += middleX / this.room.width * 0.9;
    moveY += middleY / this.room.height * 0.9;
    const turn = this.time * 0.35;
    const aim = goal || { x: this.room.width / 2 + Math.cos(turn) * this.room.width * 0.3, y: this.room.height / 2 + Math.sin(turn) * this.room.height * 0.3 };
    const gap = Math.hypot(aim.x - hero.x, aim.y - hero.y);
    if (gap > 12) {
      moveX += (aim.x - hero.x) / gap * 0.8;
      moveY += (aim.y - hero.y) / gap * 0.8;
    }
    const length = Math.hypot(moveX, moveY);
    return length > 0.1 ? { x: moveX / length, y: moveY / length } : { x: 0, y: 0 };
  }

  // ---------- drawing ----------

  draw(paint, width, height) {
    const scale = Math.sqrt(width * height / (1060 * 640));
    this.view.width = width / scale;
    this.view.height = height / scale;
    const jolt = this.shake * 0.32;
    paint.setTransform(scale, 0, 0, scale, 0, 0);
    paint.fillStyle = "#0e090d";
    paint.fillRect(0, 0, this.view.width, this.view.height);
    paint.translate(this.view.width / 2 - this.camera.x + between(-jolt, jolt), this.view.height / 2 - this.camera.y + between(-jolt, jolt));
    this.drawFloor(paint);
    if (this.loop.floor) this.loop.floor(this, paint);
    this.drawZones(paint);
    for (const item of this.drops) this.visible(item) && Art.figure(paint, item.figure, item.x, item.y + 5);
    this.drawFigures(paint);
    this.drawShots(paint);
    this.drawEffects(paint);
    if (this.loop.above) this.loop.above(this, paint);
    this.drawLabels(paint);
    paint.setTransform(scale, 0, 0, scale, 0, 0);
    this.drawMood(paint);
  }

  visible(spot, edge = 70) {
    return Math.abs(spot.x - this.camera.x) < this.view.width / 2 + edge && Math.abs(spot.y - this.camera.y) < this.view.height / 2 + edge + 40;
  }

  drawFloor(paint) {
    const pattern = paint.createPattern(Art.floor(this.room.floor), "repeat");
    paint.fillStyle = pattern;
    paint.fillRect(0, 0, this.room.width, this.room.height);
    paint.globalAlpha = 0.6;
    for (const decal of this.decals) this.visible(decal) && Art.figure(paint, decal.figure, decal.x, decal.y, { scale: decal.scale });
    paint.globalAlpha = 1;
    paint.strokeStyle = "#5b3a2c";
    paint.lineWidth = 10;
    paint.strokeRect(-5, -5, this.room.width + 10, this.room.height + 10);
    this.glowAt(paint, this.hero.x, this.hero.y, 330, "rgba(255,190,110,.34)");
  }

  glowAt(paint, left, top, radius, color) {
    paint.globalCompositeOperation = "lighter";
    paint.drawImage(Art.glow(color), left - radius, top - radius * 0.8, radius * 2, radius * 1.6);
    paint.globalCompositeOperation = "source-over";
  }

  drawZones(paint) {
    for (const zone of this.zones) {
      if (!this.visible(zone)) continue;
      paint.globalAlpha = Math.min(1, zone.left * 2) * 0.55;
      const beat = 1 + Math.sin(this.time * 9 + zone.seed) * 0.07;
      paint.drawImage(Art.glow("rgba(255,106,24,.95)"), zone.x - zone.radius * 1.2 * beat, zone.y - zone.radius * beat, zone.radius * 2.4 * beat, zone.radius * 2 * beat);
      paint.drawImage(Art.glow("rgba(255,200,80,.8)"), zone.x - zone.radius * 0.6 * beat, zone.y - zone.radius * 0.5 * beat, zone.radius * 1.2 * beat, zone.radius * beat);
    }
    paint.globalAlpha = 1;
  }

  drawFigures(paint) {
    const list = [];
    for (const foe of this.foes) if (this.visible(foe)) list.push(foe);
    for (const prop of this.props) if (this.visible(prop, 160)) list.push(prop);
    for (const prop of this.decor) if (this.visible(prop, 100)) list.push(prop);
    for (const actor of this.actors) if (!actor.gone) list.push(actor);
    list.push(this.hero);
    list.sort((left, right) => left.y - right.y);
    paint.fillStyle = "rgba(0,0,0,.34)";
    paint.beginPath();
    for (const figure of list) {
      if (!figure.size) continue;
      paint.moveTo(figure.x + figure.size, figure.y);
      paint.ellipse(figure.x, figure.y, figure.size, figure.size * 0.42, 0, 0, TAU);
    }
    paint.fill();
    for (const figure of list) this.drawFigure(paint, figure);
  }

  drawFigure(paint, figure) {
    const isHero = figure === this.hero;
    if (isHero && this.loop.hideHero && this.loop.hideHero(this)) return;
    if (figure.facing === undefined) {
      Art.figure(paint, figure.figure, figure.x, figure.y, { scale: figure.scale || 1 });
      return;
    }
    const direction = (Math.round(figure.facing / (TAU / 8)) + 6 + 8) % 8;
    const frames = Sprites.figures[figure.figure].frames;
    const moving = figure.moving !== false;
    const options = { direction, frame: moving ? Math.floor(figure.stride) % frames : 0, scale: figure.scale || 1 };
    if (isHero || figure.boss) {
      paint.strokeStyle = isHero ? "#ffd76a" : "#ff5542";
      paint.lineWidth = 2.5;
      paint.beginPath();
      paint.ellipse(figure.x, figure.y, figure.size + 8, (figure.size + 8) * 0.44, 0, 0, TAU);
      paint.stroke();
    }
    if (figure.flash > 0) options.sheet = Art.bright;
    if (figure.ghostly) {
      options.sheet = Art.blue;
      paint.globalAlpha = 0.78;
    }
    if (isHero && figure.shield > 0 && Math.floor(this.time * 18) % 2) paint.globalAlpha = 0.5;
    Art.figure(paint, figure.figure, figure.x, figure.y, options);
    paint.globalAlpha = 1;
    if (figure.boss) this.bar(paint, figure.x, figure.y - 96 * (figure.scale || 1), 84, figure.health / figure.top, "#e8442e");
    if (isHero && !this.loop.noBar) this.bar(paint, figure.x, figure.y + 11, 46, figure.health / figure.top, "#79d66a");
  }

  bar(paint, left, top, width, share, color) {
    paint.fillStyle = "rgba(10,5,8,.82)";
    paint.fillRect(left - width / 2 - 1.5, top - 1.5, width + 3, 7);
    paint.fillStyle = color;
    paint.fillRect(left - width / 2, top, width * clamp(share, 0, 1), 4);
  }

  drawShots(paint) {
    for (const shot of this.shots) {
      if (!this.visible(shot)) continue;
      paint.save();
      paint.translate(shot.x, shot.y);
      paint.rotate(shot.figure === 32 ? shot.angle : this.time * 9);
      Art.figure(paint, shot.figure, 0, 7, { scale: Math.min(1.7, shot.size / 9), sheet: shot.blue ? Art.blue : Art.sheet });
      paint.restore();
    }
  }

  drawEffects(paint) {
    for (const effect of this.effects) {
      if (!this.visible(effect, 260)) continue;
      const share = effect.left / effect.life;
      paint.globalAlpha = effect.type === "dust" ? share : share * 0.6;
      if (effect.type === "dust") {
        paint.fillStyle = effect.color;
        paint.fillRect(effect.x, effect.y, effect.size, effect.size);
        continue;
      }
      paint.globalCompositeOperation = "lighter";
      paint.strokeStyle = effect.color || "#bfe9ff";
      if (effect.type === "wave") {
        paint.lineWidth = 3 + 11 * share;
        paint.beginPath();
        paint.ellipse(effect.x, effect.y, effect.radius * (1 - share * 0.75), effect.radius * (1 - share * 0.75) * 0.86, 0, 0, TAU);
        paint.stroke();
      }
      if (effect.type === "slash") {
        paint.lineWidth = effect.radius * 0.28 * share;
        paint.beginPath();
        paint.arc(effect.x, effect.y, effect.radius * 0.84, effect.angle - 1.05, effect.angle + 1.05 - share * 0.9);
        paint.stroke();
      }
      if (effect.type === "bolt") {
        paint.lineWidth = 3.5;
        paint.beginPath();
        paint.moveTo(effect.x, effect.y);
        for (let joint = 1; joint < 9; joint += 1) paint.lineTo(effect.x + Math.sin(effect.seed + joint * 2.4) * 15 + joint * 5, effect.y - joint * 34);
        paint.stroke();
      }
      paint.globalCompositeOperation = "source-over";
    }
    paint.globalAlpha = 1;
    paint.globalCompositeOperation = "source-over";
  }

  drawLabels(paint) {
    paint.textAlign = "center";
    paint.lineJoin = "round";
    paint.strokeStyle = "rgba(16,7,10,.85)";
    paint.lineWidth = 3.5;
    for (const label of this.labels) {
      paint.globalAlpha = Math.min(1, label.left * 3);
      paint.font = `700 ${label.size}px Body, sans-serif`;
      paint.strokeText(label.text, label.x, label.y);
      paint.fillStyle = label.color;
      paint.fillText(label.text, label.x, label.y);
    }
    paint.globalAlpha = 1;
  }

  text(paint, left, top, words, color = "#fbeed6", size = 15) {
    paint.font = `700 ${size}px Body, sans-serif`;
    paint.textAlign = "center";
    paint.lineJoin = "round";
    paint.strokeStyle = "rgba(16,7,10,.9)";
    paint.lineWidth = 4;
    paint.strokeText(words, left, top);
    paint.fillStyle = color;
    paint.fillText(words, left, top);
  }

  ring(paint, left, top, radius, color, share = 1, thick = 5) {
    paint.strokeStyle = "rgba(0,0,0,.45)";
    paint.lineWidth = thick + 3;
    paint.beginPath();
    paint.ellipse(left, top, radius, radius * 0.72, 0, 0, TAU);
    paint.stroke();
    paint.strokeStyle = color;
    paint.lineWidth = thick;
    paint.beginPath();
    paint.ellipse(left, top, radius, radius * 0.72, 0, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(share, 0.001, 1));
    paint.stroke();
  }

  // Arrow at the border of the view for a place that is out of sight.
  pointer(paint, spot, icon) {
    if (this.visible(spot, -60)) return;
    const angle = Math.atan2(spot.y - this.camera.y, spot.x - this.camera.x);
    const halfWidth = this.view.width / 2 - 52;
    const halfHeight = this.view.height / 2 - 92;
    const share = Math.min(halfWidth / Math.abs(Math.cos(angle) || 0.001), halfHeight / Math.abs(Math.sin(angle) || 0.001));
    const left = this.camera.x + Math.cos(angle) * share;
    const top = this.camera.y + Math.sin(angle) * share;
    paint.fillStyle = "#ffd76a";
    paint.beginPath();
    for (const [turn, reach] of [[0, 36], [0.75, 22], [-0.75, 22]]) paint.lineTo(left + Math.cos(angle + turn) * reach, top + Math.sin(angle + turn) * reach);
    paint.fill();
    paint.fillStyle = "#2a161b";
    paint.beginPath();
    paint.arc(left, top, 21, 0, TAU);
    paint.fill();
    Art.icon(paint, icon, left, top, 34);
  }

  drawMood(paint) {
    const { width, height } = this.view;
    const shade = paint.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.36, width / 2, height / 2, Math.max(width, height) * 0.66);
    shade.addColorStop(0, "rgba(8,3,10,0)");
    shade.addColorStop(1, "rgba(8,3,10,.52)");
    paint.fillStyle = shade;
    paint.fillRect(0, 0, width, height);
    const share = this.hero.health / this.hero.top;
    if (share >= 0.3 || this.loop.noBar) return;
    paint.fillStyle = `rgba(200,20,20,${0.1 + Math.sin(this.time * 7) * 0.05})`;
    paint.fillRect(0, 0, width, height);
  }
}

// Forms that several loops share. Each one names its effect in full.
const Forms = {
  list: [
    { icon: 0, name: "Härterer Ton", text: "+35 % Schaden", apply: stage => stage.stats.damage *= 1.35 },
    { icon: 1, name: "Überstunden", text: "+22 % Angriffstempo", apply: stage => stage.stats.rate *= 1.22 },
    { icon: 2, name: "Breiter Stempel", text: "+18 % Fläche", apply: stage => stage.stats.area *= 1.18 },
    { icon: 7, name: "Durchschlag", text: "+1 Geschoss, Hieb oder Blitz", apply: stage => stage.stats.amount += 1 },
    { icon: 9, name: "Dickes Fell", text: "+30 Leben und volle Heilung", apply: stage => stage.heal(30) }
  ],
  draw(stage, count = 3) {
    if (stage.loop.onlyStamp) return shuffled(this.list.filter(form => form.icon !== 7)).slice(0, count).map(form => ({ ...form, apply: () => form.apply(stage) }));
    const missing = Object.keys(WEAPONS).filter(kind => !stage.weapons.some(weapon => weapon.kind === kind));
    const fresh = missing.map(kind => ({ icon: WEAPONS[kind].icon, name: WEAPONS[kind].name, text: "Neues Werkzeug", apply: () => stage.weapons.push(stage.weapon(kind)) }));
    const plain = this.list.map(form => ({ ...form, apply: () => form.apply(stage) }));
    const offers = stage.weapons.length < 5 && fresh.length ? [pickOne(fresh), ...shuffled(plain)] : shuffled(plain);
    return shuffled(offers.slice(0, count));
  }
};

Stage.prototype.heal = function heal(extra = 0) {
  this.hero.top += extra;
  this.hero.health = this.hero.top;
};

// Experience with an endless number of levels.
class Career {
  constructor(first = 8, growth = 1.2) {
    this.level = 1;
    this.have = 0;
    this.need = first;
    this.growth = growth;
  }
  gain(stage, amount) {
    this.have += amount;
    if (this.have < this.need || stage.pending) return;
    this.have -= this.need;
    this.need = this.need * this.growth + 4;
    this.level += 1;
    stage.offer(`Stufe ${this.level}: ein Formular unterschreiben`, Forms.draw(stage));
  }
}
