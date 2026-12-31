// Letters. Each glyph is drawn once per size in device pixels and then copied from a texture.
// Channels: red is the letter, green the outline, blue a soft shadow.

const GLYPH_PAGE = 2048
const FONT_FACES = [
  { name: 'OverdueBody', file: 'body', fallback: '"Trebuchet MS", sans-serif', grow: 1.1 },
  { name: 'OverdueHeading', file: 'heading', fallback: 'Georgia, serif', grow: 1.16 },
]

export async function loadFonts(files) {
  await Promise.all(FONT_FACES.map(async (face) => {
    if (!files[face.file]) return
    try {
      const font = new FontFace(face.name, `url(data:font/woff2;base64,${files[face.file]})`)
      document.fonts.add(await font.load())
    } catch {
      // the fallback font is good enough to play
    }
  }))
}

export function createText(gl) {
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, GLYPH_PAGE, GLYPH_PAGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)

  const board = document.createElement('canvas')
  const brush = board.getContext('2d', { willReadFrequently: true })
  const fontText = (face, size) => `${size}px ${FONT_FACES[face].name}, ${FONT_FACES[face].fallback}`

  // Widths at 100 pixels, with the kerning of pairs
  const measures = FONT_FACES.map((face, index) => {
    brush.font = fontText(index, 100)
    return { widths: new Map(), pairs: new Map(), capital: brush.measureText('H').actualBoundingBoxAscent / 100 }
  })
  function advance(face, code, next) {
    const measure = measures[face]
    let width = measure.widths.get(code)
    if (width === undefined) {
      brush.font = fontText(face, 100)
      width = brush.measureText(String.fromCharCode(code)).width / 100
      measure.widths.set(code, width)
    }
    if (!next) return width
    const pair = code * 65536 + next
    let kerning = measure.pairs.get(pair)
    if (kerning === undefined) {
      brush.font = fontText(face, 100)
      kerning = brush.measureText(String.fromCharCode(code, next)).width / 100 - width - advance(face, next, 0)
      measure.pairs.set(pair, kerning)
    }
    return width + kerning
  }
  function lineWidth(face, label) {
    let width = 0
    for (let index = 0; index < label.length; index += 1) width += advance(face, label.charCodeAt(index), label.charCodeAt(index + 1) || 0)
    return width
  }

  let faces = new Map()
  let shelfX = 0
  let shelfY = 0
  let shelfHeight = 0
  let full = false

  function drawGlyph(face, size, code, half) {
    const letter = String.fromCharCode(code)
    brush.font = fontText(face, size)
    const box = brush.measureText(letter)
    const border = Math.ceil(size * 0.14) + 3
    const left = Math.ceil(box.actualBoundingBoxLeft) + border
    const ascent = Math.ceil(box.actualBoundingBoxAscent) + border
    const width = left + Math.ceil(box.actualBoundingBoxRight) + border + 1
    const height = ascent + Math.ceil(box.actualBoundingBoxDescent) + border
    if (shelfX + width > GLYPH_PAGE) {
      shelfX = 0
      shelfY += shelfHeight + 1
      shelfHeight = 0
    }
    if (width > GLYPH_PAGE || shelfY + height > GLYPH_PAGE) {
      full = true
      return null
    }
    board.width = Math.max(board.width, width * 3)
    board.height = Math.max(board.height, height)
    brush.clearRect(0, 0, board.width, board.height)
    brush.font = fontText(face, size)
    brush.fillStyle = '#fff'
    brush.strokeStyle = '#fff'
    brush.lineJoin = 'round'
    brush.fillText(letter, left + half, ascent)
    brush.lineWidth = Math.max(size * 0.17, 2)
    brush.strokeText(letter, width + left + half, ascent)
    brush.save()
    brush.beginPath()
    brush.rect(width * 2, 0, width, height)
    brush.clip()
    // Only the shadow of a letter outside of the board is visible.
    brush.shadowColor = '#000'
    brush.shadowBlur = Math.max(size * 0.12, 2)
    brush.shadowOffsetX = 5000
    brush.shadowOffsetY = size * 0.055
    brush.lineWidth = Math.max(size * 0.06, 1)
    brush.fillText(letter, width * 2 + left + half - 5000, ascent)
    brush.strokeText(letter, width * 2 + left + half - 5000, ascent)
    brush.restore()
    const pixels = brush.getImageData(0, 0, width * 3, height).data
    const packed = new Uint8Array(width * height * 4)
    for (let row = 0; row < height; row += 1) {
      for (let column = 0; column < width; column += 1) {
        const target = (row * width + column) * 4
        for (let channel = 0; channel < 3; channel += 1) packed[target + channel] = pixels[(row * width * 3 + channel * width + column) * 4 + 3]
      }
    }
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, shelfX, shelfY, width, height, gl.RGBA, gl.UNSIGNED_BYTE, packed)
    const glyph = { left, ascent, width, height, u0: shelfX / GLYPH_PAGE, v0: shelfY / GLYPH_PAGE, u1: (shelfX + width) / GLYPH_PAGE, v1: (shelfY + height) / GLYPH_PAGE }
    shelfX += width + 1
    shelfHeight = Math.max(shelfHeight, height)
    return glyph
  }

  // Calls `emit(centerX, centerY, halfWidth, halfHeight, glyph)` in logical coordinates per letter.
  function line(label, posX, posY, wantedSize, align, room, scale, snapped, emit) {
    const face = align >= 10 ? 1 : 0
    const side = align % 10
    let size = wantedSize * FONT_FACES[face].grow
    const share = lineWidth(face, label)
    if (room > 0 && share * size > room) size = room / share
    let pixels = size * scale
    // Few different sizes keep the texture small
    const drawn = Math.max(pixels < 40 ? Math.round(pixels * 2) / 2 : pixels < 90 ? Math.round(pixels) : Math.round(pixels / 6) * 6, 4)
    const stretch = pixels < 40 ? 1 : pixels / drawn
    if (stretch === 1) pixels = drawn
    const key = face * 100000 + drawn * 2
    let glyphs = faces.get(key)
    if (!glyphs) {
      glyphs = new Map()
      faces.set(key, glyphs)
    }
    let penX = posX * scale - share * pixels * side * 0.5
    let baseline = posY * scale + measures[face].capital * pixels * 0.5
    if (snapped) baseline = Math.round(baseline)
    for (let index = 0; index < label.length; index += 1) {
      const code = label.charCodeAt(index)
      if (code !== 32) {
        let left = penX
        let half = 0
        if (snapped && stretch === 1) {
          left = Math.round(penX * 2) / 2
          half = left - Math.floor(left) > 0.25 ? 1 : 0
          left = Math.floor(left)
        }
        const glyphKey = code * 2 + half
        let glyph = glyphs.get(glyphKey)
        if (!glyph && !full) {
          glyph = drawGlyph(face, drawn, code, half * 0.5)
          if (glyph) glyphs.set(glyphKey, glyph)
        }
        if (glyph) {
          const width = glyph.width * stretch
          const height = glyph.height * stretch
          emit((left - glyph.left * stretch + width * 0.5) / scale, (baseline - glyph.ascent * stretch + height * 0.5) / scale, width * 0.5 / scale, height * 0.5 / scale, glyph)
        }
      }
      penX += advance(face, code, label.charCodeAt(index + 1) || 0) * pixels
    }
  }

  const wrapped = new Map()
  function wrap(label, size, align, room) {
    const face = align >= 10 ? 1 : 0
    const key = `${face}|${size}|${room}|${label}`
    let lines = wrapped.get(key)
    if (lines) return lines
    lines = []
    let current = ''
    for (const word of label.split(' ')) {
      const longer = current ? `${current} ${word}` : word
      if (current && lineWidth(face, longer) * size * FONT_FACES[face].grow > room) {
        lines.push(current)
        current = word
      } else {
        current = longer
      }
    }
    lines.push(current)
    if (wrapped.size > 500) wrapped.clear()
    wrapped.set(key, lines)
    return lines
  }

  // A full texture is emptied between two frames.
  function begin() {
    if (!full && shelfY < GLYPH_PAGE - 160) return
    faces = new Map()
    shelfX = 0
    shelfY = 0
    shelfHeight = 0
    full = false
  }

  return { texture, line, wrap, begin }
}
