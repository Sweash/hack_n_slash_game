#!/usr/bin/env python3
"""Publish one reviewed game checkpoint to an explicitly selected Sweash repository."""

import argparse
import os
import re
import subprocess


def git(*args):
    try:
        result = subprocess.run(
            ["git", *args], stdin=subprocess.DEVNULL, capture_output=True,
            env=dict(os.environ, GIT_TERMINAL_PROMPT="0", GIT_NO_REPLACE_OBJECTS="1"),
            timeout=120, check=True,
        )
    except (OSError, subprocess.SubprocessError) as error:
        # Remote diagnostics and URLs can contain credentials.
        raise RuntimeError(f"Git {args[0]} failed. Check access and the remote tip.") from error
    # Keep any extra line breaks so malformed or multiple URLs cannot look singular.
    output = result.stdout.decode("utf-8", "replace")
    return output[:-1] if output.endswith("\n") else output


def canonical_repo(repo):
    """Require a repository name and pin its owner without changing Git identity."""
    match = re.fullmatch(r"(?:Sweash/)?([a-z0-9_.-]{1,100})", repo, re.ASCII | re.I)
    if not match or repo.lower() == "sweash":
        raise RuntimeError("Specify REPO or Sweash/REPO. An account or URL is insufficient.")
    name = match.group(1)
    if name in (".", "..") or name.lower().endswith(".git"):
        raise RuntimeError("Use the repository name without a path or .git suffix.")
    return "Sweash/" + name


def check_destination(repo):
    """Check all fetch and push URLs locally before contacting a remote."""
    repo = canonical_repo(repo)
    allowed = {
        prefix + repo.lower() + suffix
        for prefix in ("https://github.com/", "git@github.com:", "ssh://git@github.com/")
        for suffix in ("", ".git", "/", ".git/")
    }
    for flags in ([], ["--push"]):
        url = git("remote", "get-url", "--all", *flags, "origin")
        if not url.isascii() or url.lower() not in allowed:
            raise RuntimeError("Expected one matching Sweash GitHub URL for origin, without credentials.")
    if git("config", "--type=bool", "--default=false", "--get", "remote.origin.mirror") != "false":
        raise RuntimeError("Mirror pushes are prohibited.")


def remote_state():
    lines = git("ls-remote", "--symref", "origin", "HEAD", "refs/heads/*").splitlines()
    heads = {}
    default = None
    for line in lines:
        value, name = line.split("\t", 1)
        if name == "HEAD" and value.startswith("ref: "):
            default = value[5:]
        if name.startswith("refs/heads/"):
            heads[name] = value
    return heads, default


def publish(repo, branch, commit):
    check_destination(repo)
    if not branch.startswith(("game/", "codex/game/")) or git("branch", "--show-current") != branch:
        raise RuntimeError("Check out the specified game/ or codex/game/ branch first.")
    if not re.fullmatch(r"[a-f0-9]{40}|[a-f0-9]{64}", commit):
        raise RuntimeError("Use the full commit ID.")
    if commit != git("rev-parse", "HEAD"):
        git("merge-base", "--is-ancestor", commit, "HEAD")
        if commit not in git("rev-list", "--first-parent", "HEAD").splitlines():
            raise RuntimeError("The step must be on the current branch's first-parent history.")
    ref = "refs/heads/" + branch
    heads, default = remote_state()
    tip = heads.get(ref)
    if tip == commit:
        return
    if ref == default:
        raise RuntimeError("Refusing to publish to the default branch.")
    parents = git("rev-list", "--parents", "-1", commit).split()[1:]
    if tip:
        if not parents or parents[0] != tip:
            raise RuntimeError("Remote tip differs from the step's parent. Check earlier steps or divergence.")
    elif (parents and parents[0] not in heads.values()) or (not parents and heads):
        raise RuntimeError("Start a new branch at a published tip, or use the reviewed manual procedure.")
    if any(parent not in heads.values() for parent in parents[1:]):
        raise RuntimeError("Publish agent branches before integrating them.")
    try:
        git("push", "--no-follow-tags", "--recurse-submodules=no", "origin", f"{commit}:{ref}")
    except RuntimeError:
        # A connection can fail after the server has already accepted the update.
        if remote_state()[0].get(ref) != commit:
            raise
        return
    if remote_state()[0].get(ref) != commit:
        raise RuntimeError("Remote verification failed. Keep this checkpoint pending.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repo", metavar="REPO", help="Repository name or Sweash/REPO")
    parser.add_argument("branch", metavar="game/RUN/AGENT")
    parser.add_argument("commit", metavar="FULL_COMMIT_ID")
    args = parser.parse_args()
    try:
        repo = canonical_repo(args.repo)
        publish(repo, args.branch, args.commit)
    except RuntimeError as error:
        parser.exit(1, f"Unverified: {error}\n")
    print(f"Verified {args.branch} at https://github.com/{repo}/commit/{args.commit}")


if __name__ == "__main__":
    main()
