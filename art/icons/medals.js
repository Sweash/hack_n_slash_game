// Seals 50 to 57, clauses 58 to 65, pylons 90 to 94, runes 100 to 109.
function seal(color, seed, name, size = 58) {
    shape(blob(64, 64, 53, 5, seed, 13), color, { edge: 9 })
    brush.save()
    brush.filter = 'blur(1px)'
    line(circle(64, 64, 41), darker(color, 0.7), 5, 0.85)
    line(circle(65.6, 66, 41), lighter(color, 0.7), 2.4, 0.8)
    brush.restore()
    spot(circle(64, 64, 39), darker(color, 0.45), 0.5)
    signed(name, 64, 64, size, emboss, color, lighter(color, 0.62))
    gloss('M22 46C26 34 34 26 46 21C38 30 32 38 29 49Z', 0.75)
}
icon(50, 'seal-wax', () => seal('#d8343c', 21, 'drop', 60))
icon(51, 'seal-ink', () => seal('#3f6fd8', 34, 'nib', 60))
icon(52, 'seal-ash', () => seal('#ee7426', 12, 'flame', 58))
icon(53, 'seal-salt', () => seal('#7cc8dc', 43, 'crystal', 54))
icon(54, 'seal-ribbon', () => seal('#ea62bd', 55, 'bow', 62))
icon(55, 'seal-thorn', () => seal('#69b83c', 66, 'thorn', 60))
icon(56, 'seal-mirror', () => seal('#a594b8', 77, 'mirror', 58))
icon(57, 'seal-crown', () => seal('#e8b02c', 88, 'crown', 58))

const hexagon = radius => polygon([0, 60, 120, 180, 240, 300].map(angle => [Math.cos((angle - 90) * Math.PI / 180) * radius, Math.sin((angle - 90) * Math.PI / 180) * radius]))
function clause(color, name, size, face) {
    place(64, 64, 0, 1, () => {
        shape(hexagon(58), '#d9a236', { edge: 7 })
        for (let turn = 0; turn < 360; turn += 60) place(0, 0, turn, 1, () => shape(circle(0, -50, 4.5), '#fff0b0', { edge: 1, line: 2.5 }))
        shape(hexagon(43), color, { edge: 6 })
    })
    signed(name, 64, 64, size, emboss, color, face ?? '#ffefc0')
}
icon(58, 'scorched-earth', () => {
    clause('#b8301e', 'blast', 66, '#ffb03a')
})
icon(59, 'frozen-assets', () => clause('#2f7fc0', 'frozen', 60, '#e4faff'))
icon(60, 'fine-print', () => clause('#4b57b8', 'lens', 56, '#f3ecff'))
icon(61, 'blood-money', () => clause('#7c1734', 'blood', 58, '#ff6a6a'))
icon(62, 'foreclosure', () => clause('#5c4a78', 'locked', 56))
icon(63, 'compound-fee', () => clause('#2f8a52', 'growth', 54, '#ffe070'))
icon(64, 'open-house', () => clause('#c2488e', 'open', 56))
icon(65, 'rush-order', () => clause('#c76a18', 'rush', 58))

function obelisk(color) {
    shape('M22 104L106 104L116 120L12 120Z', '#6c6480', { edge: 4 })
    shape('M64 4L92 28L100 108L28 108L36 28Z', color, { edge: 6 })
    spot('M64 6L36 28L64 34Z', '#ffffff', 0.55)
    spot('M64 6L92 28L64 34Z', darker(color, 0.3), 0.6)
    spot('M92 28L100 108L84 108L80 31Z', darker(color, 0.6), 0.5)
}
function pylon(color, name, size) {
    obelisk(color)
    signed(name, 63, 72, size, sign => {
        strokes(sign.map(([data, width]) => [data, (width || 0) + 16]), INK)
        strokes(sign, '#fff8e4')
    })
}
icon(90, 'power', () => pylon('#f0506c', 'sword', 50))
icon(91, 'tempo', () => pylon('#f2bb34', 'clock', 50))
icon(92, 'reach', () => pylon('#46a8ea', 'expand', 48))
icon(93, 'shelter', () => pylon('#6dba48', 'shield', 50))
icon(94, 'study', () => pylon('#a272ea', 'book', 50))

function rune(seed, color, name, size = 66) {
    const stone = '#7b7288'
    const slab = blob(64, 64, 55, 5, seed, 9)
    shape(slab, stone, { edge: 9 })
    within(slab, () => {
        const random = dice(seed)
        for (let index = 0; index < 16; index++) spot(blob(random() * 128, random() * 128, 5, 2, index + seed, 7), random() > 0.5 ? '#3d3350' : '#b9b0c2', 0.28)
        line(`M${88 + random() * 10} 6L92 20L102 28M8 ${90 + random() * 10}L22 96L26 112`, '#2a2038', 3, 0.8)
    })
    spot(blob(64, 64, 43, 3, seed + 1, 9), '#2b2138', 0.82)
    glow(64, 64, 50, color, 0.5)
    signed(name, 64, 64, size, shining, color)
}
icon(100, 'ricochet', () => rune(3, '#ff9a3c', 'ricochet', 58))
icon(101, 'frost', () => rune(5, '#7fe4ff', 'snowflake', 66))
icon(102, 'vampire', () => rune(8, '#ff4a5e', 'fangs', 62))
icon(103, 'giant', () => rune(9, '#ffb84a', 'giant', 60))
icon(104, 'swarm', () => rune(14, '#b6f05a', 'swarm', 64))
icon(105, 'echo', () => rune(16, '#c99aff', 'echo', 60))
icon(106, 'midas', () => rune(18, '#ffd84a', 'coin', 60))
icon(107, 'magnet', () => rune(23, '#ff6a8a', 'magnet', 56))
icon(108, 'thunder', () => rune(27, '#6ac8ff', 'bolt', 64))
icon(109, 'glass', () => rune(31, '#a8f4e4', 'glass', 58))
