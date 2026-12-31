// Tools 20 to 29, writs 30 to 37, stamps 40 to 43.
function envelope(color, wax) {
    shape(rounded(-52, -36, 104, 72, 6), color, { edge: 5 })
    line('M-50 34L-12 -2M50 34L12 -2', darker(color, 0.55), 4)
    shape('M-50 -34L50 -34L6 10C2 14 -2 14 -6 10Z', lighter(color, 0.2), { edge: 5 })
    if (wax) shape(blob(0, 6, 17, 2.5, 5, 9), wax, { edge: 4 })
}
function gavel(wood = WOOD) {
    tube('M8 8L58 58', wood, 13)
    tube('M50 50L60 60', GOLD, 14)
    place(0, 0, -45, 1, () => {
        shape(rounded(-22, -46, 44, 92, 6), wood, { edge: 7 })
        shape(rounded(-27, -56, 54, 20, 7), lighter(wood, 0.12), { edge: 5 })
        shape(rounded(-27, 36, 54, 20, 7), lighter(wood, 0.12), { edge: 5 })
        shape(rounded(-24, -32, 48, 10, 3), GOLD, { edge: 3 })
        shape(rounded(-24, 22, 48, 10, 3), GOLD, { edge: 3 })
    })
}
icon(20, 'gavel', () => {
    place(56, 50, 0, 0.97, () => gavel())
    tube('M10 96L22 88M22 116L30 102M44 118L44 106', '#ffd75e', 6, { line: 6 })
})
icon(21, 'red-letter', () => {
    tube('M10 106L28 92M6 82L22 72M34 116L46 104', '#ffb48a', 6, { line: 6 })
    place(70, 56, -24, 0.98, () => envelope('#e0383f', '#ffd75e'))
})
icon(22, 'final-notice', () => {
    place(56, 66, -8, 1, () => {
        sheet(-40, -50, 78, 100)
        line('M-28 -34L8 -34M-28 -18L24 -18M-28 26L-6 26M-28 38L2 38', '#b08e74', 5)
    })
    centered(74, 66, 104, () => {
        shape(BOLT, '#58c4ff', { edge: 6, depth: 0.25 })
        spot('M62 10L30 50L48 50L62 10Z', '#effbff', 0.85)
    })
})
icon(23, 'small-change', () => {
    coin(82, 40, 60, '#e8a02a')
    coin(38, 54, 60, '#f0b030')
    coin(74, 86, 70, GOLD)
    sparkle(108, 14, 13)
})
icon(24, 'burning-files', () => {
    flame(62, 44, 86)
    flame(94, 58, 50)
    shape('M10 60L42 60L50 70L112 70L104 114L18 114Z', '#d9a04a', { edge: 5 })
    place(0, 0, 0, 1, () => shape('M6 78L122 78L112 118L16 118Z', '#f0c060', { edge: 5 }))
    shape(rounded(40, 88, 46, 18, 3), PAPER, { edge: 2, line: 3 })
    line('M48 97L76 97', '#a03a3a', 5)
})
icon(25, 'closing-bell', () => {
    tube('M8 60C6 76 10 92 18 102M120 60C122 76 118 92 110 102', '#c9a7ff', 7)
    tube('M64 12L64 28', WOOD, 17)
    shape(circle(64, 110, 11), '#8a5a1c', { edge: 3 })
    shape('M64 24C88 24 92 48 93 68C94 82 100 90 108 98L20 98C28 90 34 82 35 68C36 48 40 24 64 24Z', GOLD, { metal: false, edge: 8 })
    shape(rounded(16, 92, 96, 14, 7), BRASS, { edge: 4 })
    line('M38 76L90 76', darker(GOLD, 0.5), 5, 0.8)
    gloss('M48 38C44 48 43 58 43 68L52 68C52 56 53 46 57 36Z', 0.85)
})
icon(26, 'red-tape', () => {
    shape('M52 88L118 88L110 98L118 108L52 114Z', '#d42f44', { edge: 4 })
    shape(circle(52, 60, 48), '#ee3f55', { edge: 7 })
    line(circle(52, 60, 38), '#8a1230', 3, 0.8)
    line(circle(52, 60, 32), '#8a1230', 3, 0.8)
    shape(circle(52, 60, 25), '#e8c48a', { edge: 5 })
    shape(circle(52, 60, 15), '#3a1a30', { edge: 3 })
    line('M74 100L82 100M90 99L98 99', '#ffe3d0', 5)
})
icon(27, 'guard-dog', () => {
    shape('M28 38C12 30 4 44 8 66C12 80 24 78 30 66Z', '#6d3f22', { edge: 5 })
    shape('M100 38C116 30 124 44 120 66C116 80 104 78 98 66Z', '#6d3f22', { edge: 5 })
    shape('M64 22C90 22 104 38 102 62C102 74 108 80 106 92C102 108 84 112 64 112C44 112 26 108 22 92C20 80 26 74 26 62C24 38 38 22 64 22Z', '#c98a52', { edge: 7 })
    shape('M64 62C82 62 98 72 96 86C94 100 78 98 64 90C50 98 34 100 32 86C30 72 46 62 64 62Z', '#f3d9ae', { edge: 4, depth: 0.25 })
    spot('M38 54C46 46 54 50 56 58C48 64 40 62 38 54ZM90 54C82 46 74 50 72 58C80 64 88 62 90 54Z', '#fff6da')
    spot(circle(49, 56, 5) + circle(79, 56, 5), INK)
    line('M34 46L56 52M94 46L72 52', INK, 5)
    shape(ellipse(64, 69, 12, 9), '#3a2230', { edge: 3 })
    shape('M42 92L50 92L46 78ZM86 92L78 92L82 78Z', '#ffffff', { edge: 1, line: 3 })
    shape('M30 30C32 8 96 8 98 30L104 36L24 36Z', '#3b4a8c', { edge: 5 })
    shape(star(64, 22, 10, 4.5, 5), GOLD, { edge: 1, line: 3 })
})
icon(28, 'paper-clip', () => {
    place(64, 64, 38, 1, () => tube('M-10 -22L-10 30C-10 46 16 46 16 30L16 -32C16 -62 -30 -62 -30 -32L-30 32', '#9fb8dc', 11, { line: 8 }))
    sparkle(26, 24, 12)
    sparkle(106, 104, 10)
})
icon(29, 'counterclaim', () => {
    for (const [x, y, turn] of [[64, 16, 0], [112, 40, 62], [104, 82, 108], [24, 82, 252], [16, 40, 298]]) place(x, y, turn, 1, () => shape('M-13 16L0 -14L13 16Z', '#eef3e0', { edge: 3 }))
    centered(64, 66, 90, () => {
        shape(SHIELD, '#7ccf4c', { edge: 7 })
        line('M50 16L50 86M20 40L80 40', '#2c6a3a', 7)
    })
    shape(circle(64, 58, 15), '#ffd75e', { edge: 4 })
    shape(star(64, 58, 11, 5, 4), '#fff6d0', { edge: 1, line: 0 })
})

