// Sound effects without files: every effect is rendered once into a few variations and then only played back.
// There is no music. The ambience is filtered noise, far below the effects.

const SOUND_RATE = 44100
const VARIATIONS = 4
// Loudness of a finished buffer before its own level is applied.
const EVEN_LOUDNESS = 0.1
const MOST_VOICES = 30
// Silence behind each variation, so that no echo reaches the next one.
const TAIL_SECONDS = 0.35
const fromDecibel = (decibel) => 10 ** (decibel / 20)

// The same numbers on every start, so that the effects can be measured once and stay that way.
function createChance(seed) {
  let state = seed * 7919 + 1
  const next = () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
  const between = (low, high) => low + (high - low) * next()
  return { next, between, vary: (amount) => 1 + amount * (next() * 2 - 1) }
}

function noiseBuffer(stage, seconds, chance) {
  const buffer = stage.createBuffer(1, Math.ceil(stage.sampleRate * seconds), stage.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let index = 0; index < samples.length; index += 1) samples[index] = chance.next() * 2 - 1
  return buffer
}

// A small room of stone: a few early reflections and a tail that gets darker.
function roomImpulse(stage, seconds, chance) {
  const buffer = stage.createBuffer(1, Math.ceil(stage.sampleRate * seconds), stage.sampleRate)
  const samples = buffer.getChannelData(0)
  let smooth = 0
  for (let index = 0; index < samples.length; index += 1) {
    const share = index / samples.length
    smooth += (chance.next() * 2 - 1 - smooth) * (0.55 - 0.45 * share)
    samples[index] = smooth * Math.exp(-6.5 * share) * Math.min(index / (stage.sampleRate * 0.004), 1)
  }
  for (const delay of [0.007, 0.013, 0.021, 0.034]) samples[Math.floor(delay * stage.sampleRate)] += chance.between(0.8, 1.4) * (chance.next() < 0.5 ? -1 : 1)
  return buffer
}

// Building blocks of the recipes. All times are relative to the start of the variation.
function createKit(stage, start, output, noise, chance) {
  const shape = (param, begin, attack, length, peak) => {
    param.setValueAtTime(0, begin)
    param.linearRampToValueAtTime(peak, begin + attack)
    param.exponentialRampToValueAtTime(peak * 0.0008, begin + attack + length)
    param.linearRampToValueAtTime(0, begin + attack + length + 0.005)
  }
  const glide = (param, begin, seconds, from, to) => {
    param.setValueAtTime(from, begin)
    if (to !== from) param.exponentialRampToValueAtTime(to, begin + seconds)
  }
  const volume = (begin, attack, length, peak) => {
    const gain = stage.createGain()
    gain.gain.value = 0
    shape(gain.gain, begin, attack, length, peak)
    gain.connect(output)
    return gain
  }
  // Filtered noise: air, paper, friction, impact.
  const hiss = ({ after = 0, length, attack = 0.001, peak = 1, type = 'bandpass', from, to = from, sharp = 0.8 }) => {
    const begin = start + after
    const source = stage.createBufferSource()
    source.buffer = noise
    source.loop = true
    const filter = stage.createBiquadFilter()
    filter.type = type
    filter.Q.value = sharp
    glide(filter.frequency, begin, attack + length, from, to)
    source.connect(filter).connect(volume(begin, attack, length, peak))
    source.start(begin, chance.between(0, noise.duration))
    source.stop(begin + attack + length + 0.01)
  }
  const tone = ({ after = 0, length, attack = 0.001, peak = 1, wave = 'sine', from, to = from }) => {
    const begin = start + after
    const source = stage.createOscillator()
    source.type = wave
    glide(source.frequency, begin, attack + length, from, to)
    source.connect(volume(begin, attack, length, peak))
    source.start(begin)
    source.stop(begin + attack + length + 0.01)
  }
  // Resonances of a struck body: [ratio to the base, loudness, seconds].
  const body = (base, parts, { after = 0, peak = 1, attack = 0.001 } = {}) => {
    // Nobody hears parts above 16 kHz.
    for (const [ratio, loudness, length] of parts.filter(([wanted]) => base * wanted < 16000)) tone({ after, length: length * chance.vary(0.12), attack, peak: peak * loudness * chance.vary(0.15), from: base * ratio * chance.vary(0.006) })
  }
  // Many tiny bursts: rustle, crunch, splinters, crackle.
  const grains = ({ after = 0, length, count, low, high, size = 0.012, peak = 1, sharp = 1.5, fade = 1 }) => {
    for (let number = 0; number < count; number += 1) {
      const share = (number + chance.next()) / count
      const loudness = 2 * peak * (1 - fade * share) * chance.between(0.3, 1)
      if (loudness > 0.002) hiss({ after: after + share * length, length: size * chance.between(0.5, 1.8), attack: 0.0006, peak: loudness, from: low * (high / low) ** chance.next(), sharp })
    }
  }
  // Voices and creaks: a rough source through two resonances and a soft overload.
  const throat = ({ after = 0, length, attack = 0.01, peak = 1, from, to = from, open, close = open, rough = 0, sharp = 4 }) => {
    const begin = start + after
    const source = stage.createOscillator()
    source.type = 'sawtooth'
    glide(source.frequency, begin, attack + length, from, to)
    if (rough > 0) {
      const flutter = stage.createBufferSource()
      flutter.buffer = noise
      flutter.loop = true
      flutter.playbackRate.value = 0.004
      const depth = stage.createGain()
      depth.gain.value = from * rough
      flutter.connect(depth).connect(source.frequency)
      flutter.start(begin, chance.between(0, 1))
      flutter.stop(begin + attack + length + 0.01)
    }
    const drive = stage.createWaveShaper()
    drive.curve = Float32Array.from({ length: 257 }, (unused, index) => Math.tanh((index / 128 - 1) * 2.4))
    const gain = volume(begin, attack, length, peak)
    source.connect(drive)
    for (const [index, ratio] of [1, 2.3].entries()) {
      const filter = stage.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = sharp
      glide(filter.frequency, begin, attack + length, open * ratio, close * ratio)
      const share = stage.createGain()
      share.gain.value = index === 0 ? 1 : 0.45
      drive.connect(filter).connect(share).connect(gain)
    }
    source.start(begin)
    source.stop(begin + attack + length + 0.01)
  }
  return { hiss, tone, body, grains, throat, chance, vary: chance.vary }
}

