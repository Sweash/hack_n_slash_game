// Values 0 to 16.
const RED = '#e23a3a'
const ORANGE = '#f5822a'
const GREEN = '#4fb053'
const BLUE = '#3f8fe0'
const CYAN = '#4fd0e8'
const VIOLET = '#9656e0'
const GOLD = '#f2b632'
const PINK = '#ee5a9c'
const STEEL = '#aab4c8'
const IRON = '#5f6478'
const PAPER = '#f4e4bd'
const WOOD = '#a8642f'
const LEATHER = '#8a4d2c'
const CLOTH = '#4a4470'
const BRASS = '#d99a2b'
const BONE = '#f0e2c4'

function flame(x, y, size, outer = RED, middle = ORANGE, inner = '#ffe37a') {
    centered(x, y, size, () => {
        shape(FLAME, outer, { edge: 4, depth: 0.2 })
        place(50, 60, 0, 0.74, () => place(-50, -56, 0, 1, () => spot(FLAME, middle)))
        spot(EMBER, inner)
    })
}
function heart(x, y, size, color) {
    centered(x, y, size, () => {
        shape(HEART, color, { edge: 7 })
        gloss(ellipse(27, 26, 11, 7), 0.85)
    })
}
function coin(x, y, size, color = GOLD, high = 1) {
    place(x, y, 0, size / 100, () => {
        shape(circle(0, 0, 50), color, { edge: 6 })
        spot(ring(0, 0, 40, 35), darker(color, 0.5), 0.8, 'evenodd')
        place(-50, -50, 0, 1, () => emboss([[PARAGRAPH[0][0], 9], [PARAGRAPH[1][0], 9]], color, '#fff0a8'))
    }, size / 100 * high)
}
// A blade that points up, grip at the bottom, about 100 high.
function dagger(blade = STEEL, guard = GOLD, grip = '#7a2d2d') {
    shape('M0 -58L13 -40L11 18L-11 18L-13 -40Z', blade, { edge: 3 })
    spot('M0 -55L0 18L11 18L13 -40Z', darker(blade, 0.55), 0.55)
    tube('M0 26L0 42', grip, 10)
    shape(rounded(-23, 14, 46, 12, 6), guard, { edge: 3 })
    shape(circle(0, 50, 8), guard, { edge: 3 })
}
function sparkle(x, y, size, color = '#fff7d8') {
    shape(star(x, y, size, size * 0.3, 4), color, { edge: 1, line: 3 })
}
function sheet(x, y, wide, high, color = PAPER) {
    const right = x + wide
    const bottom = y + high
    shape(`M${x} ${y}L${right - 16} ${y}L${right} ${y + 16}L${right} ${bottom}L${x} ${bottom}Z`, color, { edge: 3, depth: 0.22 })
    shape(`M${right - 16} ${y}L${right - 16} ${y + 16}L${right} ${y + 16}Z`, darker(color, 0.2), { edge: 1, line: 3 })
}

