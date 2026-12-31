#!/usr/bin/env python3
"""Read-only local inventory. Run from the game directory with optional executable names."""

import json
import os
import re
import shutil
import subprocess
import sys


def git(*args):
    """Return bytes on success. Never echo Git output, filenames or diagnostics."""
    env = dict(os.environ, GIT_OPTIONAL_LOCKS="0", GIT_NO_LAZY_FETCH="1",
               GIT_ALLOW_PROTOCOL="", GIT_TERMINAL_PROMPT="0")
    try:
        result = subprocess.run(
            ["git", "-c", "core.fsmonitor=false", *args], env=env, timeout=15,
            stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    return result.stdout if result.returncode == 0 else None


def status_counts():
    # Avoid executing configured filters while Git inspects working files.
    keys = git("config", "--name-only", "--null", "--list")
    if keys is None:
        return None
    overrides = []
    for key in keys.split(b"\0"):
        if re.fullmatch(rb"filter\..*\.(clean|process|required)", key, re.I):
            overrides.extend(["-c", os.fsdecode(key) + "="])
    raw = git(*overrides, "status", "--porcelain=v1", "-z", "--no-renames",
              "--untracked-files=normal", "--ignore-submodules=all")
    if raw is None:
        return None
    codes = [item[:2] for item in raw.split(b"\0") if item]
    ordinary = [code for code in codes if b"U" not in code and code not in (b"AA", b"DD")]
    return {
        "entries": len(codes),
        "staged": sum(code[:1] not in (b" ", b"?") for code in ordinary),
        "unstaged": sum(code[1:] not in (b" ", b"?") for code in ordinary),
        "untracked": codes.count(b"??"),
        "conflicts": len(codes) - len(ordinary),
    }


def preferred_repo(urls):
    """Recognize one credential-free URL for the configured owner, without connecting."""
    match = re.fullmatch(
        rb"(?:https://github\.com/|git@github\.com:|ssh://git@github\.com/)"
        rb"sweash/([a-z0-9._-]+)/?\n?", urls.lower())
    if not match:
        return None
    slug = match[1]
    if slug.endswith(b".git"):
        slug = slug[:-4]
    return slug if slug not in (b"", b".", b"..") else None


def inspect_git():
    info = {"inside_worktree": git("rev-parse", "--is-inside-work-tree") == b"true\n"}
    if not info["inside_worktree"]:
        return info
    origin = git("remote", "get-url", "--push", "--all", "origin") or b""
    fetch = git("remote", "get-url", "--all", "origin") or b""
    push_repo = preferred_repo(origin)
    github = rb"(?:https://(?:[^/@\s]+@)?github\.com(?::443)?/|git@github\.com:|" \
             rb"ssh://git@(?:ssh\.)?github\.com(?::\d+)?/)[^/\s]+/[^/\s]+/?"
    info.update(
        on_branch=bool(git("symbolic-ref", "--quiet", "HEAD")),
        has_commit=bool(git("rev-parse", "--verify", "HEAD")),
        author_identity=bool(git("-c", "user.useConfigOnly=true", "var", "GIT_AUTHOR_IDENT")),
        committer_identity=bool(git("-c", "user.useConfigOnly=true", "var", "GIT_COMMITTER_IDENT")),
        origin_has_push_url=bool(origin),
        single_github_origin_push_url=bool(re.fullmatch(github, origin.rstrip(b"\n"), re.I)),
        origin_matches_preferred_owner=bool(push_repo and push_repo == preferred_repo(fetch)),
        status_excluding_submodules=status_counts(),
    )
    return info


def main(names):
    if any(not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.+-]*", name) for name in names):
        print("Usage: preflight.py [EXE ...] (names only, no paths or flags)", file=sys.stderr)
        return 2
    tools = {name: bool(shutil.which(name)) for name in ("git", "gh", "blood", "bloodc", *names)}
    print(json.dumps({
        "on_path": tools,
        "cwd_writable_estimate": os.access(".", os.W_OK | os.X_OK),
        "git": inspect_git() if tools["git"] else None,
        "unverified": [
            "Cloud, plugins, agents, network and permissions",
            "GitHub plugin account, credentials, repository permissions and provenance",
            "Branch rules, write access and actual push verification",
            "Tool identity, compatibility, target build, input, rendering and audio",
        ],
    }, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