const WOOD = [[1, 1, 0.09], [2.57, 0.5, 0.06], [4.95, 0.28, 0.035], [7.1, 0.12, 0.02]]
const METAL = [[1, 0.7, 0.16], [2.76, 1, 0.12], [5.4, 0.6, 0.08], [8.9, 0.3, 0.05]]
const BRONZE = [[0.5, 0.5, 1.1], [1, 1, 0.8], [1.19, 0.6, 0.65], [1.5, 0.35, 0.5], [2, 0.5, 0.4], [2.74, 0.3, 0.25], [3.76, 0.2, 0.15]]
const GLASS = [[1, 1, 0.2], [2.32, 0.7, 0.13], [4.25, 0.5, 0.08], [6.63, 0.3, 0.05]]
const CHIME = [[1, 1, 0.42], [2.76, 0.28, 0.2], [5.4, 0.1, 0.09]]

const knock = (kit, base, { after = 0, peak = 1 } = {}) => {
  kit.hiss({ after, length: 0.012, peak: peak * 1.1, from: 2600 * kit.vary(0.15), sharp: 0.6 })
  kit.body(base * kit.vary(0.05), WOOD, { after, peak })
}
const thump = (kit, { after = 0, peak = 1, from = 130, to = 45, length = 0.16 }) => {
  kit.tone({ after, length, attack: 0.002, peak, from: from * kit.vary(0.07), to })
  kit.hiss({ after, length: length * 0.4, peak: peak * 0.7, type: 'lowpass', from: 700, to: 160 })
  // The part that small speakers can play
  kit.hiss({ after, length: 0.035, peak: peak * 0.55, from: from * 5, to: from * 2.5, sharp: 0.7 })
}
const rustle = (kit, { after = 0, length = 0.16, count = 16, peak = 1, low = 1800, high = 6500 }) => {
  kit.hiss({ after, length, attack: length * 0.25, peak: peak * 0.35, from: low * 1.3, to: high * 0.6, sharp: 0.7 })
  kit.grains({ after, length, count, low, high, size: 0.01, peak, fade: 0.6 })
}
const clink = (kit, base, { after = 0, peak = 1 } = {}) => {
  kit.hiss({ after, length: 0.004, peak: peak * 0.5, type: 'highpass', from: 5000 })
  kit.body(base * kit.vary(0.03), METAL, { after, peak })
}
const splinter = (kit, { after = 0, base = 2100, peak = 1, count = 9, spread = 0.2 }) => {
  kit.hiss({ after, length: 0.03, peak, type: 'highpass', from: 3200 })
  for (let number = 0; number < count; number += 1) kit.body(base * kit.chance.between(0.8, 2.1), GLASS, { after: after + spread * kit.chance.next() ** 1.6, peak: peak * kit.chance.between(0.15, 0.45) })
}

