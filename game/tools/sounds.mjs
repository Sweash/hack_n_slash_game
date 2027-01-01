// Renders every effect, every ambience and a minute of a real, crowded fight into dist/sounds as WAV, and prints
// peak and loudness. The fight goes through the same mixer as in the game. Needs dist/game.wasm.
// Usage: node tools/sounds.mjs [seconds of the fight] [office levels]
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadGame, KEYS } from '../web/bridge.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const globals = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim()
const { chromium } = createRequire(join(globals, 'index.js'))('playwright')
const fightSeconds = Number(process.argv[2] ?? 60)
const target = join(root, 'dist', 'sounds')
mkdirSync(target, { recursive: true })

// Plays with both switches on and keeps the loudest window: [second, sound numbers].
async function recordFight() {
  const game = await loadGame(readFileSync(join(root, 'dist', 'game.wasm')), 5)
  game.restore('{"office":[30,30,30,20,20,8],"best_seconds":1500,"best_level":60}')
  for (const press of [KEYS.choice2, KEYS.choice1, KEYS.confirm, KEYS.autoSign | KEYS.autoWalk]) {
    game.step(press)
    game.step(0)
  }
  const steps = []
  for (let step = 0; step < 72000 && game.stat(0) !== 5; step += 1) {
    game.step(step % 900 === 0 && game.stat(0) === 6 ? KEYS.confirm : 0)
    steps.push(game.sounds())
  }
  const length = Math.min(fightSeconds * 60, steps.length)
  let sum = 0
  let best = { sum: -1, start: 0 }
  for (let index = 0; index < steps.length; index += 1) {
    sum += steps[index].length - (index >= length ? steps[index - length].length : 0)
    if (index >= length - 1 && sum > best.sum) best = { sum, start: index - length + 1 }
  }
  const counts = {}
  for (const number of steps.flat()) counts[number] = (counts[number] ?? 0) + 1
  console.log(`fight: ${steps.length} steps, window from ${(best.start / 60).toFixed(0)} s with ${best.sum} sounds, all by number ${JSON.stringify(counts)}`)
  return steps.slice(best.start, best.start + length).map((numbers, index) => [index / 60, numbers]).filter(([, numbers]) => numbers.length > 0)
}

function writeWave(name, channels, rate) {
  const count = channels[0].length
  const data = Buffer.alloc(44 + count * channels.length * 2)
  data.write('RIFF', 0)
  data.writeUInt32LE(data.length - 8, 4)
  data.write('WAVEfmt ', 8)
  data.writeUInt32LE(16, 16)
  data.writeUInt16LE(1, 20)
  data.writeUInt16LE(channels.length, 22)
  data.writeUInt32LE(rate, 24)
  data.writeUInt32LE(rate * channels.length * 2, 28)
  data.writeUInt16LE(channels.length * 2, 32)
  data.writeUInt16LE(16, 34)
  data.write('data', 36)
  data.writeUInt32LE(data.length - 44, 40)
  let peak = 0
  let power = 0
  for (const [channel, samples] of channels.entries()) {
    for (let index = 0; index < count; index += 1) {
      peak = Math.max(peak, Math.abs(samples[index]))
      power += samples[index] ** 2
      data.writeInt16LE(Math.round(Math.max(Math.min(samples[index], 1), -1) * 32767), 44 + (index * channels.length + channel) * 2)
    }
  }
  writeFileSync(join(target, `${name}.wav`), data)
  console.log(`${name.padEnd(14)} ${(count / rate).toFixed(2)} s  peak ${peak.toFixed(3)}  rms ${(10 * Math.log10(power / count / channels.length)).toFixed(1)} dB`)
}

const module = readFileSync(join(root, 'web', 'audio.js'), 'utf8').replace(/^export /gm, '')
const tools = `
window.packBuffer = async (buffer) => {
  const channels = Array.from({ length: buffer.numberOfChannels }, (unused, channel) => new Uint8Array(buffer.getChannelData(channel).slice().buffer))
  const pack = (bytes) => new Promise((resolve) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]); reader.readAsDataURL(new Blob([bytes])) })
  return { rate: buffer.sampleRate, channels: await Promise.all(channels.map(pack)) }
}
window.oneEffect = async (number) => Promise.all((await renderEffect(number)).map(window.packBuffer))
window.oneAir = async (place) => window.packBuffer(await renderAir(place))
window.effectNames = () => Object.entries(EFFECTS).map(([number, effect]) => [Number(number), effect.name])
window.mixAll = async (events, seconds, airPlace) => {
  const before = performance.now()
  const effects = {}
  for (const number of Object.keys(EFFECTS)) effects[number] = await renderEffect(number)
  const prepared = performance.now() - before
  const stage = new OfflineAudioContext(2, 44100 * seconds, 44100)
  const mixer = createMixer(stage, effects, createChance(1))
  mixer.setVolume(1)
  const air = airPlace < 0 ? null : await renderAir(airPlace)
  mixer.breathe(air)
  const frames = new Map()
  for (const [second, numbers] of events) {
    const frame = Math.ceil(second * 44100 / 128) * 128
    frames.set(frame, [...(frames.get(frame) ?? []), ...numbers])
  }
  for (const [frame, numbers] of frames) if (frame < 44100 * seconds) stage.suspend(frame / 44100).then(() => { mixer.play(numbers); stage.resume() })
  return { prepared, ...(await window.packBuffer(await stage.startRendering())) }
}`

const unpack = ({ rate, channels }) => [channels.map((text) => { const bytes = Buffer.from(text, 'base64'); return new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)) }), rate]
const browser = await chromium.launch()
const page = await browser.newPage()
page.on('pageerror', (error) => console.log(`page error: ${error.message}`))
await page.setContent(`<script>${module}\n${tools}</script>`)
const names = await page.evaluate(() => window.effectNames())
for (const [number, name] of names) {
  const variations = await page.evaluate((wanted) => window.oneEffect(wanted), number)
  for (const [index, packed] of variations.entries()) writeWave(`${String(number).padStart(2, '0')}-${name}-${index}`, ...unpack(packed))
}
for (let place = 0; place < 7; place += 1) writeWave(`air-${place}`, ...unpack(await page.evaluate((wanted) => window.oneAir(wanted), place)))
const fight = await recordFight()
const mixed = await page.evaluate(([events, seconds]) => window.mixAll(events, seconds, 2), [fight, fightSeconds])
console.log(`all effects rendered in ${mixed.prepared.toFixed(0)} ms`)
writeWave('mix-fight', ...unpack(mixed))
// Harder than the game can be: every effect in every single step.
const everything = Array.from({ length: 1200 }, (unused, index) => [index / 60, names.map(([number]) => number)])
writeWave('mix-everything', ...unpack(await page.evaluate((events) => window.mixAll(events, 20, 2), everything)))
// Every effect alone through the mixer, two seconds apart, to compare the final loudness.
const parade = names.map(([number], index) => [index * 2.5, [number]])
writeWave('mix-parade', ...unpack(await page.evaluate(([events, seconds]) => window.mixAll(events, seconds, -1), [parade, names.length * 2.5])))
await browser.close()
