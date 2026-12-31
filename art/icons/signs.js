// Signs in a field of 100 x 100, used on seals, medals, pylons and runes.
const FLAME = 'M52 2C58 24 86 38 86 66C86 86 70 99 50 99C30 99 14 86 14 66C14 50 23 42 26 28C33 36 38 40 40 46C46 34 50 20 52 2Z'
const EMBER = 'M52 46C56 58 70 64 70 79C70 91 61 97 50 97C39 97 30 90 30 78C30 69 37 65 39 57C43 61 45 63 46 66C50 60 52 54 52 46Z'
const HEART = 'M50 92C18 66 5 52 5 32C5 16 17 7 30 7C40 7 47 13 50 22C53 13 60 7 70 7C83 7 95 16 95 32C95 52 82 66 50 92Z'
const BOLT = 'M62 1L16 57L43 57L32 99L85 39L55 39L74 1Z'
const SHIELD = 'M50 3C62 12 77 16 92 16C93 54 81 83 50 98C19 83 7 54 8 16C23 16 38 12 50 3Z'
const DROP = 'M50 3C56 24 82 44 82 67C82 86 68 98 50 98C32 98 18 86 18 67C18 44 44 24 50 3Z'
const SKULL = 'M50 5C22 5 7 23 7 46C7 60 14 69 25 73L27 94L73 94L75 73C86 69 93 60 93 46C93 23 78 5 50 5Z'
const CROWN = 'M8 26L30 46L50 12L70 46L92 26L84 84L16 84Z'
const HOUSE = 'M50 6L98 48L84 48L84 94L16 94L16 48L2 48Z'
const CLOUD = 'M24 84C8 84 2 72 6 62C8 54 15 51 20 51C18 32 34 20 48 24C62 14 82 26 80 45C92 44 100 54 97 67C95 78 86 84 76 84Z'
const PARAGRAPH = [['M66 26C60 12 36 14 37 29C38 44 68 44 67 60C66 68 58 72 50 71', 11], ['M34 74C40 88 64 86 63 71C62 56 32 56 33 40C34 32 42 28 50 29', 11]]
const TURNING = [['M20 44C24 26 38 16 54 18C64 19 71 24 76 30', 13], ['M88 12L88 44L56 38Z', 0], ['M80 56C76 74 62 84 46 82C36 81 29 76 24 70', 13], ['M12 88L12 56L44 62Z', 0]]

function branches(turns, length, width) {
    const data = []
    for (let index = 0; index < turns; index++) {
        const angle = (index * 360 / turns - 90) * Math.PI / 180
        const point = (reach, side) => [50 + Math.cos(angle) * reach - Math.sin(angle) * side, 50 + Math.sin(angle) * reach + Math.cos(angle) * side].map(value => value.toFixed(1)).join(' ')
        data.push(['M50 50L' + point(length, 0), width])
        data.push([`M${point(length * 0.94, 15)}L${point(length * 0.6, 0)}L${point(length * 0.94, -15)}`, width * 0.85])
    }
    return data
}