// One entry per SOUND number of game/world.blood.
// seconds: length of a variation, room: share of the echo, level: decibel against the even loudness,
// voices: how many may sound at once, gap: shortest pause in seconds, drift: random pitch, wide: stereo spread,
// lead: important, makes room for itself, never thinned out.
export const EFFECTS = {
  1: { name: 'start', seconds: 0.9, room: 0.35, level: -2, lead: true, make: (kit) => {
    // Time clock: lever, stamp, small bell
    kit.grains({ length: 0.12, count: 7, low: 1500, high: 3400, size: 0.008, peak: 0.5, fade: 0 })
    thump(kit, { after: 0.15, peak: 1.2, from: 150, to: 55 })
    clink(kit, 900, { after: 0.15, peak: 0.35 })
    kit.body(1480 * kit.vary(0.01), CHIME, { after: 0.27, peak: 0.55 })
  } },
  2: { name: 'pickup', seconds: 0.22, room: 0.12, level: -11, voices: 4, gap: 0.035, drift: 0.005, wide: 0.25, make: (kit) => {
    kit.body(1050, [[1, 1, 0.09], [2, 0.35, 0.06], [3.01, 0.14, 0.035]], { attack: 0.003 })
    kit.hiss({ length: 0.012, peak: 0.12, from: 6000 })
  } },
  3: { name: 'hurt', seconds: 0.35, room: 0.15, level: -1, gap: 0.12, lead: true, wide: 0.1, make: (kit) => {
    thump(kit, { peak: 1.3, from: 190, to: 60, length: 0.15 })
    kit.throat({ length: 0.17, attack: 0.012, peak: 1.1, from: 175 * kit.vary(0.08), to: 95, open: 620, close: 380, rough: 0.1 })
    kit.hiss({ length: 0.05, peak: 1, from: 1700, to: 700 })
  } },
  4: { name: 'over', seconds: 1.7, room: 0.5, level: 0, gap: 0.5, lead: true, wide: 0, make: (kit) => {
    // Heavy door, then a low bell that sinks
    thump(kit, { peak: 1.4, from: 110, to: 32, length: 0.5 })
    kit.grains({ after: 0.02, length: 0.3, count: 14, low: 300, high: 1300, peak: 0.5, size: 0.03 })
    kit.body(147, BRONZE, { after: 0.12, peak: 0.75 })
    kit.tone({ after: 0.12, length: 1.1, attack: 0.03, peak: 0.5, from: 98, to: 82, wave: 'triangle' })
  } },
  5: { name: 'hit', seconds: 0.12, room: 0.05, level: -15, voices: 4, gap: 0.045, drift: 0.09, wide: 0.5, make: (kit) => {
    kit.tone({ length: 0.05, peak: 0.9, from: 210 * kit.vary(0.12), to: 95 })
    kit.hiss({ length: 0.03, peak: 0.8, from: 1100 * kit.vary(0.25), to: 480, sharp: 0.7 })
  } },
  6: { name: 'kill', seconds: 0.28, room: 0.12, level: -13, voices: 4, gap: 0.06, drift: 0.1, wide: 0.55, make: (kit) => {
    // The debtor collapses into a heap of paper
    kit.hiss({ length: 0.13, attack: 0.012, peak: 0.8, from: 900 * kit.vary(0.2), to: 260, sharp: 0.9 })
    rustle(kit, { after: 0.02, length: 0.12, count: 8, peak: 0.45, low: 1400, high: 4200 })
  } },
  7: { name: 'level', seconds: 1.1, room: 0.35, level: -3, gap: 0.15, drift: 0, wide: 0, lead: true, make: (kit) => {
    for (const [index, pitch] of [784, 1175, 1568].entries()) kit.body(pitch, CHIME, { after: index * 0.055, peak: 0.6 + index * 0.12, attack: 0.002 })
    rustle(kit, { length: 0.2, count: 14, peak: 0.22 })
    kit.hiss({ after: 0.05, length: 0.4, attack: 0.12, peak: 0.1, from: 5200, to: 9000 })
  } },
  8: { name: 'sign', seconds: 0.5, room: 0.18, level: -3, gap: 0.05, wide: 0.1, lead: true, make: (kit) => {
    // Two strokes of a pen, then the stamp
    for (const after of [0, 0.06]) kit.hiss({ after, length: 0.045, attack: 0.012, peak: 0.9, from: 3400 * kit.vary(0.15), to: 5200, sharp: 1.8 })
    thump(kit, { after: 0.135, peak: 1.4, from: 165, to: 60, length: 0.13 })
    knock(kit, 310, { after: 0.135, peak: 0.55 })
  } },
  9: { name: 'shelve', seconds: 0.4, room: 0.15, level: -6, wide: 0.15, make: (kit) => {
    rustle(kit, { length: 0.15, count: 16, peak: 0.7 })
    thump(kit, { after: 0.16, peak: 0.5, from: 210, to: 85, length: 0.08 })
  } },
  10: { name: 'shred', seconds: 0.55, room: 0.1, level: -7, wide: 0.15, make: (kit) => {
    kit.throat({ length: 0.36, attack: 0.03, peak: 0.35, from: 125 * kit.vary(0.05), to: 98, open: 900, sharp: 2 })
    kit.grains({ after: 0.02, length: 0.36, count: 42, low: 2200, high: 7000, size: 0.012, peak: 0.9, fade: 0.4 })
  } },
  11: { name: 'zap', seconds: 0.75, room: 0.35, level: -7, voices: 2, gap: 0.09, drift: 0.1, wide: 0.5, make: (kit) => {
    kit.hiss({ length: 0.03, peak: 2.4, type: 'highpass', from: 1800 })
    kit.grains({ length: 0.12, count: 14, low: 1300, high: 6000, size: 0.012, peak: 1.1, fade: 0.7 })
    kit.hiss({ after: 0.015, length: 0.42, attack: 0.015, peak: 0.8, type: 'lowpass', from: 900, to: 110 })
    kit.tone({ after: 0.01, length: 0.2, peak: 0.6, from: 120, to: 38 })
  } },
  12: { name: 'bell', seconds: 1.3, room: 0.3, level: -8, voices: 2, gap: 0.2, drift: 0.02, wide: 0.2, make: (kit) => {
    kit.hiss({ length: 0.008, peak: 0.5, from: 3200 })
    kit.body(392 * kit.vary(0.01), BRONZE, { peak: 0.8 })
  } },
  13: { name: 'boss', seconds: 2, room: 0.5, level: 0, gap: 0.7, drift: 0.02, wide: 0, lead: true, make: (kit) => {
    // Horn of the high court
    for (const [detune, peak] of [[1, 0.7], [1.007, 0.6], [1.5, 0.3]]) kit.throat({ length: 1, attack: 0.3, peak, from: 73 * detune, to: 69 * detune, open: 330, close: 210, rough: 0.012, sharp: 1.4 })
    kit.tone({ length: 0.95, attack: 0.25, peak: 0.6, from: 55, to: 45 })
    kit.hiss({ length: 0.7, attack: 0.06, peak: 0.14, from: 700, to: 300 })
  } },
  14: { name: 'deny', seconds: 0.3, room: 0.1, level: -7, gap: 0.1, drift: 0.02, wide: 0, make: (kit) => {
    // Two dull knocks on a closed counter
    for (const after of [0, 0.09]) {
      kit.tone({ after, length: 0.06, peak: 1, from: 155 - after * 300, to: 95, wave: 'triangle' })
      kit.hiss({ after, length: 0.025, peak: 0.6, type: 'lowpass', from: 900 })
    }
  } },
  15: { name: 'gavel', seconds: 0.35, room: 0.22, level: -8, voices: 2, gap: 0.08, drift: 0.06, wide: 0.25, make: (kit) => {
    knock(kit, 440, { peak: 1.4 })
    thump(kit, { peak: 0.5, from: 170, to: 80, length: 0.07 })
  } },
  16: { name: 'letter', seconds: 0.28, room: 0.06, level: -14, voices: 2, gap: 0.08, drift: 0.08, wide: 0.4, make: (kit) => {
    kit.hiss({ length: 0.13, attack: 0.03, peak: 0.8, from: 1500, to: 3800 * kit.vary(0.15), sharp: 1.1 })
    rustle(kit, { length: 0.09, count: 7, peak: 0.6 })
  } },
  17: { name: 'coin', seconds: 0.35, room: 0.1, level: -15, voices: 3, gap: 0.07, drift: 0.07, wide: 0.45, make: (kit) => {
    clink(kit, 2050, { peak: 0.8 })
    clink(kit, 2480, { after: 0.035 * kit.vary(0.3), peak: 0.5 })
  } },
  18: { name: 'fire', seconds: 0.7, room: 0.12, level: -12, voices: 2, gap: 0.15, drift: 0.09, wide: 0.45, make: (kit) => {
    kit.hiss({ length: 0.4, attack: 0.09, peak: 1, type: 'lowpass', from: 420, to: 1300, sharp: 0.6 })
    kit.hiss({ length: 0.3, attack: 0.07, peak: 0.4, from: 700, to: 2100, sharp: 0.9 })
    kit.grains({ after: 0.12, length: 0.4, count: 10, low: 1500, high: 4500, size: 0.005, peak: 0.7, fade: 0.5 })
  } },
  19: { name: 'tape', seconds: 0.32, room: 0.12, level: -11, voices: 2, gap: 0.1, drift: 0.07, wide: 0.35, make: (kit) => {
    kit.hiss({ length: 0.07, attack: 0.05, peak: 0.6, from: 900, to: 3600, sharp: 2 })
    kit.hiss({ after: 0.085, length: 0.018, peak: 1.5, type: 'highpass', from: 1700 })
    kit.body(1250 * kit.vary(0.08), [[1, 0.35, 0.05], [2.4, 0.25, 0.03]], { after: 0.085 })
  } },
  20: { name: 'dog', seconds: 0.3, room: 0.14, level: -12, voices: 2, gap: 0.16, drift: 0.12, wide: 0.5, make: (kit) => {
    const pitch = 190 * kit.vary(0.18)
    kit.throat({ length: 0.05, attack: 0.012, peak: 1.4, from: pitch * 1.1, to: pitch * 1.9, open: 520, close: 980, rough: 0.2, sharp: 2.6 })
    kit.throat({ after: 0.055, length: 0.08, attack: 0.004, peak: 1.2, from: pitch * 1.9, to: pitch * 0.8, open: 980, close: 450, rough: 0.25, sharp: 2.6 })
    kit.hiss({ after: 0.02, length: 0.08, attack: 0.01, peak: 0.35, from: 1400 })
    // Teeth
    kit.hiss({ after: 0.14, length: 0.01, peak: 0.7, from: 2600, sharp: 2 })
  } },
  21: { name: 'clip', seconds: 0.3, room: 0.08, level: -14, voices: 2, gap: 0.1, drift: 0.08, wide: 0.45, make: (kit) => {
    kit.body(1700 * kit.vary(0.06), [[1, 0.5, 0.11], [2.1, 0.5, 0.07], [3.9, 0.3, 0.04]], {})
    for (let number = 0; number < 4; number += 1) kit.hiss({ after: number * 0.036, length: 0.018, attack: 0.008, peak: 0.6 - number * 0.12, from: 2600 + number * 200, sharp: 2 })
  } },
  22: { name: 'spikes', seconds: 0.35, room: 0.16, level: -10, voices: 2, gap: 0.12, drift: 0.07, wide: 0.25, make: (kit) => {
    for (const [index, after] of [0, 0.018, 0.034].entries()) kit.hiss({ after, length: 0.05, attack: 0.006, peak: 0.7, from: 1500 + index * 700, to: 4200 + index * 600, sharp: 3 })
    clink(kit, 640, { after: 0.045, peak: 0.6 })
    thump(kit, { after: 0.04, peak: 0.9, from: 140, to: 60, length: 0.08 })
  } },
  23: { name: 'shatter', seconds: 0.55, room: 0.18, level: -11, voices: 2, gap: 0.09, drift: 0.1, wide: 0.5, make: (kit) => {
    splinter(kit, { peak: 0.9, count: 10, spread: 0.2 })
    kit.tone({ length: 0.05, peak: 0.7, from: 260, to: 110 })
  } },
  24: { name: 'freeze', seconds: 0.5, room: 0.2, level: -14, voices: 2, gap: 0.14, drift: 0.08, wide: 0.5, make: (kit) => {
    // Ice that grows: crackles rising in pitch
    for (let number = 0; number < 9; number += 1) kit.hiss({ after: 0.02 * number * kit.vary(0.3), length: 0.012, peak: 0.4 + number * 0.05, from: 1900 + number * 420, sharp: 5 })
    kit.hiss({ length: 0.22, attack: 0.08, peak: 0.25, from: 3000, to: 6500, sharp: 1.5 })
    kit.body(2650 * kit.vary(0.04), GLASS, { after: 0.16, peak: 0.35 })
  } },
  25: { name: 'rune', seconds: 1, room: 0.4, level: -9, voices: 2, gap: 0.3, drift: 0.03, wide: 0.25, make: (kit) => {
    // Humming stone: two close tones beat against each other
    for (const [pitch, peak] of [[164, 0.8], [168.5, 0.8], [247, 0.4], [331, 0.3], [495, 0.12]]) kit.tone({ length: 0.65, attack: 0.09, peak, from: pitch, to: pitch * 1.015 })
    kit.hiss({ length: 0.45, attack: 0.15, peak: 0.25, from: 700, to: 1700, sharp: 6 })
  } },
  26: { name: 'chest', seconds: 1, room: 0.25, level: -4, wide: 0.15, lead: true, make: (kit) => {
    knock(kit, 420, { peak: 0.6 })
    clink(kit, 1150, { after: 0.02, peak: 0.25 })
    // The hinge sticks and slips
    kit.throat({ after: 0.09, length: 0.3, attack: 0.1, peak: 2.6, from: 34 * kit.vary(0.15), to: 82, open: 850, close: 1350, rough: 0.7, sharp: 7 })
    kit.throat({ after: 0.3, length: 0.22, attack: 0.07, peak: 1.8, from: 60, to: 105, open: 1100, close: 1700, rough: 0.6, sharp: 8 })
    thump(kit, { after: 0.56, peak: 0.55, from: 135, to: 65, length: 0.12 })
  } },
  27: { name: 'magnet', seconds: 1, room: 0.25, level: -4, wide: 0, lead: true, make: (kit) => {
    kit.throat({ length: 0.6, attack: 0.12, peak: 0.6, from: 62, to: 145, open: 260, close: 900, sharp: 2.4 })
    kit.hiss({ length: 0.45, attack: 0.25, peak: 0.45, from: 500, to: 3200, sharp: 2.5 })
    clink(kit, 1350, { after: 0.6, peak: 0.4 })
  } },
  28: { name: 'bomb', seconds: 1.8, room: 0.4, level: 2, wide: 0, lead: true, make: (kit) => {
    kit.hiss({ length: 0.03, peak: 1.4, from: 1800, sharp: 0.5 })
    kit.tone({ length: 0.65, attack: 0.003, peak: 1.8, from: 125, to: 27 })
    kit.hiss({ length: 0.85, attack: 0.008, peak: 1.6, type: 'lowpass', from: 1500, to: 70 })
    kit.grains({ after: 0.12, length: 0.8, count: 26, low: 400, high: 2600, size: 0.02, peak: 0.5 })
  } },
  29: { name: 'snack', seconds: 0.55, room: 0.05, level: -6, wide: 0.1, make: (kit) => {
    for (const after of [0, 0.17]) {
      kit.grains({ after, length: 0.09, count: 18, low: 900, high: 4200, size: 0.009, peak: 1, fade: 0.6 })
      kit.tone({ after, length: 0.05, peak: 0.45, from: 190, to: 120 })
    }
    kit.tone({ after: 0.33, length: 0.07, attack: 0.02, peak: 0.5, from: 140, to: 250 })
  } },
  30: { name: 'stamp', seconds: 0.35, room: 0.2, level: -6, voices: 3, gap: 0.07, drift: 0.05, wide: 0.3, make: (kit) => {
    thump(kit, { peak: 1.4, from: 160, to: 55, length: 0.14 })
    knock(kit, 260, { peak: 0.45 })
    kit.hiss({ after: 0.09, length: 0.03, attack: 0.01, peak: 0.2, from: 2600 })
  } },
  31: { name: 'event', seconds: 1.3, room: 0.4, level: -3, gap: 0.5, drift: 0.01, wide: 0, lead: true, make: (kit) => {
    // Three strokes on the counter bell
    for (const after of [0, 0.15, 0.3]) kit.body(880, BRONZE.map(([ratio, loudness, length]) => [ratio, loudness, length * 0.45]), { after, peak: 0.7 })
    kit.throat({ after: 0.05, length: 0.6, attack: 0.1, peak: 0.45, from: 98, open: 420, sharp: 1.6 })
  } },
  32: { name: 'warning', seconds: 0.2, room: 0.08, level: -9, voices: 2, gap: 0.16, drift: 0.02, wide: 0.15, lead: true, make: (kit) => {
    for (const after of [0, 0.065]) {
      kit.body(1320, [[1, 0.8, 0.04], [2.8, 0.25, 0.02]], { after })
      kit.hiss({ after, length: 0.006, peak: 0.5, from: 3000 })
    }
  } },
  33: { name: 'slam', seconds: 0.9, room: 0.3, level: -2, voices: 2, gap: 0.1, drift: 0.06, wide: 0.2, lead: true, make: (kit) => {
    kit.tone({ length: 0.35, attack: 0.002, peak: 1.6, from: 115, to: 32 })
    kit.hiss({ length: 0.26, attack: 0.003, peak: 1.2, type: 'lowpass', from: 1300, to: 120 })
    kit.grains({ after: 0.05, length: 0.34, count: 14, low: 350, high: 1700, size: 0.016, peak: 0.5 })
  } },
  34: { name: 'dash', seconds: 0.55, room: 0.15, level: -6, voices: 2, gap: 0.12, drift: 0.08, wide: 0.3, make: (kit) => {
    kit.hiss({ length: 0.24, attack: 0.09, peak: 1, from: 350, to: 1500, sharp: 1.3 })
    kit.throat({ length: 0.25, attack: 0.05, peak: 0.6, from: 80, to: 52, open: 380, close: 240, rough: 0.25, sharp: 2 })
  } },
  35: { name: 'mimic', seconds: 0.75, room: 0.25, level: -3, wide: 0.2, lead: true, make: (kit) => {
    knock(kit, 330, { peak: 0.9 })
    kit.throat({ after: 0.05, length: 0.42, attack: 0.05, peak: 1.2, from: 118 * kit.vary(0.1), to: 62, open: 700, close: 330, rough: 0.45, sharp: 2.4 })
    for (const after of [0.32, 0.4]) kit.hiss({ after, length: 0.014, peak: 0.9, from: 2300, sharp: 2 })
  } },
  36: { name: 'break', seconds: 0.45, room: 0.15, level: -6, voices: 2, gap: 0.08, drift: 0.09, wide: 0.25, make: (kit) => {
    knock(kit, 230, { peak: 0.9 })
    kit.grains({ after: 0.01, length: 0.22, count: 20, low: 650, high: 3300, size: 0.014, peak: 0.95, sharp: 3 })
    for (const after of [0.09, 0.17]) knock(kit, kit.chance.between(380, 700), { after: after * kit.vary(0.3), peak: 0.3 })
  } },
  37: { name: 'hover', seconds: 0.08, room: 0, level: -17, gap: 0.03, drift: 0.03, wide: 0, make: (kit) => {
    kit.hiss({ length: 0.007, peak: 0.8, from: 2300 * kit.vary(0.08), sharp: 1.5 })
    kit.tone({ length: 0.018, peak: 0.6, from: 640 })
  } },
  38: { name: 'click', seconds: 0.14, room: 0.06, level: -10, gap: 0.03, drift: 0.03, wide: 0, make: (kit) => {
    kit.hiss({ length: 0.008, peak: 0.9, from: 1800 })
    kit.body(520, WOOD, { peak: 0.6 })
    kit.hiss({ after: 0.045, length: 0.006, peak: 0.4, from: 2700 })
  } },
  39: { name: 'page', seconds: 0.4, room: 0.08, level: -10, gap: 0.05, drift: 0.05, wide: 0.15, make: (kit) => {
    kit.hiss({ length: 0.14, attack: 0.07, peak: 0.8, from: 1300, to: 3900, sharp: 0.9 })
    rustle(kit, { after: 0.02, length: 0.2, count: 18, peak: 0.5 })
    kit.hiss({ after: 0.21, length: 0.03, peak: 0.45, type: 'lowpass', from: 1300 })
  } },
  40: { name: 'win', seconds: 2.1, room: 0.45, level: 0, gap: 0.5, drift: 0, wide: 0, lead: true, make: (kit) => {
    // Final stamp, case closed: two knocks, one stamp, one bright bell
    knock(kit, 290, { peak: 0.9 })
    knock(kit, 290, { after: 0.16, peak: 0.9 })
    thump(kit, { after: 0.38, peak: 1.6, from: 150, to: 45, length: 0.25 })
    kit.body(587, BRONZE, { after: 0.4, peak: 0.6 })
    kit.body(1175, CHIME, { after: 0.42, peak: 0.55 })
    kit.grains({ after: 0.5, length: 0.7, count: 14, low: 3500, high: 7500, size: 0.02, peak: 0.12, sharp: 8 })
  } },
  41: { name: 'blast', seconds: 0.6, room: 0.2, level: -9, voices: 3, gap: 0.08, drift: 0.1, wide: 0.5, make: (kit) => {
    kit.tone({ length: 0.2, attack: 0.002, peak: 1.2, from: 150 * kit.vary(0.1), to: 42 })
    kit.hiss({ length: 0.26, attack: 0.004, peak: 1.2, type: 'lowpass', from: 1700, to: 140 })
    kit.grains({ after: 0.05, length: 0.18, count: 7, low: 700, high: 2400, size: 0.008, peak: 0.4 })
  } },
  42: { name: 'fall', seconds: 1.7, room: 0.45, level: 1, wide: 0, lead: true, make: (kit) => {
    kit.throat({ length: 0.75, attack: 0.04, peak: 1, from: 105, to: 34, open: 520, close: 170, rough: 0.25, sharp: 1.8 })
    thump(kit, { after: 0.55, peak: 1.8, from: 110, to: 30, length: 0.5 })
    rustle(kit, { after: 0.58, length: 0.5, count: 30, peak: 0.5, low: 1100, high: 4500 })
  } },
  43: { name: 'steam', seconds: 0.7, room: 0.12, level: -14, voices: 2, gap: 0.15, drift: 0.08, wide: 0.6, make: (kit) => {
    kit.hiss({ length: 0.45, attack: 0.02, peak: 1, type: 'highpass', from: 2600, to: 4200 })
    kit.hiss({ length: 0.25, attack: 0.01, peak: 0.7, from: 600, to: 1500 })
  } },
  44: { name: 'gear', seconds: 0.7, room: 0.22, level: -5, wide: 0.1, lead: true, make: (kit) => {
    // Buckle and cloth
    rustle(kit, { length: 0.2, count: 12, peak: 0.35, low: 700, high: 2600 })
    clink(kit, 880, { after: 0.07, peak: 0.7 })
    clink(kit, 1320, { after: 0.17, peak: 0.6 })
    thump(kit, { after: 0.17, peak: 0.5, from: 170, to: 80, length: 0.08 })
  } },
  45: { name: 'seal', seconds: 0.6, room: 0.2, level: -4, wide: 0, lead: true, make: (kit) => {
    // Press into wax
    kit.hiss({ length: 0.12, attack: 0.06, peak: 0.4, from: 420, to: 900, sharp: 1.5 })
    thump(kit, { after: 0.11, peak: 1.3, from: 120, to: 50, length: 0.16 })
    kit.grains({ after: 0.15, length: 0.12, count: 6, low: 1200, high: 2600, size: 0.008, peak: 0.35 })
    kit.body(740, CHIME, { after: 0.14, peak: 0.2 })
  } },
  46: { name: 'door', seconds: 0.7, room: 0.35, level: -6, wide: 0, make: (kit) => {
    clink(kit, 760, { peak: 0.35 })
    knock(kit, 340, { after: 0.02, peak: 0.6 })
    kit.throat({ after: 0.06, length: 0.13, attack: 0.05, peak: 1.3, from: 48, to: 72, open: 700, close: 950, rough: 0.6, sharp: 6 })
    thump(kit, { after: 0.24, peak: 1.2, from: 125, to: 50, length: 0.18 })
  } },
  47: { name: 'throw', seconds: 0.25, room: 0.08, level: -14, voices: 2, gap: 0.12, drift: 0.1, wide: 0.5, make: (kit) => {
    kit.hiss({ length: 0.1, attack: 0.035, peak: 0.9, from: 700, to: 1900 * kit.vary(0.15), sharp: 1.6 })
    kit.grains({ length: 0.05, count: 6, low: 1500, high: 4200, peak: 0.5 })
  } },
}

