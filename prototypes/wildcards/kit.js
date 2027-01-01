// Small shared toolbox. Every game brings its own rules, view and look.
const Games = [];
const TAU = Math.PI * 2;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const between = (low, high) => low + Math.random() * (high - low);
const pickOne = list => list[Math.floor(Math.random() * list.length)];
const mix = (from, to, share) => from + (to - from) * share;
const count = value => Math.round(value).toLocaleString("de-DE");

class Input {
  constructor() {
    this.down = new Set();
    this.fresh = new Set();
    this.late = new Set();
    this.point = { x: 0, y: 0, down: false, hit: false, up: false, used: false };
  }
  held(...codes) {
    return codes.some(code => this.down.has(code));
  }
  hit(...codes) {
    return codes.some(code => this.fresh.has(code));
  }
  set(code, active) {
    if (active && !this.down.has(code)) this.fresh.add(code);
    if (active) this.down.add(code);
    else if (this.fresh.has(code)) this.late.add(code);
    else this.down.delete(code);
  }
  tap(code) {
    this.fresh.add(code);
  }
  aim(left, top, down) {
    const point = this.point;
    point.x = left;
    point.y = top;
    point.used = true;
    if (down === undefined) return;
    if (down && !point.down) {
      point.hit = true;
      point.startX = left;
      point.startY = top;
    }
    if (!down && point.hit) {
      point.late = true;
      return;
    }
    if (!down && point.down) point.up = true;
    point.down = down;
  }
  // Called after every step so that a press counts once. Even the shortest press lasts one step.
  clear() {
    this.fresh.clear();
    for (const code of this.late) this.down.delete(code);
    this.late.clear();
    const { point } = this;
    point.hit = false;
    point.up = Boolean(point.late);
    if (point.late) point.down = point.late = false;
  }
  get side() {
    return (this.held("KeyD", "ArrowRight") ? 1 : 0) - (this.held("KeyA", "ArrowLeft") ? 1 : 0);
  }
  get rise() {
    return (this.held("KeyS", "ArrowDown") ? 1 : 0) - (this.held("KeyW", "ArrowUp") ? 1 : 0);
  }
}

const Sound = {
  on: false,
  context: null,
  last: {},
  play(start, end, length = 0.1, wave = "triangle", volume = 0.1) {
    if (!this.on) return;
    const now = performance.now();
    if (now - (this.last[start] || 0) < 50) return;
    this.last[start] = now;
    this.context = this.context || new AudioContext();
    const begin = this.context.currentTime;
    const tone = this.context.createOscillator();
    const gain = this.context.createGain();
    tone.type = wave;
    tone.frequency.setValueAtTime(start, begin);
    tone.frequency.exponentialRampToValueAtTime(Math.max(20, end), begin + length);
    gain.gain.setValueAtTime(volume, begin);
    gain.gain.exponentialRampToValueAtTime(0.0001, begin + length);
    tone.connect(gain).connect(this.context.destination);
    tone.start(begin);
    tone.stop(begin + length);
  }
};

