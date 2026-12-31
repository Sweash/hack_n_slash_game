// Builds dist/index.html: one file with Wasm, host, pictures and fonts, starts with a double click.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')
// Order matters: a module comes after the ones it imports.
const MODULES = ['bridge', 'sprites', 'atlas', 'text', 'shaders', 'ground', 'batch', 'gl', 'gamepad', 'audio', 'host']

function encodeFolder(folder, extension) {
  const path = resolve(root, folder)
  if (!existsSync(path)) return {}
  const files = readdirSync(path).filter((file) => extname(file) === extension)
  return Object.fromEntries(files.map((file) => [basename(file, extension), readFileSync(join(path, file)).toString('base64')]))
}

// Script with all modules in one scope and the assets, without a start.
export function bundle(assetFolder = 'web/assets') {
  const atlasPath = join(resolve(root, assetFolder), 'atlas.json')
  const atlas = existsSync(atlasPath) ? JSON.stringify(JSON.parse(readFileSync(atlasPath, 'utf8'))) : 'null'
  const inline = (source) => source.replace(/^import .*\n/gm, '').replace(/^export /gm, '')
  const pages = atlas === 'null' ? {} : encodeFolder(assetFolder, '.webp')
  return [...MODULES.map((name) => inline(read(`web/${name}.js`))), `const ASSETS = { atlas: ${atlas}, pages: ${JSON.stringify(pages)}, fonts: ${JSON.stringify(encodeFolder('web/fonts', '.woff2'))} }`].join('\n')
}

// Replacement as a function so that `$` in the code is not read as a pattern.
export const wrapPage = (script) => read('web/index.html').replace('<!-- SCRIPT -->', () => `<script type="module">\n${script}\n</script>`)

function build() {
  mkdirSync(join(root, 'dist'), { recursive: true })
  const wasmPath = join(root, 'dist', 'game.wasm')
  execFileSync('blood', ['build', 'game.wasm', '--target', 'wasm32-unknown-unknown', '--emit', 'cdylib', '--opt', process.env.OPT ?? '3', '-o', wasmPath], { cwd: root, stdio: 'inherit' })
  const wasm = readFileSync(wasmPath)
  const page = wrapPage(`${bundle()}\nconst wasmText = '${wasm.toString('base64')}'\nstart(Uint8Array.from(atob(wasmText), (char) => char.charCodeAt(0)), ASSETS).catch(showError)`)
  writeFileSync(join(root, 'dist', 'index.html'), page)
  console.log(`dist/index.html ${(page.length / 1024).toFixed(0)} KB, Wasm ${(wasm.length / 1024).toFixed(0)} KB`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) build()