const SOUND_NUMBERS = Object.keys(EFFECTS).map(Number)
const numberOf = (name) => SOUND_NUMBERS.find((number) => EFFECTS[number].name === name)
// Some events push a general sound next to their own one. The special one wins inside a step.
const REPLACED = [['event', 'boss'], ['magnet', 'bell'], ['bomb', 'kill'], ['break', 'shred'], ['deny', 'sign'], ['chest', 'bell'], ['gavel', 'hit'], ['spikes', 'hit'], ['fall', 'kill']].map((names) => names.map(numberOf))
const PICKUP = numberOf('pickup')
// Quick pickups climb this scale in semitones.
const PICKUP_STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]

// Loudest tenth of a second. Deep parts count less, as they do for the ear.
function measureLoudness(samples, rate) {
  const frame = Math.floor(rate * 0.025)
  const powers = []
  const keep = Math.exp((-2 * Math.PI * 180) / rate)
  let slow = 0
  let power = 0
  for (let index = 0; index < samples.length; index += 1) {
    slow = samples[index] + (slow - samples[index]) * keep
    power += (samples[index] - slow * 0.8) ** 2
    if ((index + 1) % frame !== 0) continue
    powers.push(power / frame)
    power = 0
  }
  let loudest = 0
  for (let index = 0; index < powers.length; index += 1) loudest = Math.max(loudest, (powers[index] + (powers[index + 1] ?? 0) + (powers[index + 2] ?? 0) + (powers[index + 3] ?? 0)) / 4)
  return Math.sqrt(loudest)
}