// Base of a running game. size is the logical view: 600 high, width follows the window.
class Play {
  constructor(size, options = {}) {
    this.size = size;
    this.auto = Boolean(options.auto);
    this.input = new Input();
    this.time = 0;
    this.score = 0;
    this.over = null;
    this.floats = [];
    this.bits = [];
    this.shake = 0;
    this.start();
  }
  tick(delta) {
    if (this.over) return;
    this.time += delta;
    this.shake = Math.max(0, this.shake - delta * 26);
    if (this.auto) this.bot(delta);
    this.step(delta);
    this.input.clear();
    for (const float of this.floats) {
      float.left -= delta;
      float.y -= delta * 46;
    }
    for (const bit of this.bits) {
      bit.left -= delta;
      bit.x += bit.moveX * delta;
      bit.y += bit.moveY * delta;
      bit.moveY += bit.fall * delta;
    }
    this.floats = this.floats.filter(float => float.left > 0);
    this.bits = this.bits.filter(bit => bit.left > 0);
  }
  end(title, unit) {
    if (!this.over) this.over = { title, unit, score: this.score };
  }
  say(left, top, words, color = "#fff", size = 20) {
    if (this.floats.length < 50) this.floats.push({ x: left, y: top, words, color, size, left: 0.95 });
  }
  burst(left, top, amount, colors, speed = 190, fall = 420) {
    if (this.bits.length > 420) return;
    for (let number = 0; number < amount; number += 1) {
      const angle = Math.random() * TAU;
      const pace = speed * between(0.3, 1);
      const life = between(0.35, 0.85);
      this.bits.push({ x: left, y: top, moveX: Math.cos(angle) * pace, moveY: Math.sin(angle) * pace, fall, size: between(2.5, 7), color: pickOne(colors), left: life, life });
    }
  }
  drawBits(paint) {
    for (const bit of this.bits) {
      paint.globalAlpha = bit.left / bit.life;
      paint.fillStyle = bit.color;
      paint.fillRect(bit.x - bit.size / 2, bit.y - bit.size / 2, bit.size, bit.size);
    }
    paint.globalAlpha = 1;
    for (const float of this.floats) {
      paint.globalAlpha = Math.min(1, float.left * 2.4);
      words(paint, float.words, float.x, float.y, float.size, float.color, { edge: "rgba(0,0,0,.75)" });
    }
    paint.globalAlpha = 1;
  }
}

const FACE = "'Lilita One', 'Arial Black', sans-serif";

function words(paint, text, left, top, size = 18, color = "#fff", options = {}) {
  paint.font = `${options.weight || 400} ${size}px ${options.face || FACE}`;
  paint.textAlign = options.align || "center";
  paint.textBaseline = options.base || "alphabetic";
  if (options.edge) {
    paint.lineJoin = "round";
    paint.strokeStyle = options.edge;
    paint.lineWidth = options.thick || Math.max(3, size * 0.2);
    paint.strokeText(text, left, top, options.wide);
  }
  paint.fillStyle = color;
  paint.fillText(text, left, top, options.wide);
}

function disc(paint, left, top, radius, color, tall = radius) {
  paint.fillStyle = color;
  paint.beginPath();
  paint.ellipse(left, top, Math.max(0, radius), Math.max(0, tall), 0, 0, TAU);
  paint.fill();
}

function box(paint, left, top, width, height, color, round = 0) {
  paint.fillStyle = color;
  paint.beginPath();
  paint.roundRect(left, top, Math.max(0, width), Math.max(0, height), round);
  paint.fill();
}

function shape(paint, points, color) {
  paint.fillStyle = color;
  paint.beginPath();
  for (const [left, top] of points) paint.lineTo(left, top);
  paint.closePath();
  paint.fill();
}

function gauge(paint, left, top, width, height, share, color, ground = "rgba(0,0,0,.55)") {
  box(paint, left - 2, top - 2, width + 4, height + 4, ground, height / 2 + 2);
  box(paint, left, top, width * clamp(share, 0, 1), height, color, height / 2);
}

function fade(paint, top, bottom, ...colors) {
  const shade = paint.createLinearGradient(0, top, 0, bottom);
  colors.forEach((color, number) => shade.addColorStop(number / (colors.length - 1), color));
  return shade;
}

function shine(paint, left, top, radius, color) {
  const shade = paint.createRadialGradient(left, top, 0, left, top, radius);
  shade.addColorStop(0, color);
  shade.addColorStop(1, "rgba(0,0,0,0)");
  paint.fillStyle = shade;
  paint.fillRect(left - radius, top - radius, radius * 2, radius * 2);
}

function picture(width, height, draw) {
  const copy = document.createElement("canvas");
  copy.width = width;
  copy.height = height;
  draw(copy.getContext("2d"), width, height);
  return copy;
}