const SIGNS = {
    drop: [[DROP + 'M34 66C34 78 42 85 50 86C44 80 41 74 42 64Z', 0]],
    nib: [['M50 98L24 48L34 6L66 6L76 48Z' + circle(50, 46, 9), 0], ['M50 52L50 80', 5]],
    flame: [[FLAME + EMBER, 0]],
    crystal: [['M50 4L88 26L88 74L50 96L12 74L12 26Z', 8], ['M12 27L50 49L88 27M50 49L50 94', 8]],
    bow: [['M46 46C30 14 4 12 6 38C8 60 32 58 46 50ZM54 46C70 14 96 12 94 38C92 60 68 58 54 50Z', 0], ['M46 54L26 92M54 54L74 92', 13], [circle(50, 48, 11), 0]],
    thorn: [['M20 94C30 70 40 40 78 8', 13], ['M34 62L6 50L28 78Z', 0], ['M46 42L36 10L62 26Z', 0], ['M42 62L78 72L52 42Z', 0], ['M60 34L94 40L72 16Z', 0]],
    mirror: [[ring(46, 36, 34, 23), 0], ['M64 64L84 94', 15], ['M36 38C36 30 40 26 47 25', 6]],
    crown: [[CROWN, 0], [circle(8, 22, 7) + circle(50, 10, 8) + circle(92, 22, 7), 0]],
    blast: [[star(50, 50, 50, 23, 9, 8) + star(50, 50, 21, 11, 7, 0), 0]],
    snowflake: branches(6, 44, 9),
    frozen: branches(6, 46, 9),
    lens: [[ring(40, 40, 37, 25), 0], ['M68 68L90 90', 17], ['M28 34L52 34M28 46L46 46', 6]],
    blood: [['M30 8C35 24 56 38 56 58C56 74 45 84 30 84C15 84 4 74 4 58C4 38 25 24 30 8Z', 0], [ring(70, 66, 28, 18), 0], ['M70 58L70 74', 8]],
    locked: [[HOUSE + 'M36 58L64 58L64 82L36 82Z', 0], ['M42 58C42 44 58 44 58 58', 6], [circle(50, 70, 6), 0]],
    growth: [['M6 74L26 74L26 96L6 96ZM38 54L58 54L58 96L38 96ZM70 30L90 30L90 96L70 96Z', 0], ['M8 48L30 28L44 36L66 10', 9], ['M50 4L76 2L72 28Z', 0]],
    open: [['M14 96L14 8L62 8L62 24L30 24L30 96Z', 0], ['M44 32L86 14L86 96L44 88Z' + circle(56, 62, 6), 0]],
    rush: [[ring(60, 54, 38, 27), 0], ['M60 38L60 56L72 62', 8], ['M2 36L18 36M0 54L14 54M2 72L18 72', 8], ['M50 8L70 8', 9]],
    sword: [['M94 6L88 34L46 76L24 54L66 12Z', 0], ['M14 52L48 86', 12], ['M28 72L10 90', 14]],
    expand: [['M34 34L16 16M66 34L84 16M34 66L16 84M66 66L84 84', 11], ['M4 4L36 6L6 36ZM96 4L94 36L64 6ZM4 96L6 64L36 94ZM96 96L64 94L94 64Z', 0]],
    clock: [[ring(50, 50, 46, 34), 0], ['M50 28L50 52L66 60', 10]],
    shield: [[SHIELD + 'M50 20L50 80C32 70 24 54 23 30C34 29 42 26 50 20Z', 0]],
    book: [['M46 24C34 14 18 12 4 16L4 82C18 78 34 80 46 90ZM54 24C66 14 82 12 96 16L96 82C82 78 66 80 54 90Z', 0]],
    ricochet: [['M8 14L42 80L64 32L78 60', 12], ['M92 90L60 72L92 50Z', 0], ['M22 92L62 92', 9]],
    fangs: [['M4 22C30 40 70 40 96 22L92 42L80 46L70 92L58 50L42 50L30 92L20 46L8 42Z', 0]],
    giant: [['M50 2L92 46L68 46L68 96L32 96L32 46L8 46Z', 0]],
    swarm: [['M50 2L68 34L32 34ZM24 34L42 66L6 66ZM76 34L94 66L58 66ZM50 64L68 96L32 96Z', 0]],
    echo: [[circle(18, 50, 13), 0], ['M42 26C54 40 54 60 42 74', 11], ['M62 12C82 34 82 66 62 88', 11]],
    coin: [[ring(50, 50, 48, 37), 0], ['M60 34C56 26 41 27 42 37C43 47 60 46 60 57C60 62 56 64 51 64', 8], ['M40 67C44 75 59 74 58 64C57 54 40 55 40 44C40 39 44 37 49 37', 8]],
    magnet: [['M8 40C8 14 26 2 50 2C74 2 92 14 92 40L92 66L64 66L64 42C64 32 58 28 50 28C42 28 36 32 36 42L36 66L8 66ZM8 76L36 76L36 96L8 96ZM64 76L92 76L92 96L64 96Z', 0]],
    bolt: [[BOLT, 0]],
    glass: [['M16 4L84 4C84 40 74 56 58 60L58 82L76 96L24 96L42 82L42 60C26 56 16 40 16 4ZM46 4L56 20L44 30L56 46L60 44L52 30L64 20L56 4Z', 0]],
    skull: [[SKULL + ellipse(32, 48, 12, 13) + ellipse(68, 48, 12, 13) + 'M50 60L57 72L43 72Z', 0]],
}
// Puts a sign into the picture with its middle at x, y.
function signed(name, x, y, size, method, ...rest) {
    centered(x, y, size, () => method(SIGNS[name], ...rest))
}