// Cuts one variation out, sets it to the even loudness and drops the silence behind it.
function finishVariation(samples, rate) {
  let peak = 0
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample))
  const scale = Math.min(EVEN_LOUDNESS / Math.max(measureLoudness(samples, rate), 1e-6), 0.95 / Math.max(peak, 1e-6))
  let last = samples.length - 1
  while (last > 400 && Math.abs(samples[last]) < peak * 0.0012) last -= 1
  const fade = Math.min(Math.floor(rate * 0.012), last)
  const result = new Float32Array(last + 1)
  for (let index = 0; index <= last; index += 1) result[index] = samples[index] * scale * Math.min((last - index) / fade, 1)
  return result
}

export async function renderEffect(number) {
  const effect = EFFECTS[number]
  const slot = effect.seconds + TAIL_SECONDS
  const stage = new OfflineAudioContext(1, Math.ceil(SOUND_RATE * slot * VARIATIONS), SOUND_RATE)
  const chance = createChance(number)
  const noise = noiseBuffer(stage, 1.5, chance)
  const room = stage.createConvolver()
  room.normalize = true
  room.buffer = roomImpulse(stage, 0.25 + effect.room * 1.2, chance)
  const echo = stage.createGain()
  echo.gain.value = effect.room * 1.6
  room.connect(echo).connect(stage.destination)
  const output = stage.createGain()
  output.connect(stage.destination)
  output.connect(room)
  for (let index = 0; index < VARIATIONS; index += 1) effect.make(createKit(stage, index * slot, output, noise, chance))
  const samples = (await stage.startRendering()).getChannelData(0)
  return Array.from({ length: VARIATIONS }, (unused, index) => {
    const from = Math.floor(index * slot * SOUND_RATE)
    const finished = finishVariation(samples.subarray(from, from + Math.floor(effect.seconds * SOUND_RATE)), SOUND_RATE)
    const buffer = new AudioBuffer({ length: finished.length, sampleRate: SOUND_RATE })
    buffer.copyToChannel(finished, 0)
    return buffer
  })
}

