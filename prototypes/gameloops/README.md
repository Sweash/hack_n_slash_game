# Gameloop prototypes

Ten small playable sketches for the core loop of OVERDUE. They are throwaway code to compare ideas and are not part of the game.

Open `index.html` in a browser. No build and no server needed.

| File | Content |
| --- | --- |
| `core.js` | Shared field: hero, crowd, weapons, drops, effects, drawing |
| `loops/*.js` | One loop per file: rules, texts and the steering of the auto mode |
| `host.js`, `style.css` | Page, input, status line, dialogs |
| `assets/` | Figures, icons and fonts of the game, picked by `tools/pack.py` |
| `tools/probe.mjs` | Lets the auto mode play every loop and prints how the runs develop |
| `tools/check.mjs` | Uses the page with keyboard, mouse and touch |
