// Pixel figures drawn for this game. Each row holds the left half, the right half is mirrored.
// Rows with 16 characters are not mirrored. The order is the sprite number in the game.
const COLORS = {
  k: '#1a1020', h: '#f0c49a', d: '#d79d70', b: '#3b4a7a', B: '#2a3560', g: '#e8b04a', w: '#f4ecdd', r: '#c4303b', R: '#8c1f2b',
  p: '#8f86a8', P: '#6a6085', o: '#ff7a33', y: '#ffd75e', s: '#8c98a8', S: '#5c6675', l: '#bfeaf5', L: '#83bfd6', n: '#6b4630', t: '#7bd389', T: '#3f8f5a', m: '#e6dcc0', q: '#5b3a70', Q: '#3f2650',
}

const FIGURES = [
  // 0 bailiff in uniform
  ['.....kkk', '....kBBB', '....kBgg', '...kkkkk', '....khhh', '....khkh', '....knnn', '....khhh', '...kbbbw', '..kbbbbg', '..kbkbbb', '..khkbbg', '...kkBBB', '....kBBk', '....kBk.', '....kkk.'],
  // 1 bailiff without uniform, boxer shorts with hearts
  ['.....kkk', '....kBBB', '....kBgg', '...kkkkk', '....khhh', '....khkh', '....knnn', '....khhh', '...khhhh', '..khhhhd', '..khkhhh', '..khkwrw', '...kkwww', '....khhk', '....khk.', '....kkk.'],
  // 2 debtor with empty pockets
  ['........', '.....kkk', '....kppp', '...kpppp', '...kpkkp', '...kpwkp', '...kpppp', '...kppkk', '..kkpppp', '.kpkPPPP', '.kpkPPPP', '..kwwPPP', '...kwPPP', '....kPPk', '....kPk.', '....kkk.'],
  // 3 runaway
  ['........', '..k.....', '..kk....', '..krk.kk', '...krrrr', '...krrrr', '...krykr', '...krrrr', '....krww', '....kRRR', '...krkRR', '...kkkRR', '....krRk', '...krkk.', '...kk...', '........'],
  // 4 walking safe
  ['.kkkkkkk', '.kssssss', '.ksSSSSS', '.ksSkkSS', '.ksSrkSS', '.ksSSSSS', '.ksSSSkk', '.ksSSkyy', '.ksSSkyk', '.ksSSSkk', '.ksSkwkw', '.ksSSSSS', '.kssssss', '.kkkkkkk', '...knk..', '..kknk..'],
  // 5 lawyer
  ['....kkkk', '...kmmmm', '...kmmmm', '...kmkkm', '...kmkkm', '...kmmmk', '....kmkm', '....kkkk', '...kQQQw', '..kQQQQr', '..kQkQQr', '..kmkQQr', '..kwwQQQ', '..kwwQQQ', '...kkQQQ', '....kkkk'],
  // 6 old debt
  ['.....kkk', '....klll', '...kllll', '...klkkl', '...klkkl', '...kllll', '...klkkk', '..kkllll', '.klkllll', '.kkLllll', '...kLLll', '...kLLLL', '...kLkLL', '...kk.kL', '...k...k', '........'],
  // 7 loan shark
  ['......kk', '.....ksS', '....kssS', '...kssss', '..ksskss', '..kssyks', '..ksssss', '..kswwww', '..kwkwkw', '..kkkkkk', '.kQQQQwr', 'kssQQQwr', 'ksskQQQr', '.kkkQQQQ', '...kQQkk', '...kkk..'],
  // 8 the auditor
  ['.....kkk', '..kkkqqq', '.kqqqqqq', '.kqkkkqq', 'kqkwwwkq', 'kqkwrwkq', 'kqkwwwkq', 'kqqkkkqq', 'kqqqqqkk', '.kqqqkww', '.kqqqkkk', 'kwwkqqqq', 'kwwkQQQQ', '.kkQQQQQ', '..kQQkQQ', '..kkk.kk'],
  // 9 red letter
  ['................', '................', '................', '.kkkkkkkkkkkkkk.', '.krrrrrrrrrrrrk.', '.kwrrrrrrrrrrwk.', '.kwwrrrrrrrrwwk.', '.kwwwrrrrrrwwwk.', '.kwwwwryyrwwwwk.', '.kwwwwwyywwwwwk.', '.kwwwwwwwwwwwwk.', '.kkkkkkkkkkkkkk.', '................', '................', '................', '................'],
  // 10 stamp
  ['........', '......kk', '.....knn', '.....knn', '......kn', '......kn', '......kn', '.....knn', '...kknnn', '..knnnnn', '..kkkkkk', '..krrrrr', '..kkkkkk', '........', '........', '........'],
  // 11 coin
  ['........', '........', '.....kkk', '....kyyy', '...kywwy', '..kywyyy', '..kyyygg', '..kyyygy', '..kyyygy', '..kyyygg', '..kgyyyy', '...kgyyy', '....kggg', '.....kkk', '........', '........'],
  // 12 sandwich
  ['........', '........', '........', '....kkkk', '...kgggg', '..kggggg', '..kkkkkk', '..kttttt', '..krrrrr', '..kyyyyy', '..kkkkkk', '..kggggg', '...kkkkk', '........', '........', '........'],
  // 13 postwoman
  ['.....kkk', '....kyyy', '...kyyyy', '...kkkkk', '..knnhhh', '..knkhkh', '..knhhhh', '..kn.khh', '...kyyyw', '..kyyyyr', '..kykyyy', '..khkggg', '...kkBBB', '....kBBk', '....khk.', '....kkk.'],
  // 14 night watchman
  ['....kkkk', '...kSSSS', '...kSSyy', '..kkkkkk', '....khhh', '....khkh', '....kwww', '....kwhh', '..kkSSSS', '.kSSSSSy', '.kSkSSSS', '.khkSSSy', '..kkkkkk', '...kPPPk', '...kPPk.', '...kkkk.'],
  // 15 archivist
  ['....kkkk', '...kwwww', '..kwwwww', '..kwhhhh', '...khhhh', '...kkwkk', '...khhhh', '....khnh', '...kkQQw', '..kQQQQw', '..kQkQQr', '..khkQQQ', '...kkQQQ', '....kQQk', '....kQk.', '....kkk.'],
  // 16 to 18 the same three without uniform
  ['.....kkk', '....kyyy', '...kyyyy', '...kkkkk', '..knnhhh', '..knkhkh', '..knhhhh', '..kn.khh', '...kwwww', '..khwwrw', '..khkwww', '..khkwrw', '...kkwww', '....khhk', '....khk.', '....kkk.'],
  ['....kkkk', '...kSSSS', '...kSSyy', '..kkkkkk', '....khhh', '....khkh', '....kwww', '....kwhh', '..kkhhhh', '.khhhhhd', '.khkhhhh', '.khkwrwr', '..kkwwww', '...khhhk', '...khhk.', '...kkkk.'],
  ['....kkkk', '...kwwww', '..kwwwww', '..kwhhhh', '...khhhh', '...kkwkk', '...khhhh', '....khnh', '...khhhh', '..khhhhd', '..khkhhh', '..khkyoy', '...kkoyo', '....khhk', '....khk.', '....kkk.'],
  // 19 guard dog, looks to the right
  ['................', '................', '................', '..........kk.k..', '.........knnknk.', '.k.......knggggk', 'kgk......kggkggk', 'kgk.....kkgggggk', '.kgkkkkkrrkgggk.', '.kggggggrrykkk..', '..kggggggggk....', '..kggnnngggk....', '..kgkkkkkgkgk...', '..kgk...kgkgk...', '..kkk...kkkkk...', '................'],
  // 20 paper clip
  ['................', '................', '................', '..kkkkkkkkkkk...', '.kssssssssssskk.', '.kskkkkkkkkkssk.', '.ksk.......kkssk', '.ksk.kkkkkkkkksk', '.ksk.kssssssksk.', '.ksk.kkkkkkkksk.', '.kskkkkkkkkkssk.', '.kssssssssssskk.', '..kkkkkkkkkkk...', '................', '................', '................'],
  // 21 seal of wax
  ['........', '........', '....kk.k', '...kbbkb', '..kbbbbb', '..kbbkkk', '...kbkll', '..kbbklk', '..kbbklk', '...kbkll', '..kbbkkk', '..kbbbbb', '...kbbkb', '....kk.k', '........', '........'],
  // 22 lost property parcel
  ['........', '........', '......kk', '.....krr', '.kkkkkkr', '.kgggggr', '.kgggggr', '.krrrrrr', '.kgggggr', '.kgggggr', '.kgggggr', '.kgggggr', '.kggnggr', '.kkkkkkk', '........', '........'],
]

const cache = new Map()

// The game adds 100 for a mirrored figure and 200 for a white flash.
export function spriteImage(number) {
  if (cache.has(number)) return cache.get(number)
  const flash = number >= 200
  const mirrored = number % 200 >= 100
  const rows = FIGURES[number % 100]
  const scale = 6
  const image = new OffscreenCanvas(16 * scale, 16 * scale)
  const brush = image.getContext('2d')
  rows.forEach((half, rowIndex) => {
    const row = half.length === 16 ? half : half + [...half].reverse().join('')
    const pixels = [...row]
    pixels.forEach((letter, columnIndex) => {
      if (letter === '.') return
      const left = (mirrored ? 15 - columnIndex : columnIndex) * scale
      brush.fillStyle = COLORS[letter]
      brush.fillRect(left, rowIndex * scale, scale, scale)
      if (!flash) return
      brush.fillStyle = 'rgba(255, 255, 255, 0.5)'
      brush.fillRect(left, rowIndex * scale, scale, scale)
    })
  })
  cache.set(number, image)
  return image
}

export const SPRITE_COUNT = FIGURES.length