// Ambience by place number of the floor: rumble and air as [frequency, share], gusts per loop, drips, crackle.
const AIR_SECONDS = 12
const AIR_RATE = 22050
const AIR_LOUDNESS = 0.0045
const PLACE_AIR = [
  { rumble: [110, 0.8], air: [420, 0.35], gusts: 3 },
  { rumble: [90, 0.4], air: [560, 0.6], gusts: 5, drips: 6 },
  { rumble: [75, 1.6], air: [1700, 0.18], gusts: 4, crackle: 26 },
  { rumble: [130, 0.5], air: [800, 0.22], gusts: 2, crackle: 9 },
  { rumble: [100, 0.6], air: [650, 0.4], gusts: 6, crackle: 40 },
  { rumble: [60, 1.2], air: [330, 0.6], gusts: 4, drips: 2 },
  { rumble: [120, 0.6], air: [500, 0.4], gusts: 4, crackle: 14 },
]

export async function renderAir(place) {
  const recipe = PLACE_AIR[place]
  const seconds = AIR_SECONDS + 1
  const stage = new OfflineAudioContext(2, AIR_RATE * seconds, AIR_RATE)
  const chance = createChance(500 + place)
  for (const side of [-0.7, 0.7]) {
    const panner = stage.createStereoPanner()
    panner.pan.value = side
    panner.connect(stage.destination)
    const noise = noiseBuffer(stage, seconds, chance)
    for (const [index, [frequency, share]] of [recipe.rumble, recipe.air].entries()) {
      const source = stage.createBufferSource()
      source.buffer = noise
      const filter = stage.createBiquadFilter()
      filter.type = index === 0 ? 'lowpass' : 'bandpass'
      filter.frequency.value = frequency
      filter.Q.value = index === 0 ? 0.5 : 1.1
      const gain = stage.createGain()
      gain.gain.value = share * (index === 0 ? 3 : 1)
      if (index === 1) {
        const swell = Float32Array.from({ length: recipe.gusts * 2 + 1 }, (unused, point) => share * (point % 2 === 0 ? 0.35 : chance.between(0.8, 1.5)))
        gain.gain.setValueCurveAtTime(swell, 0, seconds)
      }
      source.connect(filter).connect(gain).connect(panner)
      source.start(0)
    }
    const room = stage.createConvolver()
    room.buffer = roomImpulse(stage, 1.1, chance)
    room.connect(panner)
    const kit = createKit(stage, 0, room, noise, chance)
    for (let number = 0; number < (recipe.drips ?? 0) / 2; number += 1) kit.tone({ after: chance.between(0.2, seconds - 1.5), length: 0.05, attack: 0.003, peak: chance.between(0.6, 1.3), from: chance.between(900, 1500), to: 1900 })
    if (recipe.crackle) kit.grains({ after: 0.2, length: seconds - 0.5, count: recipe.crackle, low: 700, high: 2400, size: 0.007, peak: 1.2, fade: 0 })
  }
  const rendered = await stage.startRendering()
  const loop = new AudioBuffer({ length: AIR_RATE * AIR_SECONDS, numberOfChannels: 2, sampleRate: AIR_RATE })
  const channels = [0, 1].map((channel) => rendered.getChannelData(channel))
  let power = 0
  for (const samples of channels) for (const sample of samples) power += sample * sample
  const scale = AIR_LOUDNESS / Math.sqrt(power / (channels[0].length * 2))
  for (const [channel, samples] of channels.entries()) {
    const target = loop.getChannelData(channel)
    for (let index = 0; index < target.length; index += 1) {
      // The extra second at the end fades into the beginning, so the loop has no seam.
      const blend = Math.min(index / AIR_RATE, 1)
      target[index] = scale * (blend < 1 ? samples[index] * Math.sqrt(blend) + samples[target.length + index] * Math.sqrt(1 - blend) : samples[index])
    }
  }
  return loop
}

