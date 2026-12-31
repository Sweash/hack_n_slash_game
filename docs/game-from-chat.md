# Game from Chat

Build an original game from the games discussed in your conversation. The English workflow is shared across coding agents and ordinary chat interfaces.

## Choose a format

**Use the ZIP** if your app supports Agent Skills. Extract it into the directory shown below, keeping the `game-from-chat/` folder intact. For Claude's skill upload, use the ZIP directly.

| App | Where to put the skill | How to start |
| --- | --- | --- |
| [Codex](https://developers.openai.com/codex/skills/) | Project `.agents/skills/` | Type `$game-from-chat` |
| [Claude Code](https://code.claude.com/docs/en/skills) | Project `.claude/skills/` | Type `/game-from-chat` |
| [Claude.ai](https://support.claude.com/en/articles/12512198-how-to-create-custom-skills) | Upload the ZIP as a custom skill and enable it where supported. Code execution must be available. | Ask Claude to use Game from Chat |
| [Google Antigravity](https://antigravity.google/docs/skills/) | Project `.agents/skills/` | Type `/game-from-chat` |
| [Gemini CLI](https://github.com/google-gemini/gemini-cli/blob/main/docs/cli/skills.md) | Trusted project `.agents/skills/` or `.gemini/skills/` | Run `/skills reload` and ask for Game from Chat |
| [Google AI Studio Managed Agents](https://aistudio.google.com/docs/custom-agents) | Include `/workspace/.agents/skills/game-from-chat/` in the agent environment before the session | Ask for Game from Chat |

For instance, Claude Code should see `.claude/skills/game-from-chat/SKILL.md`. This repository already has the project location shared by Codex and Gemini CLI. Reopen the project if the host scans for skills only at startup.

**Use the text file** for [Gemini Gems](https://support.google.com/gemini/answer/15235603?hl=en), [AI Studio Playground](https://aistudio.google.com/docs/ai-studio-quickstart), Claude project instructions or other chat apps. Paste the contents of `game-from-chat.txt` into the instructions or the conversation. It includes the full core workflow and has no file dependencies. In any host, start in the conversation containing your references.

> Use Game from Chat to create an original game from our discussion. Show me the reference list first.

## What happens next

The assistant lists the games it can see and asks what to add, remove or avoid. You may name one to three favorites. An empty list and a short description are also fine. If you switch apps, carry over the relevant titles or a summary. Chat history and permissions stay with the original app.

The assistant researches approved games, genres and related titles. It uses only your statements about excluded games. It checks tooling and target support, prefers Blood where viable, and develops an original game with sound effects, volume and mute controls, and no music. It uses agents when available and checks the finished build. A chat without tools can deliver source and a test plan, with unverified steps clearly identified.

## GitHub account

Game projects use [Sweash](https://github.com/Sweash). The skill first checks the existing GitHub connection in the current app. When your checkout identifies the intended game repository, no additional repository choice is needed. Otherwise, give the repository name under Sweash. The skill leaves repository creation and visibility unchanged unless authorized.

Each agent and the coordinator publish every completed step separately. The workflow verifies the remote commit ID and keeps blocked changes pending. Installing the skill never publishes a game, edits your Git author or moves credentials between providers. The local Git helper requires its own authorized Git transport.

## Source and verification

- [Portable skill](../.agents/skills/game-from-chat/SKILL.md)
- [Research and playtesting](../.agents/skills/game-from-chat/references/playbook.md)
- [GitHub procedure](../.agents/skills/game-from-chat/references/github.md)
- [Read-only preflight](../.agents/skills/game-from-chat/scripts/preflight.py)
- [Optional Git push helper](../.agents/skills/game-from-chat/scripts/push_step.py)

From the repository root, use Python 3 and Git to test and export the skill into a directory of your choice.

```sh
python3 -B -m unittest discover -s tests -v
python3 package_skill.py ../exports
```

The tests use disposable local Git repositories with network protocols disabled. They check account and destination rules, private inventory, branch protection, ordered pushes, retries, integration history and both export formats. The ZIP contains the skill folder only. The optional Codex UI metadata is separate from the shared instructions.
