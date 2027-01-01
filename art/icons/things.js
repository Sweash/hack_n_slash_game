// Equipment 70 to 74, rituals 80 to 85, interface 120 to 155.
const hat = () => {
    shape('M34 84C30 40 40 20 64 20C88 20 98 40 94 84Z', CLOTH, { edge: 8 })
    shape('M33 66C50 74 78 74 95 66L95 86L33 86Z', '#d63a46', { edge: 4 })
    shape('M6 74C24 92 104 92 122 74C124 94 98 108 64 108C30 108 4 94 6 74Z', CLOTH, { edge: 6 })
    shape(rounded(54, 68, 20, 18, 3), GOLD, { edge: 3 })
}
icon(70, 'hat', hat)
const coat = () => {
    shape('M40 14L12 34L6 86L26 90L30 58L30 116L98 116L98 58L102 90L122 86L116 34L88 14Z', CLOTH, { edge: 7 })
    shape('M48 12L80 12L64 48Z', '#fff0d8', { edge: 2 })
    shape('M58 18L70 18L72 40L64 50L56 40Z', '#d63a46', { edge: 2, line: 3 })
    shape('M40 12L52 10L64 54L46 44Z', '#6d65a0', { edge: 3 })
    shape('M88 12L76 10L64 54L82 44Z', '#6d65a0', { edge: 3 })
    line('M64 56L64 114', INK, 4)
    for (const spot_y of [68, 86, 104]) shape(circle(53, spot_y, 5.5), GOLD, { edge: 1, line: 3 })
    line('M76 84L92 84', '#1f1836', 5)
}
icon(71, 'coat', coat)
icon(72, 'gloves', () => {
    const glove = () => {
        shape('M-26 20L-28 -18C-28 -28 -15 -28 -14 -18L-13 -36C-12 -46 0 -46 1 -36L2 -36C4 -46 15 -44 15 -34L16 -26C20 -34 29 -30 28 -20L26 16L38 2C46 -4 52 4 48 12L30 44L-20 44Z', '#b0703c', { edge: 6 })
        line('M-13 -16L-12 2M2 -20L2 0M16 -16L15 2', '#5a2c18', 4)
        shape(rounded(-26, 38, 58, 18, 5), GOLD, { edge: 4 })
    }
    place(84, 58, 14, 0.86, glove)
    place(44, 70, -10, -0.92, glove, 0.92)
})
icon(73, 'trousers', () => {
    shape('M28 14L100 14L114 114L76 116L64 56L52 116L14 114Z', CLOTH, { edge: 8 })
    line('M64 30L64 54M36 38C40 44 34 48 32 50M92 38C88 44 94 48 96 50', '#211a3c', 4)
    line('M34 60L28 108M94 60L100 108', '#8a82c0', 3)
    shape(rounded(25, 10, 78, 17, 4), LEATHER, { edge: 4 })
    shape(rounded(53, 8, 22, 21, 4), GOLD, { edge: 3 })
    spot(rounded(59, 14, 10, 9, 2), '#5a3018')
})
icon(74, 'shoes', () => {
    const shoe = () => {
        shape('M-46 -26L-14 -26C-8 -12 10 -6 32 0C46 4 50 12 50 22L-48 22Z', LEATHER, { edge: 7 })
        shape(rounded(-51, 16, 104, 12, 5), '#3a2230', { edge: 3 })
        shape(rounded(-51, 20, 28, 15, 3), '#3a2230', { edge: 3 })
        line('M-12 -14L-2 -20M0 -8L8 -15M12 -3L19 -10', '#ffe3a0', 5)
        shape(ellipse(-31, -26, 17, 6), '#3a1c20', { edge: 2 })
        gloss(ellipse(33, 8, 10, 4), 0.7)
    }
    place(74, 42, 0, 0.92, shoe)
    place(58, 84, 0, 1.02, shoe)
})