// Straight up to 0.6, then bent, never above 0.9. Behind the compressor this only catches the sharpest peaks.
const limitCurve = () => Float32Array.from({ length: 4097 }, (unused, index) => {
  const value = index / 2048 - 1
  const size = Math.abs(value)
  return Math.sign(value) * (size < 0.6 ? size : 0.6 + 0.3 * Math.tanh((size - 0.6) / 0.3))
})

// Plays finished buffers in any audio context, also in an offline one for measuring.
export function createMixer(context, effects, chance = createChance(Date.now() % 100000)) {
  const volume = context.createGain()
  volume.connect(context.destination)
  const limiter = context.createWaveShaper()
  limiter.curve = limitCurve()
  limiter.connect(volume)
  const compressor = context.createDynamicsCompressor()
  compressor.threshold.value = -20
  compressor.knee.value = 10
  compressor.ratio.value = 7
  compressor.attack.value = 0.002
  compressor.release.value = 0.16
  compressor.connect(limiter)
  // Important sounds go straight on, the crowd steps back for them.
  const crowd = context.createGain()
  crowd.connect(compressor)
  const states = new Map()
  let voices = []
  let chain = 0
  let air = null

  function fadeOut(voice, now) {
    voice.gain.gain.setValueAtTime(voice.level, now)
    voice.gain.gain.linearRampToValueAtTime(0, now + 0.015)
    voice.source.stop(now + 0.02)
    voice.until = now
  }

  function playOne(number, now) {
    const effect = EFFECTS[number]
    const buffers = effects[number]
    if (!effect || !buffers) return
    const state = states.get(number) ?? { last: -9, heat: 0, variation: 0 }
    const pause = now - state.last
    if (pause < (effect.gap ?? 0.06)) return
    voices = voices.filter((voice) => voice.until > now)
    if (!effect.lead && voices.length >= MOST_VOICES) return
    const same = voices.filter((voice) => voice.number === number)
    if (same.length >= (effect.voices ?? 2)) fadeOut(same[0], now)
    // Whatever repeats without a break gets quieter, so its total loudness stays about the same.
    state.heat = state.heat * Math.exp(-pause / 1.2) + 1
    state.last = now
    // Never the same variation twice in a row.
    state.variation = (state.variation + 1 + Math.floor(chance.next() * (buffers.length - 1))) % buffers.length
    states.set(number, state)
    if (number === PICKUP) chain = pause < 0.45 ? Math.min(chain + 1, PICKUP_STEPS.length - 1) : 0
    const steps = number === PICKUP ? PICKUP_STEPS[chain] : 0
    const thinned = effect.lead ? 1 : 1 / Math.sqrt(1 + 0.45 * (state.heat - 1))
    const level = fromDecibel(effect.level) * thinned * chance.vary(0.1)
    const source = context.createBufferSource()
    source.buffer = buffers[state.variation]
    source.playbackRate.value = 2 ** (steps / 12) * chance.vary(effect.drift ?? 0.04)
    const gain = context.createGain()
    gain.gain.value = level
    const panner = context.createStereoPanner()
    panner.pan.value = (effect.wide ?? 0.2) * (chance.next() * 2 - 1)
    source.connect(gain).connect(panner).connect(effect.lead ? compressor : crowd)
    source.start(now)
    voices.push({ number, source, gain, level, until: now + source.buffer.duration / source.playbackRate.value })
    if (effect.lead) {
      crowd.gain.cancelScheduledValues(now)
      crowd.gain.setTargetAtTime(0.5, now, 0.015)
      crowd.gain.setTargetAtTime(1, now + Math.min(source.buffer.duration * 0.6, 0.7), 0.2)
    }
  }

  return {
    // All sounds of one time step.
    play(numbers) {
      if (numbers.length === 0) return
      const silenced = REPLACED.filter(([special]) => numbers.includes(special)).map(([, general]) => general)
      for (const number of new Set(numbers)) if (!silenced.includes(number)) playOne(number, context.currentTime)
    },
    breathe(buffer) {
      const now = context.currentTime
      if (air) {
        air.gain.gain.setTargetAtTime(0, now, 0.5)
        air.source.stop(now + 3)
      }
      air = null
      if (!buffer) return
      const source = context.createBufferSource()
      source.buffer = buffer
      source.loop = true
      const gain = context.createGain()
      gain.gain.setValueAtTime(0, now)
      gain.gain.setTargetAtTime(1, now, 0.8)
      source.connect(gain).connect(volume)
      source.start(now, chance.between(0, buffer.duration))
      air = { source, gain }
    },
    setVolume(level) {
      volume.gain.setTargetAtTime(level, context.currentTime, 0.015)
    },
  }
}

