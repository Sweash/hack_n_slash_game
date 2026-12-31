# hack_n_slash_game

An original hack and slash game. The game itself is still in the design phase.

## Layout

| Path | Content |
| --- | --- |
| `game/` | Game source, assets and game tests (added with the first prototype) |
| `docs/` | Documentation, see the [Game from Chat guide](docs/game-from-chat.md) |
| `.agents/skills/game-from-chat/` | The skill that drives the development workflow (single source) |
| `.claude/skills/game-from-chat/` | Entry point that refers to the skill above |
| `tests/` | Tests for the skill scripts |
| `package_skill.py` | Exports the skill as ZIP and text file |

## Test and export the skill

Requires Python 3 and Git.

```sh
python3 -B -m unittest discover -s tests -v
python3 package_skill.py exports
```

`exports/` is ignored by Git.
