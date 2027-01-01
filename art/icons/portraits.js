// Portraits of the heroes 160 to 163 in a round golden frame.
function portrait(ground, draw) {
    shape(circle(64, 64, 58), GOLD, { edge: 6 })
    shape(circle(64, 64, 47), ground, { edge: 5 })
    glow(56, 48, 40, '#ffe9b0', 0.35)
    within(circle(64, 64, 45), draw)
    for (let turn = 45; turn < 360; turn += 90) place(64, 64, turn, 1, () => shape('M0 -62L8 -53L0 -44L-8 -53Z', '#fff0b0', { edge: 2, line: 3 }))
}
function shoulders(color) {
    shape('M18 122C18 90 38 84 64 84C90 84 110 90 110 122Z', color, { edge: 6 })
    shape('M50 82L78 82L64 106Z', '#fff4dc', { edge: 2, line: 3 })
}
function face(skin) {
    shape('M42 46C42 28 86 28 86 46L86 62C86 82 76 90 64 90C52 90 42 82 42 62Z', skin, { edge: 6 })
    shape(ellipse(64, 66, 5, 7), lighter(skin, 0.15), { edge: 2, line: 2.5 })
}
function eyes(color = '#fff6da') {
    spot(ellipse(54, 58, 5.5, 5) + ellipse(74, 58, 5.5, 5), color)
    spot(circle(55, 58.5, 2.8) + circle(75, 58.5, 2.8), INK)
}
icon(160, 'portrait-bailiff', () => portrait('#5a3f8c', () => {
    shoulders('#46568f')
    shape('M59 90L69 90L72 112L64 120L56 112Z', '#d63a46', { edge: 2, line: 3 })
    face('#e98d74')
    eyes()
    line('M46 50L59 53M82 50L69 53', INK, 4)
    shape('M64 72C56 66 44 72 42 80C52 82 60 80 64 76C68 80 76 82 86 80C84 72 72 66 64 72Z', '#4a2a2a', { edge: 2, line: 3 })
    shape('M40 42C36 12 92 12 88 42Z', '#4a4470', { edge: 6 })
    shape(rounded(28, 38, 72, 11, 5), '#4a4470', { edge: 4 })
    shape(rounded(55, 24, 18, 14, 3), GOLD, { edge: 2, line: 3 })
}))
icon(161, 'portrait-postwoman', () => portrait('#a83a4c', () => {
    shape('M36 48C30 70 32 88 24 98C40 104 88 104 104 98C96 88 98 70 92 48Z', '#e8762c', { edge: 6 })
    shoulders('#f0b636')
    face('#f4b48e')
    eyes()
    line('M48 51L58 49M80 51L70 49', '#7a2f1c', 4)
    line('M55 77C60 82 68 82 73 77', '#8a2438', 4)
    shape('M42 56C42 44 58 46 70 38C78 46 86 46 86 56L90 40L38 40Z', '#e8762c', { edge: 3, line: 3 })
    shape('M36 40C32 14 96 14 92 40Z', '#f0b636', { edge: 6 })
    shape('M32 38C50 32 78 32 96 38L98 47C78 41 50 41 30 47Z', '#5c2a34', { edge: 3 })
    shape(rounded(54, 20, 20, 13, 2), '#fff4dc', { edge: 1, line: 3 })
    line('M55 22L64 28L73 22', '#d63a46', 2.5)
}))
icon(162, 'portrait-night-watchman', () => portrait('#2c4a78', () => {
    shoulders('#3b5a4c')
    face('#c98a72')
    shape('M42 60C46 72 54 70 64 70C74 70 82 72 86 60L88 78C84 98 74 104 64 104C54 104 44 98 40 78Z', '#b9c0d0', { edge: 5 })
    line('M57 79C61 82 67 82 71 79', INK, 4)
    eyes('#ffe37a')
    line('M46 52L60 52M82 52L68 52', '#8d95a8', 5)
    shape('M34 32C40 10 88 10 94 32L88 44L40 44Z', '#38508c', { edge: 6 })
    shape('M38 42C54 36 74 36 90 42C92 50 78 52 64 52C50 52 36 50 38 42Z', '#232c4c', { edge: 3 })
    shape(star(64, 27, 11, 5, 5), GOLD, { edge: 1, line: 3 })
}))
icon(163, 'portrait-archivist', () => portrait('#7a4a24', () => {
    shoulders('#7a4a8c')
    shape(circle(37, 50, 14) + circle(91, 50, 14) + circle(35, 64, 10) + circle(93, 64, 10), '#e8e2f0', { edge: 4 })
    face('#f0bf9c')
    line('M50 38L78 38M54 33L74 33', '#b8785c', 2.5)
    shape(circle(52, 58, 12), '#d8f4ff', { edge: 2 })
    shape(circle(76, 58, 12), '#d8f4ff', { edge: 2 })
    spot(circle(54, 59, 3.6) + circle(74, 59, 3.6), INK)
    line('M57 80C62 77 68 77 72 81', '#7a3430', 4)
    shape('M88 46C92 30 100 18 114 14C114 30 104 44 92 52Z', '#ff7a4a', { edge: 3 })
}))
