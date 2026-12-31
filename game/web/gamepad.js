// Names of the buttons on the screen: `World.key_name` in game/view_parts.blood.
// Reads the first connected gamepad and returns the same bits as the keyboard.
import { KEYS } from './bridge.js'

const PAD_BUTTONS = [
  [0, KEYS.confirm], [1, KEYS.pause], [2, KEYS.shelve], [3, KEYS.redraw], [4, KEYS.autoSign], [5, KEYS.autoWalk],
  [6, KEYS.twice], [7, KEYS.shred], [8, KEYS.pawn], [9, KEYS.pause], [10, KEYS.wardrobe], [11, KEYS.focus], [12, KEYS.up], [13, KEYS.down], [14, KEYS.left], [15, KEYS.right],
]
const STICK_REST = 0.35

export function readGamepad() {
  if (!navigator.getGamepads) return 0
  let pads = []
  try {
    pads = navigator.getGamepads()
  } catch {
    // forbidden inside some embedded pages
    return 0
  }
  for (const pad of pads) {
    if (!pad || !pad.connected || pad.buttons.length < 10) continue
    let bits = 0
    for (const [button, bit] of PAD_BUTTONS) if (pad.buttons[button]?.pressed) bits |= bit
    if (pad.axes[0] < -STICK_REST) bits |= KEYS.left
    if (pad.axes[0] > STICK_REST) bits |= KEYS.right
    if (pad.axes[1] < -STICK_REST) bits |= KEYS.up
    if (pad.axes[1] > STICK_REST) bits |= KEYS.down
    return bits
  }
  return 0
}
