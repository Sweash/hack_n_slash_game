// Verbindung zum WebAssembly Modul, ohne DOM. Läuft im Browser und in Node (tools/smoke.mjs).

export const STRIDE = 8
// Bits wie KEY_* in game/world.blood
export const KEYS = { left: 1, right: 2, up: 4, down: 8, confirm: 16, pause: 32, pointer: 64, action: 128, choice1: 256, choice2: 512, choice3: 1024 }

const decoder = new TextDecoder()

function describeTrap(exports, error) {
  const address = exports.__blood_last_trap_ptr ? exports.__blood_last_trap_ptr() >>> 0 : 0
  if (!address) return error
  const view = new DataView(exports.memory.buffer, address, 16)
  const nameStart = view.getUint32(8, true)
  const nameLength = view.getUint32(12, true)
  if (!view.getUint32(0, true)) return error
  const place = nameLength ? decoder.decode(new Uint8Array(exports.memory.buffer, nameStart, nameLength)) : `Funktion ${nameStart}`
  return new Error(`Blood Trap ${view.getUint32(0, true)} in ${place}`)
}

export async function loadGame(wasmBytes, seed) {
  const { instance } = await WebAssembly.instantiate(wasmBytes, {})
  const exports = instance.exports
  if (exports.__wasm_call_ctors) exports.__wasm_call_ctors()

  // Nach einem Trap ist die Instanz verbraucht, deshalb wird der Fehler nur beschrieben, nicht abgefangen.
  const call = (name, ...values) => {
    try {
      return exports[name](...values)
    } catch (error) {
      throw describeTrap(exports, error)
    }
  }

  // Ein Puffer im Wasm Speicher, der bei Bedarf wächst. Die Ansicht entsteht jedes Mal neu,
  // weil ein Wachsen des Speichers alte Ansichten ungültig macht.
  const reader = (name, ArrayType, startLength) => {
    const width = ArrayType.BYTES_PER_ELEMENT
    let capacity = startLength
    let address = call('blood_alloc', capacity * width, 16) >>> 0
    return () => {
      let count = call(name, handle, address, capacity) >>> 0
      if (count > capacity) {
        call('blood_free', address, capacity * width)
        capacity = count * 2
        address = call('blood_alloc', capacity * width, 16) >>> 0
        count = call(name, handle, address, capacity) >>> 0
      }
      return new ArrayType(exports.memory.buffer, address, count)
    }
  }

  const handle = call('game_new', BigInt(seed))
  const readShapes = reader('game_draw', Float32Array, 4096)
  const readTexts = reader('game_texts', Uint8Array, 4096)
  const readSounds = reader('game_sounds', Uint32Array, 64)
  const readProgress = reader('game_progress', Uint8Array, 1024)

  return {
    step: (held, pointerX = 0, pointerY = 0) => call('game_step', handle, held, pointerX, pointerY),
    // Erst zeichnen, dann Texte lesen: Die Texte gehören zur letzten Zeichenliste.
    frame: () => {
      const shapes = readShapes().slice()
      const texts = decoder.decode(readTexts()).split('\n')
      return { shapes, texts }
    },
    sounds: () => Array.from(readSounds()),
    // Neuer Spielstand als JSON oder '', wenn es nichts zu speichern gibt.
    progress: () => decoder.decode(readProgress()),
    restore: (saved) => {
      const bytes = new TextEncoder().encode(saved)
      if (!bytes.length) return
      const address = call('blood_alloc', bytes.length, 16) >>> 0
      new Uint8Array(exports.memory.buffer, address, bytes.length).set(bytes)
      call('game_restore', handle, address, bytes.length)
      call('blood_free', address, bytes.length)
    },
  }
}
