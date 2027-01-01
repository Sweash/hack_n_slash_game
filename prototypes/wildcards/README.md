# Wildcard prototypes

Ten small playable games that each cross two worlds that do not belong together. They are throwaway code to find a crazy idea and are not part of the game.

Open `index.html` in a browser. No build and no server needed.

| File | Content |
| --- | --- |
| `kit.js` | Shared helpers: input, sound effects, drawing, base class of a game |
| `games/*.js` | One game per file with its own rules, view, texts and auto mode |
| `host.js`, `style.css` | Page, buttons, touch controls, ending |
| `shots/` | Preview pictures, made with `tools/probe.mjs` |
| `tools/probe.mjs` | Lets the auto mode play every game and prints how the runs develop |
| `tools/check.mjs` | Uses the page with keyboard, mouse and touch |
