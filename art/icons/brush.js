// Painting tools shared by all icons. Every icon is drawn in a field of 128 x 128.
// Light always comes from the top left, also for parts that are turned.
const SIZE = 128
const SCALE = 4
// Free space around the painting for ink, rim and shadow, and room to paint over the edge.
const MARGIN = 7
const SPARE = 20
const INK = '#1b0f22'
const LIGHT = '#fff3cf'
const SHADE = '#2b0d3a'
const RIM = 'rgba(255, 240, 208, 0.78)'

let brush = null
let matrix = new DOMMatrix()
const ruler = document.createElementNS('http://www.w3.org/2000/svg', 'path')
const board = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
board.setAttribute('style', 'position:absolute;left:-999px')
board.append(ruler)
document.body.append(board)

const icons = {}
function icon(number, name, draw) {
    icons[number] = { name, draw }
}

// Colors
function channels(color) {
    return [1, 3, 5].map(start => parseInt(color.slice(start, start + 2), 16))
}
function mix(first, second, share) {
    const target = channels(second)
    const values = channels(first).map((value, index) => Math.round(value + (target[index] - value) * share))
    return '#' + values.map(value => value.toString(16).padStart(2, '0')).join('')
}
const lighter = (color, share = 0.4) => mix(color, LIGHT, share)
const darker = (color, share = 0.45) => mix(color, SHADE, share)

// Outlines as path data
const ellipse = (x, y, wide, high) => `M${x - wide} ${y}A${wide} ${high} 0 1 1 ${x + wide} ${y}A${wide} ${high} 0 1 1 ${x - wide} ${y}Z`
const circle = (x, y, radius) => ellipse(x, y, radius, radius)
const ring = (x, y, outer, inner) => circle(x, y, outer) + circle(x, y, inner)
const polygon = points => 'M' + points.map(point => point.join(' ')).join('L') + 'Z'
function rounded(x, y, wide, high, radius) {
    const right = x + wide
    const bottom = y + high
    return `M${x + radius} ${y}H${right - radius}Q${right} ${y} ${right} ${y + radius}V${bottom - radius}Q${right} ${bottom} ${right - radius} ${bottom}H${x + radius}Q${x} ${bottom} ${x} ${bottom - radius}V${y + radius}Q${x} ${y} ${x + radius} ${y}Z`
}
function star(x, y, outer, inner, count, turn = 0) {
    const points = []
    for (let index = 0; index < count * 2; index++) {
        const angle = (turn - 90 + index * 180 / count) * Math.PI / 180
        const radius = index % 2 ? inner : outer
        points.push([x + Math.cos(angle) * radius, y + Math.sin(angle) * radius])
    }
    return polygon(points)
}
// A round blob with a soft uneven edge.
function blob(x, y, radius, uneven, seed, count = 14) {
    const random = dice(seed)
    const points = []
    for (let index = 0; index < count; index++) {
        const angle = index / count * Math.PI * 2
        const reach = radius + (random() * 2 - 1) * uneven
        points.push([x + Math.cos(angle) * reach, y + Math.sin(angle) * reach])
    }
    const middle = (first, second) => [(first[0] + second[0]) / 2, (first[1] + second[1]) / 2]
    let data = 'M' + middle(points[count - 1], points[0]).join(' ')
    points.forEach((point, index) => { data += 'Q' + point.join(' ') + ' ' + middle(point, points[(index + 1) % count]).join(' ') })
    return data + 'Z'
}
function dice(seed) {
    let state = seed * 7919 + 17
    return () => (state = (state * 16807) % 2147483647) / 2147483647
}

// Placement
function place(x, y, angle, scale, draw, scaleY = scale) {
    const before = matrix
    matrix = matrix.translate(x, y).rotate(angle).scale(scale, scaleY)
    draw()
    matrix = before
}
// Draws something made for a field of 100 with its middle at x, y.
function centered(x, y, size, draw, angle = 0) {
    place(x, y, angle, size / 100, () => place(-50, -50, 0, 1, draw))
}
function globalPath(data) {
    const path = new Path2D()
    path.addPath(new Path2D(data), matrix)
    return path
}
function bounds(data) {
    ruler.setAttribute('d', data)
    const area = ruler.getBBox()
    const corners = [[area.x, area.y], [area.x + area.width, area.y], [area.x, area.y + area.height], [area.x + area.width, area.y + area.height]]
        .map(([x, y]) => matrix.transformPoint(new DOMPoint(x, y)))
    const across = corners.map(corner => corner.x)
    const down = corners.map(corner => corner.y)
    return { left: Math.min(...across), top: Math.min(...down), right: Math.max(...across), bottom: Math.max(...down) }
}
const factor = () => Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c))