function scroll(color = PAPER) {
    shape('M26 22L102 22L102 106L26 106Z', color, { edge: 4, depth: 0.25 })
    shape(rounded(16, 10, 96, 20, 10), lighter(color, 0.1), { edge: 5 })
    shape(rounded(16, 98, 96, 20, 10), darker(color, 0.12), { edge: 5 })
}
icon(30, 'arson-clause', () => {
    scroll()
    line('M38 42L58 42M38 54L50 54', '#a8866a', 5)
    flame(72, 68, 86)
})
function link(x, y, turn, color = IRON) {
    place(x, y, turn, 1, () => tube('M-10 -9L10 -9C22 -9 22 9 10 9L-10 9C-22 9 -22 -9 -10 -9Z', color, 7, { line: 6 }))
}
icon(31, 'chain-letter', () => {
    place(64, 62, 0, 1.02, () => envelope('#f1dcae', null))
    for (const [x, y] of [[18, 34], [48, 53], [80, 73], [111, 92]]) link(x, y, 32, '#8f9ab4')
    shape(circle(64, 63, 0.1), IRON, { line: 0 })
    flame(104, 32, 46)
})
function pile(x, bottom, count, wide = 32, color = GOLD) {
    for (let index = 0; index < count; index++) {
        const y = bottom - index * 13
        shape(`M${x - wide / 2} ${y - 10}L${x + wide / 2} ${y - 10}L${x + wide / 2} ${y}C${x + wide / 2} ${y + 8} ${x - wide / 2} ${y + 8} ${x - wide / 2} ${y}Z`, color, { edge: 3 })
    }
    shape(ellipse(x, bottom - count * 13 + 3, wide / 2, 7), lighter(color, 0.45), { edge: 2 })
}
icon(32, 'compound-interest', () => {
    pile(28, 108, 2, 36)
    pile(64, 108, 4, 36)
    pile(100, 108, 6, 36)
    tube('M14 60L52 26', '#5cc46a', 10)
    shape('M36 14L68 10L64 42Z', '#5cc46a', { edge: 4 })
})
icon(33, 'iron-collar', () => {
    link(64, 112, 90, STEEL)
    for (const [x, y, turn] of [[14, 72, 252], [30, 90, 215], [98, 90, 145], [114, 72, 108]]) place(x, y, turn, 1, () => shape('M-10 10L0 -16L10 10Z', '#e4e9f4', { edge: 3 }))
    shape(ellipse(64, 50, 50, 38) + ellipse(64, 40, 37, 22), '#7b8298', { edge: 7, rule: 'evenodd' })
    spot('M29 47C36 24 92 24 99 47C94 26 78 18 64 18C50 18 34 26 29 47Z', '#2a2438', 0.8)
    shape(circle(64, 76, 13), GOLD, { edge: 4 })
    spot(circle(64, 73, 4.5) + 'M61 74L67 74L69 84L59 84Z', INK)
})
const CRESCENT = 'M72 6C38 4 12 30 12 64C12 98 40 122 74 118C86 116 96 111 104 102C70 108 46 88 46 60C46 36 62 18 86 10C82 8 78 6 72 6Z'
icon(34, 'night-shift', () => {
    shape(CRESCENT, '#ffdf7a', { edge: 7, depth: 0.3 })
    spot(circle(30, 58, 5) + circle(38, 84, 6) + circle(46, 32, 4), '#b8863a', 0.5)
    tube('M106 66C122 66 122 90 104 90', '#e5484d', 8)
    shape('M62 56L108 56L104 104C102 110 68 110 66 104Z', '#e5484d', { edge: 6 })
    shape(ellipse(85, 56, 23, 8), '#5a2c1c', { edge: 3 })
    tube('M78 40C72 32 84 28 78 18M94 40C88 32 100 28 94 18', '#fff4e0', 4, { line: 5 })
})
function clerk(suit, hat = '#3a3350') {
    shape('M-32 56C-34 26 -18 16 0 16C18 16 34 26 32 56Z', suit, { edge: 5 })
    shape('M-9 17L9 17L0 40Z', '#fff4dc', { edge: 1, line: 3 })
    spot('M-4 24L4 24L5 44L0 50L-5 44Z', '#d63a46')
    shape(circle(0, -4, 20), '#e98d74', { edge: 5 })
    shape('M-19 -12C-19 -44 19 -44 19 -12Z', hat, { edge: 4 })
    shape(rounded(-30, -16, 60, 10, 5), hat, { edge: 3 })
}
icon(35, 'extra-staff', () => {
    place(88, 58, 0, 0.86, () => clerk('#7a6fc0'))
    place(48, 64, 0, 1.02, () => clerk('#46568f'))
    place(100, 98, 0, 0.86, () => shape('M-9 -25L9 -25L9 -9L25 -9L25 9L9 9L9 25L-9 25L-9 9L-25 9L-25 -9L-9 -9Z', '#9be564', { edge: 4 }))
})
function book(x, bottom, wide, high, color, turn = 0) {
    place(x, bottom, turn, 1, () => {
        shape(rounded(0, -high, wide, high, 3), color, { edge: 4 })
        spot(rounded(2, -high + 8, wide - 4, 5, 0), '#ffe39a', 0.9)
        spot(rounded(2, -14, wide - 4, 4, 0), '#ffe39a', 0.9)
    })
}
function plank(x, y, wide) {
    shape(rounded(x, y, wide, 13, 4), WOOD, { edge: 4 })
}
icon(36, 'bigger-shelf', () => {
    book(20, 58, 17, 42, '#c23b46')
    book(38, 58, 15, 36, '#3f7fc8')
    book(54, 58, 18, 46, '#4c9a56')
    book(22, 108, 18, 38, '#8a56c8')
    book(41, 108, 16, 32, '#e08a2c')
    plank(8, 56, 112)
    plank(8, 105, 112)
    shape('M96 6L122 34L107 34L107 54L85 54L85 34L70 34Z', '#9be564', { edge: 5 })
    place(90, 104, -90, 1, () => {})
    book(64, 104, 16, 38, '#c23b46', 14)
})
icon(37, 'panic-clause', () => {
    heart(58, 70, 102, '#4a3350')
    centered(58, 70, 102, () => {
        within(HEART, () => within('M0 50L16 44L32 54L50 44L68 54L84 44L100 50L100 100L0 100Z', () => shape(HEART, RED, { edge: 7, line: 0 })))
        line('M4 50L16 44L32 54L50 44L68 54L84 44L96 50', '#ffb48a', 4)
    })
    shape('M90 4L118 8L108 62L92 60Z', '#ffd75e', { edge: 4 })
    shape(circle(98, 82, 12), '#ffd75e', { edge: 4 })
})

