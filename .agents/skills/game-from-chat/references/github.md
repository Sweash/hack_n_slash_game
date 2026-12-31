# GitHub checkpoints for the game

Use this procedure for the game the user asks you to develop. Installing, testing or editing the skill alone never triggers publication.

## Use the configured GitHub connection

1. Use the existing GitHub plugin, connector or GitHub MCP integration exposed by the current host first. Check the authenticated login without printing credentials. The intended profile is [Sweash](https://github.com/Sweash). Reuse its configured connection. Never assume another host has inherited it. If the login differs, stop publication and report the mismatch.
2. Resolve a user-specified game repository name such as `MyGame` to `Sweash/MyGame`. An explicit game repository URL must have that same owner. Otherwise use the current game checkout only if its fetch and push targets unambiguously identify the same Sweash repository. Never infer a destination from account ownership, recent activity, a repository list or the skill's installation location. If unresolved, ask for the game repository name during intake. A profile URL supplies only an owner.
3. Read back the exact repository's canonical owner and name, visibility, approved base revision, permissions and branch rules. Check project instructions, existing edits and host restrictions. Respect required reviews. Never create a repository or change visibility without authorization. A reported write permission is provisional until the first verified checkpoint.
4. Choose one supported path below. Prefer the configured connector if it can preserve the required history and verify writes. A connector that can only read is useful for verification. If it lacks a required operation, use authorized Git for the same account and repository when available. Check the actual Git transport separately. Never bypass a denied action or transfer credentials between apps.
5. Keep tokens, chat transcripts, private source material, personal paths, excluded titles, build caches and unlicensed assets out of commits. Never ask for pasted secrets. Inspect all outgoing changes, including parent history. Preserve user edits and the configured Git author.

When local Git is available, base work on the approved revision. For an empty destination and a new project, initialize a local project repository and make the first reviewed setup result its root commit. Avoid joining unrelated histories.

## Isolate work

Use a unique run name, for example `game/aurora-03`. Keep the coordinator on `game/aurora-03/integration`. Start each agent in its own worktree and branch at a recorded published commit. In an empty repository publish the coordinator's initial step first. If GitHub promotes that branch to the default, leave it as the base and create a fresh integration branch from it. The following command creates an audio worktree from a clean approved base.

```sh
git worktree add -b game/aurora-03/audio ../aurora-03-audio "$BASE_SHA"
```

Give the agent its worktree path, allowed files, assigned role, step numbers, expected tests and the current constraints. Assign a single writer per branch. Never switch branches underneath another agent. If worktrees are unavailable, separate file ownership and have one coordinator serialize Git operations. Keep distinct commits for each agent even on a shared work branch.

## Publish every tangible step

A step is a reviewable result, such as a toolchain decision, source-backed finding, gameplay rule, asset, test outcome, fix or merge. Capture each as soon as it exists. Avoid batching several results into one final upload. An agent contributing only research or review supplies a short, sanitized report with evidence and conclusions. Never publish internal reasoning, chat logs or a transcript of shell commands.

1. Run the relevant check. Document a failed check honestly and give its fix a separate step. Use a short identifier such as `[audio 003]` in every commit subject. Preserve the configured Git author. Track the role, step, branch, full commit ID, check result and verification status locally outside tracked files.
2. Review exact paths and the intended change. Confirm the prior verified tip and all merge parents. Publish only one step, then read the branch back and compare the full commit ID. A local commit, dry run or success message alone is insufficient.

### Connector with repository write tools

Use the host's available operations by purpose. Never assume a particular plugin name or tool syntax.

- Read the approved base and current work branch tip. For a new branch, start from the approved revision. Recheck the target before each write.
- If working entirely through the connector, build one commit containing just this step's reviewed files and the expected parent. Use an atomic multi-file commit or the Git blob, tree, commit and branch operations. Preserve unaffected files and file modes. Create or advance only the intended work ref without force. Do not silently replace a local commit with a new one that has a different ID.
- Read the exact branch back from GitHub, verify its full SHA against the published commit and check changed paths and parents. Record the verified commit link. If the connector cannot preserve or verify the change, keep it pending or use the authorized Git path.
- Without a shell, keep a separate record of each role, step, reviewed change and verification state. If writes are unavailable, retain a file or patch per step for later publication. Never give a pending change a fictitious SHA.

### Git transport

Check the effective fetch and push URLs, authenticated account and target. Both URLs must point only to the same approved Sweash repository. The optional preflight field `git.origin_matches_preferred_owner` checks URLs locally. It cannot verify authentication, user intent or permissions.

Stage only owned changes, inspect the diff and commit. Isolate mixed user edits first. The following example assumes the entire file belongs to this step.

```sh
git add -- src/effects.ts
git diff --cached --check -- src/effects.ts
git diff --cached -- src/effects.ts
git commit --only -m "[audio 003] Add a short landing impact" -- src/effects.ts
STEP_SHA=$(git rev-parse HEAD)
```

For a standard GitHub.com `origin` and a dedicated `game/` or `codex/game/` branch, this optional helper **performs a real push**. Set `SKILL_DIR` to the installed skill directory, `GAME_REPO` to the verified repository name or `Sweash/NAME`, and `BRANCH` to the current work branch. Omit the URL and `.git` suffix.

```sh
python3 "$SKILL_DIR/scripts/push_step.py" "$GAME_REPO" "$BRANCH" "$STEP_SHA"
```

The helper checks the destination, current branch, commit, prior tip and remote result. It rejects other owners, mirrors, default branch updates, skipped steps and unpublished merge parents. A new branch starts from a current remote branch tip or an empty remote with a root commit. Retrying the current tip is safe. The helper uses Git's existing authentication independently of the plugin.

If a different supported Git interface is required, apply the same destination, parent, branch and content checks. Use one explicit ref without force or tags. Compare the returned ref and full SHA against the intended values.

```sh
git push --no-follow-tags --recurse-submodules=no "$REMOTE" "$STEP_SHA:refs/heads/$BRANCH"
git ls-remote --refs "$REMOTE" "refs/heads/$BRANCH"
```

## Integrate and recover

- The coordinator reviews each agent's changes, integrates in dependency order and preserves individual commits. Use a merge commit for each integration where supported. Verify and push it separately, run the combined tests, then checkpoint the result. Use required pull requests and leave protected branch decisions to the authorized workflow. Where squash is mandatory, retain the verified agent branches and links as evidence.
- If a push fails, read the remote ref first. If it already matches, record success. If it advanced, inspect ancestry and verify whether the exact step is reachable. If a change diverges, coordinate and integrate safely. Never force-push, erase a checkpoint or overwrite somebody else's work.
- If access is missing, report the exact blocker promptly. Keep working locally where possible. Maintain a private ordered queue of branch, role, step, SHA and status, for example in the Git common directory. Keep all commits. After access is restored, replay pending commits in parent order, one push per step, checking each remote result. Follow any applicable recovery or authorization requirements.
- At handoff, check the final remote tips and confirm every expected SHA is reachable from its verified branch or integrated history. Provide branch and commit links grouped by agent, including any pending items. Keep the final status record outside the project history so recording a push never causes an endless chain of new commits.