function paint(data, color, options = {}) {
    const area = bounds(data)
    const wide = area.right - area.left
    const high = area.bottom - area.top
    const flow = brush.createLinearGradient(area.left + wide * 0.2, area.top, area.left + wide * 0.8, area.bottom)
    if (options.metal) {
        const stops = [[0, lighter(color, 0.55)], [0.22, color], [0.38, lighter(color, 0.8)], [0.5, color], [0.8, darker(color, 0.55)], [1, darker(color, 0.25)]]
        stops.forEach(([position, tone]) => flow.addColorStop(position, tone))
    } else {
        flow.addColorStop(0, lighter(color, 0.38))
        flow.addColorStop(0.4, color)
        flow.addColorStop(1, darker(color, options.depth ?? 0.42))
    }
    return flow
}

// A closed part: gradient, bright edge at the top left, dark edge at the bottom right, ink line.
function shape(data, color, options = {}) {
    const path = globalPath(data)
    const rule = options.rule ?? 'nonzero'
    const edge = options.edge ?? 5
    brush.fillStyle = paint(data, color, options)
    brush.fill(path, rule)
    brush.save()
    brush.clip(path, rule)
    brush.lineJoin = 'round'
    brush.lineWidth = edge * 1.7
    brush.filter = `blur(${edge * 0.9}px)`
    brush.translate(-edge * 0.55, -edge * 0.55)
    brush.strokeStyle = darker(color, 0.7)
    brush.globalAlpha = 0.75
    brush.stroke(path)
    brush.translate(edge * 1.15, edge * 1.15)
    brush.strokeStyle = lighter(color, 0.75)
    brush.globalAlpha = 0.95
    brush.filter = `blur(${edge * 0.35}px)`
    brush.lineWidth = edge * 1.25
    brush.stroke(path)
    brush.restore()
    if (options.line !== 0) {
        brush.strokeStyle = INK
        brush.lineWidth = options.line ?? 4
        brush.lineJoin = 'round'
        brush.stroke(path)
    }
}
// A tube: ink below, color above, light along the top left.
function tube(data, color, width, options = {}) {
    const path = globalPath(data)
    const wide = width * factor()
    brush.save()
    brush.lineCap = options.cap ?? 'round'
    brush.lineJoin = options.join ?? 'round'
    brush.strokeStyle = INK
    brush.lineWidth = wide + (options.line ?? 7)
    brush.stroke(path)
    brush.strokeStyle = darker(color, 0.4)
    brush.lineWidth = wide
    brush.stroke(path)
    brush.translate(-wide * 0.1, -wide * 0.1)
    brush.strokeStyle = color
    brush.lineWidth = wide * 0.72
    brush.stroke(path)
    brush.translate(-wide * 0.1, -wide * 0.1)
    brush.strokeStyle = lighter(color, 0.6)
    brush.lineWidth = wide * 0.26
    brush.stroke(path)
    brush.restore()
}
// Plain details without ink.
function spot(data, color, alpha = 1, rule = 'nonzero') {
    brush.save()
    brush.globalAlpha = alpha
    brush.fillStyle = color
    brush.fill(globalPath(data), rule)
    brush.restore()
}
function line(data, color, width, alpha = 1) {
    brush.save()
    brush.globalAlpha = alpha
    brush.strokeStyle = color
    brush.lineCap = 'round'
    brush.lineJoin = 'round'
    brush.lineWidth = width * factor()
    brush.stroke(globalPath(data))
    brush.restore()
}
// Paints only inside a shape that already stands.
function within(data, draw, rule = 'nonzero') {
    brush.save()
    brush.clip(globalPath(data), rule)
    draw()
    brush.restore()
}
function glow(x, y, radius, color, alpha = 0.8) {
    const middle = matrix.transformPoint(new DOMPoint(x, y))
    const reach = radius * factor()
    const flow = brush.createRadialGradient(middle.x, middle.y, 0, middle.x, middle.y, reach)
    flow.addColorStop(0, color)
    flow.addColorStop(1, color + '00')
    brush.save()
    brush.globalAlpha = alpha
    brush.fillStyle = flow
    brush.fillRect(middle.x - reach, middle.y - reach, reach * 2, reach * 2)
    brush.restore()
}
function gloss(data, alpha = 0.75) {
    brush.save()
    brush.filter = 'blur(2px)'
    spot(data, '#ffffff', alpha)
    brush.restore()
}