function stamp(color) {
    place(48, 46, -14, 0.96, () => {
        shape('M-12 -8C-6 -2 -10 10 -14 18L14 18C10 10 6 -2 12 -8Z', WOOD, { edge: 4 })
        shape(circle(0, -20, 20), WOOD, { edge: 7 })
        shape(rounded(-40, 14, 80, 20, 6), lighter(WOOD, 0.12), { edge: 5 })
        shape(rounded(-36, 32, 72, 11, 3), color, { edge: 3 })
    })
}
icon(40, 'shelve', () => {
    stamp(BLUE)
    book(70, 100, 14, 32, '#6ab8f4')
    book(85, 100, 16, 38, '#3f8fe0')
    book(102, 100, 13, 30, '#8fd6ff')
    shape(rounded(58, 98, 66, 14, 4), '#d8eeff', { edge: 3 })
})
icon(41, 'twice', () => {
    stamp(GOLD)
    place(74, 84, -6, 1, () => shape(rounded(-18, -20, 36, 44, 4), '#fff0b8', { edge: 3 }))
    place(98, 94, 6, 1, () => {
        shape(rounded(-20, -24, 40, 48, 4), GOLD, { edge: 4 })
        line('M-8 -8C-8 -18 9 -18 9 -8C9 0 -8 4 -9 14L10 14', '#5a2410', 7)
    })
})
icon(42, 'shred', () => {
    stamp(RED)
    shape('M68 62L116 62L116 88L68 88Z', PAPER, { edge: 3 })
    for (const [x, high] of [[68, 30], [81, 24], [94, 32], [107, 22]]) shape(`M${x} 88L${x + 9} 88L${x + 7} ${88 + high}L${x - 2} ${86 + high}Z`, PAPER, { edge: 2, line: 3 })
    shape(rounded(58, 78, 66, 14, 5), RED, { edge: 4 })
})
icon(43, 'redraw', () => {
    stamp(GREEN)
    const half = () => {
        tube('M-25 2C-25 -16 -8 -27 9 -22', '#6fd06a', 11)
        shape('M4 -40L32 -20L2 -5Z', '#6fd06a', { edge: 4 })
    }
    place(91, 86, 0, 0.98, half)
    place(91, 86, 180, 0.98, half)
})
