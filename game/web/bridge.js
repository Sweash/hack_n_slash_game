// Connection to the WebAssembly module, without DOM. Runs in the browser and in Node.

export const STRIDE = 8
// Bits like KEY_* in game/world.blood
export const KEYS = { left: 1, right: 2, up: 4, down: 8, confirm: 16, pause: 32, pointer: 64, action: 128, ...Object.fromEntries(Array.from({ length: 9 }, (unused, index) => [`choice${index + 1}`, 256 << index])), shelve: 131072, twice: 262144, shred: 524288, redraw: 1048576, autoSign: 2097152, autoWalk: 4194304, pawn: 8388608, focus: 16777216, wardrobe: 33554432, gamepad: 1073741824 }

const decoder = new TextDecoder()

function describeTrap(exports, error) {
  const address = exports.__blood_last_trap_ptr ? exports.__blood_last_trap_ptr() >>> 0 : 0
  if (!address) return error
  const view = new DataView(exports.memory.buffer, address, 16)
  const nameStart = view.getUint32(8, true)
  const nameLength = view.getUint32(12, true)
  if (!view.getUint32(0, true)) return error
  const place = nameLength ? decoder.decode(new Uint8Array(exports.memory.buffer, nameStart, nameLength)) : `function ${nameStart}`
  return new Error(`Blood Trap ${view.getUint32(0, true)} in ${place}`)
}

export async function loadGame(wasmBytes, seed) {
  const { instance } = await WebAssembly.instantiate(wasmBytes, {})
  const exports = instance.exports
  if (exports.__wasm_call_ctors) exports.__wasm_call_ctors()

  // A trap uses up the instance, so the error is described and not swallowed.
  const call = (name, ...values) => {
    try {
      return exports[name](...values)
    } catch (error) {
      throw describeTrap(exports, error)
    }
  }

  // A buffer in Wasm memory that grows when needed. The view is created each time,
  // because growing memory makes old views invalid.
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
    // Draw first, then read the texts: they belong to the last drawing list.
    frame: () => {
      const shapes = readShapes().slice()
      const texts = decoder.decode(readTexts()).split('\n')
      return { shapes, texts }
    },
    debug: (minutes, mode = 0, place = 0, boss = 0) => call('game_debug', handle, minutes, mode, place, boss),
    sounds: () => Array.from(readSounds()),
    // New progress as JSON, or '' when there is nothing to store.
    stat: (index) => call('game_stat', handle, index),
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