// Sound of the game. Rendering needs no input, playing starts with the first `wake`.
export function createSound() {
  const effects = {}
  const airs = new Map()
  let context = null
  let mixer = null
  let wanted = { volume: 0.6, muted: false }
  let place = -1
  let playedPlace = -1
  // Set when the browser has no sound at all. The game then stays silent and works.
  let broken = false
  const resume = () => context.resume().catch(() => {})

  // One effect after the other, so that the page stays smooth.
  async function prepare() {
    const first = ['click', 'hover', 'door', 'start', 'pickup', 'hit', 'kill', 'hurt', 'level', 'sign'].map(numberOf)
    for (const number of new Set([...first, ...SOUND_NUMBERS])) effects[number] = await renderEffect(number)
  }
  const level = () => (wanted.muted ? 0 : wanted.volume)

  async function followPlace() {
    if (!mixer || wanted.muted || playedPlace === place) return
    playedPlace = place
    if (place < 0) {
      mixer.breathe(null)
      return
    }
    const target = place
    if (!airs.has(target)) airs.set(target, renderAir(target))
    const buffer = await airs.get(target)
    if (target === place) mixer.breathe(buffer)
  }

  prepare().catch((error) => console.warn(`Sound effects are missing: ${error.message}`))
  document.addEventListener('visibilitychange', () => {
    if (!context) return
    if (document.hidden) context.suspend().catch(() => {})
    else resume()
  })

  return {
    // Browsers allow sound only after an input.
    wake() {
      if (broken) return
      try {
        if (!context) {
          context = new AudioContext({ latencyHint: 'interactive' })
          mixer = createMixer(context, effects)
          mixer.setVolume(level())
        }
      } catch (error) {
        broken = true
        mixer = null
        console.warn(`Sound is not available: ${error.message}`)
        return
      }
      if (context.state === 'suspended') resume()
      followPlace().catch(() => {})
    },
    set(changes) {
      wanted = { ...changes }
      if (mixer) mixer.setVolume(level())
      followPlace().catch(() => {})
    },
    play(numbers) {
      if (mixer && !wanted.muted && context.state === 'running') mixer.play(numbers)
    },
    // Ambience of a place, any unknown number is silence.
    enter(number) {
      place = PLACE_AIR[number] ? number : -1
      if (place !== playedPlace) followPlace().catch(() => {})
    },
  }
}