icon(80, 'pawned-uniform', () => {
    shape('M16 30L112 30L122 100L74 106L64 72L54 106L6 100Z', '#fdf0e6', { edge: 6, depth: 0.25 })
    for (const [x, y, size] of [[33, 58, 24], [95, 58, 24], [28, 86, 20], [100, 86, 20], [64, 54, 22]]) centered(x, y, size, () => spot(HEART, '#e8386a'))
    shape(rounded(14, 18, 100, 18, 5), PINK, { edge: 4 })
    line('M26 22L26 32M40 22L40 32M54 22L54 32M68 22L68 32M82 22L82 32M96 22L96 32', '#a02560', 3, 0.7)
})
function imp(color) {
    shape('M-26 -18L-34 -46L-8 -30ZM26 -18L34 -46L8 -30Z', '#ffe0a8', { edge: 3 })
    shape(circle(0, 0, 32), color, { edge: 6 })
    spot('M-20 -10L-4 -2C-6 8 -20 8 -20 -10ZM20 -10L4 -2C6 8 20 8 20 -10Z', '#fff3a0')
    spot('M-16 12L16 12C12 26 -12 26 -16 12Z', INK)
    spot('M-10 12L-4 12L-7 19ZM10 12L4 12L7 19Z', '#ffffff')
}
icon(81, 'rush-hour', () => {
    place(32, 52, 0, 0.78, () => imp('#c23b5c'))
    place(96, 52, 0, 0.78, () => imp('#c23b5c'))
    place(64, 80, 0, 1.12, () => imp('#ee4a62'))
})
icon(82, 'paper-cuts', () => {
    place(62, 60, 10, 1.05, () => {
        sheet(-42, -52, 84, 104, '#fff4da')
        line('M-28 -34L10 -34M-28 -18L-4 -18M12 24L26 24M-12 38L26 38', '#c0a08a', 6)
    })
    shape('M4 92C36 76 74 50 120 12C96 58 60 88 10 106Z', '#e02a48', { edge: 4 })
    centered(44, 104, 30, () => shape(DROP, '#e02a48', { edge: 6 }))
    centered(76, 84, 26, () => shape(DROP, '#e02a48', { edge: 6 }))
})
function candle(x, bottom, wide, high, color = '#f7e6c2') {
    shape(rounded(x - wide / 2, bottom - high, wide, high, 5), color, { edge: 6 })
    shape(ellipse(x, bottom - high + 3, wide / 2, wide / 6), lighter(color, 0.5), { edge: 2 })
    shape(`M${x - wide / 2} ${bottom - high + 4}C${x - wide / 2 + 2} ${bottom - high + 34} ${x - wide / 5} ${bottom - high + 34} ${x - wide / 6} ${bottom - high + 9}Z`, lighter(color, 0.4), { edge: 2, line: 2.5 })
}
icon(83, 'lights-out', () => {
    tube('M62 40C44 32 84 26 66 6', '#b9a8d0', 9)
    candle(62, 108, 38, 58, '#d8c4e4')
    line('M62 52L62 44', INK, 7)
    spot(circle(62, 43, 4), '#ff7a4a')
    tube('M92 98C116 98 116 76 98 78', PINK, 8)
    shape('M18 98L106 98C104 116 90 118 62 118C34 118 20 116 18 98Z', PINK, { edge: 5 })
})
icon(84, 'red-moon', () => {
    shape(circle(64, 60, 53), '#e03a4c', { edge: 9 })
    spot(circle(44, 44, 12) + circle(82, 36, 7) + circle(90, 62, 10) + circle(54, 74, 6), '#8a1438', 0.6)
    line('M34 40C36 34 42 31 48 32', '#ffb0a0', 3, 0.7)
    shape('M64 82C58 74 54 80 52 84C40 72 20 78 8 94C20 90 28 94 32 102C40 96 48 98 52 108L64 118L76 108C80 98 88 96 96 102C100 94 108 90 120 94C108 78 88 72 76 84C74 80 70 74 64 82Z', '#4a2a68', { edge: 4 })
    spot(circle(59, 92, 3) + circle(69, 92, 3), '#ffe37a')
})
icon(85, 'silent-office', () => {
    shape('M6 62C26 34 44 24 56 34C61 38 67 38 72 34C84 24 102 34 122 62C104 92 86 104 64 104C42 104 24 92 6 62Z', '#e8447c', { edge: 8 })
    line('M10 62C34 58 50 68 64 64C78 68 94 58 118 62', '#5c0f38', 7)
    for (const spot_x of [30, 53, 76, 99]) tube(`M${spot_x - 6} 44L${spot_x + 6} 82M${spot_x + 6} 44L${spot_x - 6} 82`, '#fff0d0', 4, { line: 5 })
})