// Signs are lists of [path data, line width]. Without a width the path is filled.
function strokes(sign, color, moveX = 0, moveY = 0) {
    brush.save()
    brush.translate(moveX, moveY)
    brush.fillStyle = color
    brush.strokeStyle = color
    brush.lineCap = 'round'
    brush.lineJoin = 'round'
    for (const [data, width] of sign) {
        if (width) brush.lineWidth = width * factor()
        width ? brush.stroke(globalPath(data)) : brush.fill(globalPath(data), 'evenodd')
    }
    brush.restore()
}
// A sign pressed out of the material.
function emboss(sign, color, face = lighter(color, 0.45)) {
    strokes(sign, darker(color, 0.8), 3, 3.4)
    strokes(sign, darker(color, 0.6), 1.5, 1.7)
    strokes(sign, lighter(color, 0.95), -1.6, -1.8)
    strokes(sign, face)
}
// A sign cut into the material that shines from the inside.
function shining(sign, color) {
    strokes(sign, lighter('#6d6377', 0.5), 2.4, 2.6)
    strokes(sign, INK, -2, -2.2)
    brush.save()
    brush.shadowColor = color
    brush.shadowBlur = 34
    strokes(sign, color)
    strokes(sign, color)
    brush.restore()
    const inner = sign.map(([data, width]) => [data, width ? width * 0.42 : 0]).filter(([, width]) => width)
    strokes(inner, lighter(color, 0.85))
}

// Soft streaks of a dry brush over everything that is painted.
function streaks(seed) {
    const random = dice(seed + 3)
    brush.save()
    brush.globalCompositeOperation = 'source-atop'
    brush.lineCap = 'round'
    brush.filter = 'blur(4px)'
    for (let index = 0; index < 90; index++) {
        const spot_x = random() * SIZE
        const spot_y = random() * SIZE
        const length = 6 + random() * 16
        brush.globalAlpha = 0.03 + random() * 0.05
        brush.strokeStyle = random() > 0.5 ? '#fff6dd' : '#240a33'
        brush.lineWidth = 2 + random() * 4
        brush.beginPath()
        brush.moveTo(spot_x, spot_y)
        brush.quadraticCurveTo(spot_x + length * 0.5, spot_y - length * 0.2, spot_x + length, spot_y - length * 0.75)
        brush.stroke()
    }
    brush.restore()
}

function canvas(size) {
    const sheet = document.createElement('canvas')
    sheet.width = sheet.height = size
    return sheet
}
function widened(source, radius, color) {
    const sheet = canvas(source.width)
    const pen = sheet.getContext('2d')
    for (let index = 0; index < 48; index++) {
        const angle = index / 48 * Math.PI * 2
        pen.drawImage(source, Math.cos(angle) * radius * SCALE, Math.sin(angle) * radius * SCALE)
    }
    pen.globalCompositeOperation = 'source-in'
    pen.fillStyle = color
    pen.fillRect(0, 0, sheet.width, sheet.height)
    return sheet
}
// Finds the painted area and moves it into the middle, as large as the margin allows.
function fitted(source) {
    const pixels = source.getContext('2d').getImageData(0, 0, source.width, source.height).data
    let [left, top, right, bottom] = [source.width, source.height, 0, 0]
    for (let index = 3; index < pixels.length; index += 4) {
        if (pixels[index] < 90) continue
        const spot_x = (index >> 2) % source.width
        const spot_y = (index >> 2) / source.width | 0
        left = Math.min(left, spot_x)
        right = Math.max(right, spot_x)
        top = Math.min(top, spot_y)
        bottom = Math.max(bottom, spot_y)
    }
    const room = (SIZE - 2 * MARGIN) * SCALE
    const zoom = Math.min(1.15, room / (right - left), room / (bottom - top))
    const sheet = canvas(SIZE * SCALE)
    const pen = sheet.getContext('2d')
    pen.imageSmoothingQuality = 'high'
    pen.translate(sheet.width / 2, sheet.height / 2)
    pen.scale(zoom, zoom)
    pen.drawImage(source, -(left + right) / 2, -(top + bottom) / 2)
    return sheet
}
// The finished picture: shadow, light rim, ink outline, painting.
function render(number) {
    const field = canvas((SIZE + 2 * SPARE) * SCALE)
    brush = field.getContext('2d')
    brush.scale(SCALE, SCALE)
    brush.translate(SPARE, SPARE)
    matrix = new DOMMatrix()
    icons[number].draw()
    streaks(number)
    const painting = fitted(field)
    const large = canvas(SIZE * SCALE)
    const pen = large.getContext('2d')
    const rim = widened(painting, 5.4, '#fff0d0')
    pen.save()
    pen.shadowColor = 'rgba(12, 4, 20, 0.75)'
    pen.shadowBlur = 3.5 * SCALE
    pen.shadowOffsetY = 2.5 * SCALE
    pen.drawImage(rim, 0, 0)
    pen.globalCompositeOperation = 'destination-out'
    pen.shadowColor = 'transparent'
    pen.drawImage(rim, 0, 0)
    pen.restore()
    pen.drawImage(widened(painting, 5.4, RIM), 0, 0)
    pen.drawImage(widened(painting, 3.4, INK), 0, 0)
    pen.drawImage(painting, 0, 0)
    let picture = large
    for (const size of [SIZE * 2, SIZE]) {
        const smaller = canvas(size)
        const small = smaller.getContext('2d')
        small.imageSmoothingQuality = 'high'
        small.drawImage(picture, 0, 0, size, size)
        picture = smaller
    }
    return picture.toDataURL('image/png')
}
