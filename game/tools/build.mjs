// Baut dist/index.html: eine einzige Datei mit Wasm und Host, startet per Doppelklick.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')

mkdirSync(join(root, 'dist'), { recursive: true })
const wasmPath = join(root, 'dist', 'game.wasm')
execFileSync('blood', ['build', 'game.wasm', '--target', 'wasm32-unknown-unknown', '--emit', 'cdylib', '--opt', process.env.OPT ?? '3', '-o', wasmPath], { cwd: root, stdio: 'inherit' })

const wasm = readFileSync(wasmPath)
const inline = (source) => source.replace(/^import .*\n/gm, '').replace(/^export /gm, '')
const script = [
  inline(read('web/bridge.js')),
  inline(read('web/host.js')),
  `const wasmText = '${wasm.toString('base64')}'`,
  'start(Uint8Array.from(atob(wasmText), (char) => char.charCodeAt(0)))',
].join('\n')

// Ersetzung als Funktion, damit `$` im Code nicht als Muster gelesen wird.
const page = read('web/index.html').replace('<!-- SCRIPT -->', () => `<script type="module">\n${script}\n</script>`)
writeFileSync(join(root, 'dist', 'index.html'), page)
console.log(`dist/index.html ${(page.length / 1024).toFixed(0)} KB, Wasm ${(wasm.length / 1024).toFixed(0)} KB`)
