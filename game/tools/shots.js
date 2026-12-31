// Plays the real game inside the page as fast as possible and shows single moments of it.
// Part of dist/shots.html, see tools/shots.mjs.
export async function startShots(wasmBytes) {
  const renderer = await openRenderer(ASSETS)
  let clock = 1000
  // wish: { keys, minute, mode, place, boss, steps, drawn, hero, walk }
  window.showGame = async (wish) => {
    const game = await loadGame(wasmBytes, wish.seed ?? 7)
    game.restore(JSON.stringify({ office: [12, 12, 12, 10, 10, 4], best_seconds: 1500, best_level: 60, wins: 3, runs: 14, fees: 4210, wave_best: 17, boss_best: 4, hero: wish.hero ?? 0, hints: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], cases: [0, 1, 2, 4, 6] }))
    for (const key of wish.keys ?? []) {
      game.step(KEYS[key] ?? key)
      game.step(0)
    }
    if (wish.minute !== undefined) {
      game.debug(wish.minute, wish.mode ?? 0, wish.place ?? 0, wish.boss ?? 0)
      game.step(KEYS.autoSign | KEYS.autoWalk)
      game.step(0)
    }
    let drawn = 0
    let drawTime = 0
    // A path is a list of held keys with their number of steps.
    for (let step = 0; step < (wish.steps ?? 0); step += 1) {
      let past = step
      const leg = (wish.path ?? []).find(([, length]) => (past -= length) < 0)
      game.step(leg ? leg[0] : 0)
      const before = performance.now()
      game.frame()
      drawTime += performance.now() - before
      drawn += 1
      if (wish.stop && step > 60 && wish.stop.includes(game.stat(0))) break
    }
    // A cast is short, so the picture waits for a moment with a lot going on.
    let best = null
    let bestCount = -1
    for (let step = 0; step < (wish.search ?? 1); step += 1) {
      if (step) game.step(0)
      const { shapes, texts } = game.frame()
      let count = 0
      for (let offset = 0; offset < shapes.length; offset += STRIDE) if ([16, 17, 18, 20, 21, 23, 24].includes(shapes[offset])) count += (shapes[offset] === 16 || shapes[offset] === 21 ? 1 : 6) * (shapes[offset] === wish.seek ? 40 : 1)
      // Looks for a figure near the middle of the picture.
      if (wish.figure) for (let offset = 0; offset < shapes.length; offset += STRIDE) if (shapes[offset] === 7 && Math.floor(shapes[offset + 4]) === wish.figure && Math.abs(shapes[offset + 1] - 480) < 280 && Math.abs(shapes[offset + 2] - 290) < 130) count += 1000
      if (count <= bestCount || (wish.minute !== undefined && game.stat(0) !== 1)) continue
      bestCount = count
      best = { shapes, texts }
    }
    best ??= game.frame()
    clock += 2000
    renderer.draw(best.shapes, best.texts, clock)
    renderer.finish()
    return { phase: game.stat(0), minutes: +(game.stat(1) / 60).toFixed(2), level: game.stat(2), enemies: game.stat(3), health: +game.stat(6).toFixed(2), entries: best.shapes.length / STRIDE, frameMs: +(drawTime / Math.max(drawn, 1)).toFixed(3) }
  }
  window.shotsReady = true
}