icon(0, 'damage', () => {
    place(62, 66, 45, 1.12, () => {
        shape('M0 -62L15 -44L12 18L-12 18L-15 -44Z', '#f0563a', { edge: 4 })
        spot('M0 -58L0 18L10 18L13 -43Z', '#7a1030', 0.6)
        line('M-7 -40L-6 10', '#ffd9a8', 3)
        tube('M0 28L0 44', '#5b2f55', 11)
        shape(rounded(-27, 14, 54, 13, 6), GOLD, { edge: 4 })
        shape(circle(0, 50, 9), GOLD, { edge: 3 })
    })
})
icon(1, 'attack-speed', () => {
    tube('M10 44L34 44M6 66L30 66M14 88L36 88', '#ffc04a', 8)
    shape(rounded(64, 8, 20, 18, 4), ORANGE, { edge: 3 })
    tube('M106 30L112 24', ORANGE, 9)
    shape(circle(74, 68, 45), ORANGE)
    shape(circle(74, 68, 32), '#fff1cf', { edge: 3, depth: 0.12 })
    spot('M74 68L74 36A32 32 0 0 1 103 81Z', '#f0563a', 0.85)
    line('M74 68L74 45M74 68L89 75', INK, 7)
    spot(circle(74, 68, 6), INK)
})
icon(2, 'area', () => {
    const arrow = () => shape('M0 -56L21 -34L9 -34L9 -20L-9 -20L-9 -34L-21 -34Z', BLUE, { edge: 4 })
    for (let turn = 0; turn < 360; turn += 90) place(64, 64, turn, 1, arrow)
    shape(circle(64, 64, 23), CYAN)
    spot(circle(64, 64, 10), '#e9fbff')
})
icon(3, 'crit-chance', () => {
    shape(circle(58, 70, 47), RED)
    spot(ring(58, 70, 36, 25), '#fff0d6', 1, 'evenodd')
    spot(circle(58, 70, 13), '#fff0d6')
    tube('M60 68L98 30', '#ffcf5a', 8)
    shape('M92 36L92 18L108 4L110 18L124 20L110 36Z', ORANGE, { edge: 3 })
})
icon(4, 'crit-damage', () => {
    shape(star(64, 64, 60, 32, 11, 6), RED, { edge: 6 })
    shape(star(64, 64, 42, 22, 9, 14), ORANGE, { edge: 4, line: 0 })
    spot(star(64, 64, 28, 15, 9, 0), '#ffe88a')
    shape('M56 28L74 28L70 70L60 70Z', '#fffbe6', { edge: 1, depth: 0.1, line: 5 })
    shape(circle(65, 85, 9), '#fffbe6', { edge: 1, depth: 0.1, line: 5 })
})
icon(5, 'repeat', () => {
    const half = () => {
        tube('M-41 4C-41 -26 -14 -44 14 -36', ORANGE, 15)
        shape('M8 -58L46 -30L4 -12Z', ORANGE, { edge: 5 })
    }
    place(64, 64, 0, 1, half)
    place(64, 64, 180, 1, half)
})
icon(6, 'base-damage', () => {
    tube('M22 108L66 62', WOOD, 13)
    tube('M18 112L30 100', GOLD, 15)
    place(78, 48, 20, 1, () => {
        for (let turn = 0; turn < 360; turn += 45) place(0, 0, turn, 1, () => shape('M-10 -26L0 -46L10 -26Z', '#ffd9a0', { edge: 2 }))
        shape(circle(0, 0, 30), '#d8472f', { edge: 7 })
        shape(circle(0, 0, 8), '#ffd9a0', { edge: 2, line: 3 })
    })
    gloss(ellipse(66, 34, 8, 5))
})
icon(7, 'amount', () => {
    place(64, 84, -38, 0.95, () => place(0, -28, 0, 1, () => dagger('#f08a3c')))
    place(64, 84, 38, 0.95, () => place(0, -28, 0, 1, () => dagger('#f08a3c')))
    place(64, 78, 0, 1.12, () => place(0, -10, 0, 1, () => dagger('#ffc06a')))
})
icon(8, 'burn', () => flame(64, 64, 112))
icon(9, 'health', () => heart(64, 66, 112, RED))
icon(10, 'armor', () => {
    centered(64, 64, 114, () => {
        shape(SHIELD, '#d8c27a', { edge: 5 })
        place(50, 50, 0, 0.76, () => place(-50, -50, 0, 1, () => {
            shape(SHIELD, GREEN, { edge: 6 })
            spot('M50 3C62 12 77 16 92 16C93 54 81 83 50 98Z', '#123c3c', 0.35)
        }))
        emboss([['M50 28L50 72M30 46L70 46', 9]], GREEN, '#d8f5a8')
    })
})
icon(11, 'regeneration', () => {
    heart(56, 60, 96, GREEN)
    place(90, 88, 0, 1, () => shape('M-10 -28L10 -28L10 -10L28 -10L28 10L10 10L10 28L-10 28L-10 10L-28 10L-28 -10L-10 -10Z', '#c9f58a', { edge: 4 }))
})
function boot(color, sole = '#5a3422') {
    shape('M44 14L82 14L82 62C98 68 116 74 116 94L116 104L44 104Z', color, { edge: 6 })
    shape(rounded(40, 98, 80, 14, 5), sole, { edge: 3 })
    shape(rounded(40, 10, 46, 16, 6), lighter(color, 0.35), { edge: 4 })
    line('M66 46L82 46M66 60L82 60', lighter(color, 0.7), 5)
}
icon(12, 'movement', () => {
    place(6, 4, 0, 0.94, () => boot(BLUE))
    shape('M60 56C40 58 14 50 4 28C22 34 34 32 44 34C30 30 20 22 16 10C38 22 58 26 66 44Z', '#eaf6ff', { edge: 4 })
    line('M22 38C34 42 44 42 54 46', '#7fa8d8', 3.5)
})
function magnet(color) {
    shape('M-48 20L-48 -8C-48 -38 -28 -54 0 -54C28 -54 48 -38 48 -8L48 20L20 20L20 -8C20 -20 12 -26 0 -26C-12 -26 -20 -20 -20 -8L-20 20Z', color, { edge: 7 })
    shape('M-48 20L-20 20L-20 44L-48 44Z', '#e8eef8', { edge: 4 })
    shape('M48 20L20 20L20 44L48 44Z', '#e8eef8', { edge: 4 })
}
icon(13, 'pickup', () => {
    place(58, 60, -35, 0.98, () => magnet(BLUE))
    place(104, 104, 0, 1, () => shape('M0 -17L15 0L0 17L-15 0Z', '#7ff0ff', { edge: 3 }))
})
function gem(color, side) {
    shape('M0 -56L40 -26L40 24L0 56L-40 24L-40 -26Z', color, { edge: 5 })
    spot('M-40 -26L0 -56L40 -26L18 -16L-18 -16Z', lighter(color, 0.75), 0.9)
    spot('M-40 -26L-18 -16L-18 18L-40 24Z', side, 0.75)
    spot('M18 -16L40 -26L40 24L18 18Z', darker(color, 0.45), 0.8)
    spot('M-18 18L18 18L40 24L0 56L-40 24Z', darker(color, 0.65), 0.75)
    line('M-40 -26L-18 -16L18 -16L40 -26M-18 -16L-18 18L18 18L18 -16M-18 18L-40 24M18 18L40 24M-18 18L0 56L18 18', '#f4eaff', 2, 0.55)
    gloss('M-14 -12L2 -12L-10 10L-14 10Z', 0.8)
}
icon(14, 'experience', () => place(64, 64, 0, 1.02, () => gem(VIOLET, CYAN)))
icon(15, 'empty', () => {
    for (let turn = 0; turn < 360; turn += 45) place(64, 64, turn, 1, () => tube('M-11 -42.5C-4 -45 4 -45 11 -42.5', '#8d829c', 7, { line: 5 }))
})
icon(16, 'slow', () => {
    shape('M8 106C6 92 18 88 34 88L84 86C86 70 86 56 96 48C108 42 122 52 118 66C114 78 114 92 104 102C96 110 84 110 70 110L16 112C10 112 8 110 8 106Z', '#a8dcec', { edge: 5 })
    tube('M98 50L90 28M110 50L116 28', '#a8dcec', 5)
    shape(circle(89, 25, 6), CYAN, { edge: 2 })
    shape(circle(117, 25, 6), CYAN, { edge: 2 })
    spot(circle(106, 62, 5), INK)
    shape(circle(52, 60, 41), BLUE, { edge: 7 })
    line('M52 62C52 54 64 54 64 64C64 78 42 80 38 64C34 44 58 34 72 46C82 56 82 72 72 84', '#0f2c66', 6)
    line('M50 60C50 52 62 52 62 62C62 76 40 78 36 62C32 42 56 32 70 44', '#bfe6ff', 3)
})
