# From references to a playable game

## Evidence and design

Research only the agreed positive titles, relevant genres and allowed comparisons. Do this yourself, including when the user gives very little background. Search by the specific quality or decision you want to understand. Check editions and platforms. Skip excluded results without following them. Do not copy their summaries into notes or feed them to another tool.

Keep a concise project record with the following fields. Separate verified observations from hypotheses. Use links to original sources and distinguish the origin of each title.

| Field | What to capture |
| --- | --- |
| Source | User reference, favorite, genre source or discovered comparison, plus URL, edition and date checked |
| Player experience | What the player sees, chooses and learns. Specify timing, trade-offs or recovery when known |
| Relevant evidence | How the mechanic, presentation or genre convention supports that experience |
| Original decision | How the new game creates the desired effect through its own systems and content |
| Check | An observable outcome and a reproducible way to test it |

For example, “I like quick retries” could lead to a single input that reopens a failed route with a new wind pattern. Test that control returns promptly, state resets correctly and the new layout remains solvable. A request to avoid long mandatory sessions could lead to short self-contained routes with progress saved after each one. The user supplies the constraint. No research into the negative example is needed.

Cover what matters for this project. Include the following areas when relevant.

- **Play.** Genre and neighboring genres, camera, movement, input timing, resources, interactions, enemies, puzzle logic, failure, recovery and replay value.
- **Progress.** Goals, run length, difficulty curve, balance, economy, unlocks, checkpoints, progression across sessions and ending conditions.
- **Presentation.** Visual hierarchy, readability, motion, feedback, accessibility, device controls and nonmusical sound effects.
- **Delivery.** Target hardware and platform, performance, networking and persistence needs, dependency maturity, asset licenses, build and distribution constraints.

Identify tensions early. For instance, deliberate planning and quick reactions can coexist in alternating phases. Give favorites extra weight within the user's constraints. If two requirements truly conflict, ask a focused question about the trade-off.

Write a short design brief with the core player decision, its consequences, a distinctive mechanic, an example round, controls, scope and success criteria. Explain why the game has an identity of its own. Translate exclusions into neutral testable requirements without posting private conversation details.

## Build and playtest

1. **Start from a clean build.** Record the dependency versions and exact launch command. Check a fresh installation or clean worktree, missing files, broken links, startup errors, loading and the first actionable screen.
2. **Play the whole loop.** Use actual inputs. Reach a meaningful success, failure and retry, or equivalent sandbox milestones. Check pause, resume, focus changes, restart, transitions and saving where applicable. Verify that restarting does not duplicate listeners, timers or audio.
3. **Challenge the rules.** Test collision edges, input combinations, scoring, invariants, impossible states, exploits, soft locks and difficulty spikes. Use reproducible seeds or input traces where useful. Exercise every user constraint and every favored quality.
4. **Inspect the experience.** Check actual screenshots or frames at target sizes, readability, camera, hit areas, alternate input, accessible feedback, frame pacing and typical hardware limits. Fix clipping and confusing states.
5. **Verify audio.** Trigger representative gameplay and menu effects. Confirm playback after the first gesture on restricted platforms, inspect captured output or listen when possible, and test volume, mute, pause and rapid repetition. Check for clipping and overlapping voices. Inspect startup, menu, gameplay, win and loss states plus bundled audio for music. Verify gameplay remains legible in silence. If audio output could not be verified, describe the exact coverage gap.
6. **Package and retest.** Launch the shipped build in a clean location, play through the main loop, check credits and asset paths, rerun regression tests and record the result. Document each issue with reproduction steps, expected behavior, observed behavior and the verified fix.

Keep results concise. For every check, report the environment, action, observed result and pass, fail or untested status. Leave a reproducible test or short report for the next developer.
