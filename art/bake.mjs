// Renders the figures and packs the atlas.
//   node art/bake.mjs            only models without a finished render, then pack
//   node art/bake.mjs all        everything
//   node art/bake.mjs 0 10-17    only these figures (others come from art/dist/raw)
//   node art/bake.mjs look 10    preview art/dist/look.png of all directions, draft quality, no atlas
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const tool = join(root, 'dist', 'bake')
const raw = join(root, 'dist', 'raw')
const draft = join(root, 'dist', 'draft')
const workers = Number(process.env.WORKERS ?? 3)
const words = process.argv.slice(2)
const looking = words[0] === 'look'
const frames = looking && process.env.FRAMES ? process.env.FRAMES.split(',') : []
if (looking) words.shift()

mkdirSync(raw, { recursive: true })
mkdirSync(draft, { recursive: true })
execFileSync('blood', ['build', 'art.bake.main', '--opt', '3', '-o', tool], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] })

const table = execFileSync(tool, { encoding: 'utf8' })
const models = table.trim().split('\n').map((line) => {
  const parts = line.split(' ')
  return { number: Number(parts[0]), directions: Number(parts.at(-3)) }
})
const wanted = (number) => words.some((word) => {
  const [first, last = first] = word.split('-').map(Number)
  return word === 'all' || (number >= first && number <= last)
})
const folder = looking ? draft : raw
const output = (number, direction) => join(folder, `${number}-${direction}.raw`)
const jobs = models.flatMap(({ number, directions }) => Array.from({ length: directions }, (_, direction) => ({ number, direction })))
  .filter(({ number, direction }) => (words.length ? wanted(number) : !existsSync(output(number, direction))))

const started = Date.now()
const queue = [...jobs]
const work = async () => {
  while (queue.length) {
    const { number, direction } = queue.shift()
    await new Promise((resolve, reject) => {
      const child = spawn('nice', [tool, String(number), String(direction), output(number, direction), looking ? '2' : '3', ...frames], { stdio: 'inherit' })
      child.on('exit', (code) => (code ? reject(new Error(`figure ${number} direction ${direction} failed`)) : resolve()))
    })
  }
}
await Promise.all(Array.from({ length: workers }, work))
console.log(`${jobs.length} strips rendered in ${((Date.now() - started) / 1000).toFixed(1)} s`)

const pack = (words, input) => execFileSync('python3', [join(root, 'pack.py'), ...words], { input, stdio: ['pipe', 'inherit', 'inherit'] })
if (looking) pack(['sheet', join(root, 'dist', 'look.png'), process.env.SCALE ?? '1', ...jobs.map(({ number, direction }) => output(number, direction))])
else pack(['pack'], table)