// Interface
icon(120, 'fees', () => {
    coin(64, 64, 112)
    gloss(ellipse(38, 32, 11, 5), 0.6)
})
icon(121, 'time', () => {
    shape('M30 22L98 22C98 48 82 54 74 64C82 74 98 80 98 106L30 106C30 80 46 74 54 64C46 54 30 48 30 22Z', '#c9ecf6', { edge: 5, depth: 0.2 })
    spot('M40 40L88 40C84 50 74 54 66 63L62 63C54 54 44 50 40 40Z', '#f0b23c')
    spot('M36 104C38 90 54 86 64 78C74 86 90 90 92 104Z', '#f0b23c')
    line('M64 62L64 84', '#f0b23c', 4)
    gloss('M38 28L46 28C46 38 50 44 54 48C44 44 38 38 38 28Z', 0.9)
    shape(rounded(18, 8, 92, 18, 7), WOOD, { edge: 5 })
    shape(rounded(18, 102, 92, 18, 7), WOOD, { edge: 5 })
})
function skull(color, light = null) {
    shape(SKULL, color, { edge: 7, depth: 0.3 })
    spot(ellipse(31, 47, 14, 15) + ellipse(69, 47, 14, 15) + 'M50 60L58 73L42 73Z', INK)
    if (light) spot(circle(33, 48, 7) + circle(67, 48, 7), light)
    line('M40 82L40 93M50 82L50 93M60 82L60 93', INK, 4)
}
icon(122, 'kills', () => centered(64, 65, 112, () => skull(BONE)))
icon(123, 'level', () => {
    shape(star(64, 68, 60, 27, 5), '#8f62f0', { edge: 7 })
    for (let turn = 0; turn < 360; turn += 72) place(64, 68, turn, 1, () => spot('M0 0L0 -52L14 -20Z', '#3b1a86', 0.35))
    gloss('M58 28L50 50L34 54L52 56L60 44Z', 0.75)
})
icon(124, 'lock', () => {
    tube('M38 60L38 42C38 6 90 6 90 42L90 60', STEEL, 14)
    shape(rounded(20, 54, 88, 62, 10), GOLD, { edge: 7 })
    spot(circle(64, 78, 11) + 'M58 80L70 80L74 104L54 104Z', INK)
})
icon(125, 'check', () => tube('M20 68L50 98L108 30', '#5fc852', 22, { line: 8 }))
icon(126, 'continue', () => shape('M30 16C30 10 36 8 42 12L112 58C117 61 117 67 112 70L42 116C36 120 30 118 30 112Z', '#5fc852', { edge: 9 }))
icon(127, 'character', () => place(64, 62, 0, 1.08, () => {
    clerk('#46568f')
    shape(rounded(-9, -28, 18, 12, 3), GOLD, { edge: 2, line: 3 })
    line('M-11 8C-6 5 -2 8 0 6C2 8 6 5 11 8', '#4a2416', 5)
}))
icon(128, 'guide', () => {
    shape('M4 30L64 40L124 30L124 108L64 118L4 108Z', '#8a3a5c', { edge: 4 })
    shape('M64 36C50 20 28 18 12 22L12 98C28 94 50 96 64 108Z', '#fff0cc', { edge: 4, depth: 0.18 })
    shape('M64 36C78 20 100 18 116 22L116 98C100 94 78 96 64 108Z', '#f6dfae', { edge: 4, depth: 0.22 })
    line('M24 40C34 38 44 40 52 46M24 56C34 54 44 56 52 62M24 72C34 70 44 72 52 78', '#a07a68', 5)
    shape('M84 18L102 18L102 64L93 54L84 64Z', RED, { edge: 3 })
})
icon(129, 'end-shift', () => {
    shape('M10 10L78 10L78 118L10 118Z', '#6b4a38', { edge: 4 })
    spot('M20 20L68 20L68 114L20 114Z', '#ffd98a')
    shape('M20 20L54 34L54 124L20 114Z', WOOD, { edge: 5 })
    shape(circle(46, 76, 5), GOLD, { edge: 1, line: 3 })
    shape('M66 54L90 54L90 36L122 66L90 96L90 78L66 78Z', RED, { edge: 5 })
})
icon(130, 'quit', () => {
    tube('M40 34C10 52 14 106 64 108C114 106 118 52 88 34', RED, 16)
    tube('M64 16L64 58', RED, 16)
})
icon(131, 'back', () => shape('M8 62L58 14L58 42L112 42C117 42 120 45 120 50L120 76C120 81 117 84 112 84L58 84L58 112Z', '#f0c068', { edge: 7 }))
const PLUS = 'M48 14L80 14L80 48L114 48L114 80L80 80L80 114L48 114L48 80L14 80L14 48L48 48Z'
icon(132, 'plus', () => shape(PLUS, '#5fc852', { edge: 7 }))
icon(133, 'minus', () => shape(rounded(14, 47, 100, 34, 5), '#e8503f', { edge: 7 }))
// Badge for everything that works on its own.
function automatic(x, y) {
    shape(circle(x, y, 25), '#4faf4c', { edge: 5 })
    spot(`M${x - 8} ${y - 14}L${x + 15} ${y}L${x - 8} ${y + 14}Z`, '#fffbe6')
}
icon(134, 'auto-sign', () => {
    tube('M12 112C28 98 36 122 52 108C62 100 70 114 88 108', '#5a78e8', 7, { line: 6 })
    shape('M34 96C36 70 48 24 118 6C122 40 104 72 58 84Z', '#e6ecff', { edge: 6 })
    line('M36 96C54 64 76 40 104 20', '#6474a8', 4)
    line('M72 74L66 58M90 60L82 42M56 50L62 60', '#6474a8', 3.5)
    shape('M24 106L34 78L50 88Z', GOLD, { edge: 3 })
    automatic(98, 92)
})
icon(135, 'auto-walk', () => {
    place(-6, 0, 0, 0.98, () => boot('#b06a3c'))
    tube('M6 40L22 40M0 62L22 62M6 84L22 84', '#ffd98a', 6, { line: 6 })
    automatic(98, 38)
})
icon(136, 'parcel', () => {
    shape('M64 10L116 32L116 92L64 118L12 92L12 32Z', '#c98d4e', { edge: 4 })
    spot('M64 56L114 33L114 91L64 116Z', '#6d3a24', 0.5)
    spot('M64 12L114 32L64 55L14 32Z', '#f0c890', 0.75)
    line('M14 33L64 56L114 33M64 56L64 116', INK, 3.5)
    line('M38 21L90 45L90 104M90 21L38 45L38 104', '#e23a4a', 7)
    shape(blob(64, 32, 11, 1.5, 4, 8), '#e23a4a', { edge: 3 })
})
icon(137, 'merge', () => {
    const arrow = () => shape('M-11 -34L11 -34L11 -8L26 -8L0 20L-26 -8L-11 -8Z', '#b07cf0', { edge: 5 })
    place(26, 32, -45, 1, arrow)
    place(102, 32, 45, 1, arrow)
    shape(star(64, 82, 44, 20, 4), '#ffd75e', { edge: 7 })
    gloss('M58 60L48 74L58 72Z', 0.8)
})
icon(138, 'leave', () => {
    shape('M22 38L106 38L96 118L32 118Z', '#8c93a8', { edge: 7 })
    line('M46 54L50 104M64 54L64 104M82 54L78 104', '#363048', 7)
    tube('M48 20C48 8 80 8 80 20', '#8c93a8', 7)
    shape(rounded(12, 22, 104, 18, 7), '#a8afc4', { edge: 5 })
})
icon(139, 'wear', () => {
    tube('M64 50L64 40C82 36 80 14 64 14C54 14 48 20 48 28', STEEL, 9)
    shape('M64 46C68 46 72 48 76 51L118 84C126 92 120 104 110 104L18 104C8 104 2 92 10 84L52 51C56 48 60 46 64 46ZM64 66L36 88L92 88Z', WOOD, { edge: 6, rule: 'evenodd' })
})
icon(140, 'shelf', () => {
    book(18, 60, 18, 44, '#c23b46')
    book(37, 60, 16, 36, '#3f7fc8')
    book(76, 58, 16, 42, '#4c9a56', -14)
    book(96, 60, 17, 40, '#e0a02c')
    book(20, 110, 20, 38, '#8a56c8')
    book(41, 110, 17, 34, '#4c9a56')
    book(80, 110, 26, 30, '#c23b46')
    plank(6, 57, 116)
    plank(6, 106, 116)
})
icon(141, 'snack', () => {
    shape('M10 86L118 86C122 104 112 112 100 112L28 112C16 112 6 104 10 86Z', '#dc9a4c', { edge: 6 })
    shape('M6 78C16 68 24 86 36 78C48 70 54 86 66 78C78 70 86 86 98 78C108 72 116 76 122 80L118 92L10 92Z', '#6cc04a', { edge: 3 })
    shape('M12 66L116 66L104 82L92 70L80 84L68 72L12 78Z', '#ffd24a', { edge: 3 })
    shape(rounded(10, 58, 108, 13, 6), '#d8483c', { edge: 3 })
    shape('M10 60C8 28 34 14 64 14C94 14 120 28 118 60Z', '#eab062', { edge: 8 })
    spot(ellipse(42, 34, 5, 3) + ellipse(64, 27, 5, 3) + ellipse(84, 36, 5, 3) + ellipse(56, 44, 5, 3) + ellipse(100, 48, 4, 3), '#fff2cc')
})
icon(142, 'sound', () => {
    shape('M10 44L32 44L66 14L66 114L32 84L10 84Z', '#c8b4e8', { edge: 7 })
    tube('M82 46C90 56 90 72 82 82', GOLD, 9)
    tube('M98 28C116 48 116 80 98 100', GOLD, 9)
})
icon(143, 'warning', () => {
    shape('M64 10C69 10 72 13 75 18L120 100C125 110 120 116 110 116L18 116C8 116 3 110 8 100L53 18C56 13 59 10 64 10Z', '#ffc62e', { edge: 7 })
    spot('M55 42L73 42L69 82L59 82Z' + circle(64, 97, 8.5), INK)
})
icon(144, 'trophy', () => {
    tube('M34 28L14 28C12 52 24 64 42 66M94 28L114 28C116 52 104 64 86 66', GOLD, 9)
    shape('M56 70L72 70L76 100L52 100Z', BRASS, { edge: 4 })
    shape('M30 12L98 12C98 56 88 78 64 78C40 78 30 56 30 12Z', GOLD, { edge: 7 })
    shape(star(64, 40, 18, 8, 5), '#fff2b0', { edge: 2, line: 3 })
    shape(rounded(34, 98, 60, 20, 5), '#6a3f5c', { edge: 4 })
    gloss('M38 20L46 20C46 38 48 50 52 58C42 50 38 38 38 20Z', 0.8)
})
icon(145, 'boss-skull', () => {
    shape('M34 50C8 48 2 26 10 6C18 24 30 26 46 26ZM94 50C120 48 126 26 118 6C110 24 98 26 82 26Z', '#6a4a58', { edge: 5 })
    centered(64, 74, 92, () => skull('#f4c8b0', '#ff3a3a'))
    line('M34 56L56 64M94 56L72 64', INK, 6)
})
icon(146, 'altar', () => {
    flame(64, 34, 60, '#8a3ae0', '#c884ff', '#fdeaff')
    shape('M22 54L106 54C104 74 88 78 64 78C40 78 24 74 22 54Z', GOLD, { edge: 5 })
    shape('M34 76L94 76L98 104L30 104Z', '#857a98', { edge: 5 })
    shape(rounded(14, 100, 100, 19, 4), '#9d92b0', { edge: 5 })
    line('M64 84L64 98M56 91L72 91', '#3a2c50', 5)
})
icon(147, 'ritual-circle', () => {
    shape(ellipse(64, 80, 60, 38), '#6a1c58', { edge: 5 })
    place(64, 80, 0, 1, () => {
        line(circle(0, 0, 47), '#ff7ab8', 6)
        line(star(0, 0, 47, 18, 5), '#ff7ab8', 7)
    }, 0.62)
    for (const [x, y] of [[64, 52], [16, 78], [112, 78]]) {
        candle(x, y, 19, 26)
        flame(x, y - 37, 32, ORANGE, GOLD, '#fff6c0')
    }
})
icon(148, 'pylon', () => {
    obelisk('#35bfb0')
    tube('M64 48L78 70L64 92L50 70Z', '#dffaff', 6, { line: 5, join: 'miter' })
})
icon(149, 'wave', () => {
    shape('M4 116C2 70 20 14 74 12C106 12 122 34 118 58C110 44 94 40 84 50C70 66 88 92 124 94L124 116Z', '#3f8fe0', { edge: 8 })
    line('M22 104C24 66 40 36 70 30M42 106C44 78 54 56 66 46', '#a8dcff', 6)
    shape('M74 12C106 8 124 34 118 60C108 46 96 40 84 48C88 38 80 34 70 36C74 28 64 24 56 26C60 18 66 13 74 12Z', '#f0fbff', { edge: 4 })
})
icon(150, 'key', () => {
    place(64, 64, 45, 1.02, () => {
        tube('M0 -10L0 56', GOLD, 13)
        tube('M6 34L22 34M6 52L22 52', GOLD, 12)
        shape(ring(0, -32, 31, 14), GOLD, { edge: 6, rule: 'evenodd' })
    })
})
icon(151, 'save', () => {
    shape('M12 18C12 14 14 12 18 12L94 12L116 34L116 110C116 114 114 116 110 116L18 116C14 116 12 114 12 110Z', '#5a68c8', { edge: 7 })
    shape('M36 12L86 12L86 46L36 46Z', '#dfe6f4', { edge: 4 })
    spot('M66 18L78 18L78 40L66 40Z', '#38406e')
    shape(rounded(28, 62, 72, 54, 3), '#fff0cc', { edge: 3, depth: 0.15 })
    line('M40 78L88 78M40 94L74 94', '#a8866a', 6)
})
icon(152, 'gamepad', () => {
    shape('M34 30C46 30 50 36 64 36C78 36 82 30 94 30C112 30 124 72 122 94C120 110 104 112 94 98C88 88 82 84 64 84C46 84 40 88 34 98C24 112 8 110 6 94C4 72 16 30 34 30Z', '#7a78a8', { edge: 7 })
    line('M38 48L38 70M27 59L49 59', INK, 9)
    for (const [x, y, color] of [[90, 48, '#ffd24a'], [102, 60, '#e8503f'], [78, 60, '#4fa0f0'], [90, 72, '#5fc852']]) shape(circle(x, y, 6), color, { edge: 1, line: 3 })
})
icon(153, 'mouse', () => {
    shape(rounded(28, 10, 72, 108, 36), '#ddd6ea', { edge: 8 })
    within(rounded(28, 10, 72, 108, 36), () => spot('M20 0L64 0L64 54L20 54Z', '#f0b43c', 0.9))
    line('M64 12L64 54M30 54L98 54', INK, 4)
    shape(rounded(56, 24, 16, 26, 8), '#6a6484', { edge: 3 })
})
icon(154, 'set', () => {
    place(4, 34, 0, 0.94, coat, 0.78)
    place(20, -8, 0, 0.7, hat)
})
icon(155, 'map', () => {
    shape('M6 26L44 12L84 26L122 12L122 100L84 116L44 100L6 116Z', '#f0d69a', { edge: 5 })
    spot('M44 12L84 26L84 116L44 100Z', '#a8743c', 0.35)
    line('M44 14L44 100M84 26L84 114', '#8a5a34', 3)
    line('M20 90C30 70 40 84 54 74C62 68 60 56 72 52', '#d63a46', 6)
    line('M86 34L106 54M106 34L86 54', INK, 14)
    line('M86 34L106 54M106 34L86 54', '#e8303c', 8)
})
icon(156, 'smithy', () => {
    shape('M8 62L40 62L40 54L104 54L120 62C118 78 104 84 90 86L90 98L104 112L30 112L44 98L44 86C26 84 12 78 8 62Z', '#8a94b0', { edge: 7 })
    spot('M44 58L102 58L102 64L44 64Z', '#dfe8fa', 0.8)
    place(76, 32, 32, 1, () => {
        shape(rounded(-5, -4, 10, 38, 4), '#9a6234', { edge: 3 })
        shape(rounded(-25, -24, 50, 24, 5), '#aab4cc', { edge: 5 })
        shape(rounded(-5, -24, 10, 24, 1), GOLD, { edge: 2, line: 3 })
    })
    shape(star(30, 40, 15, 6, 6), '#ffb040', { edge: 2, line: 3 })
})
icon(157, 'rank', () => {
    shape('M30 8L98 8L86 58L42 58Z', '#c42a46', { edge: 5 })
    spot('M52 10L76 10L70 56L58 56Z', '#fff0cc', 0.9)
    shape(circle(64, 82, 36), GOLD, { edge: 7 })
    shape(star(64, 82, 24, 11, 5), '#fff6c4', { edge: 2, line: 4 })
})
icon(158, 'valve', () => {
    shape(rounded(54, 56, 20, 64, 5), '#8a94b0', { edge: 5 })
    for (const turn of [0, 60, 120]) place(64, 54, turn, 1, () => shape(rounded(-44, -6, 88, 12, 4), '#d63a46', { edge: 3, line: 4 }))
    shape(ring(64, 54, 50, 36), '#e8484f', { edge: 6, rule: 'evenodd' })
    shape(circle(64, 54, 13), GOLD, { edge: 4 })
})
