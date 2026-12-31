"""Exercise checkpoint publication against disposable local Git repositories."""

from contextlib import redirect_stdout
from io import StringIO
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] /
                       ".agents/skills/game-from-chat/scripts"))
import push_step


REPO = "Sweash/repo"
BRANCH = "game/example/agent"
URL = "https://github.com/Sweash/repo.git"


def git(*args):
    return subprocess.check_output(["git", *args], text=True).strip()


class CheckpointTests(unittest.TestCase):
    def setUp(self):
        env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
        env.update(GIT_ALLOW_PROTOCOL="file", GIT_CONFIG_GLOBAL=os.devnull,
                   GIT_CONFIG_NOSYSTEM="1", GIT_TERMINAL_PROMPT="0")
        sandbox = patch.dict(os.environ, env, clear=True)
        sandbox.start()
        self.addCleanup(sandbox.stop)
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.addCleanup(os.chdir, Path.cwd())
        os.chdir(temp.name)
        git("init", "--bare", "-q", "-b", "main", "remote.git")
        git("init", "-q", "-b", "main", "work")
        os.chdir("work")
        git("config", "user.name", "Test Agent")
        git("config", "user.email", "agent@example.invalid")
        git("remote", "add", "origin", "../remote.git")
        self.base = self.commit("Base")
        git("push", "-q", "origin", "main")
        git("switch", "-q", "-c", BRANCH)

    def commit(self, label):
        git("commit", "-q", "--allow-empty", "-m", label)
        return git("rev-parse", "HEAD")

    def publish(self, commit, branch=BRANCH):
        with patch.object(push_step, "check_destination"):
            push_step.publish(REPO, branch, commit)

    def remote_tip(self, branch=BRANCH):
        return git("--git-dir=../remote.git", "rev-parse", "refs/heads/" + branch)

    def test_create_retry_and_advance(self):
        first = self.commit("First step")
        self.publish(first)
        self.assertEqual(self.remote_tip(), first)
        self.publish(first)
        self.assertEqual(self.remote_tip(), first)
        second = self.commit("Second step")
        self.publish(second)
        self.assertEqual(self.remote_tip(), second)

    def test_cli_canonicalizes_both_forms_and_preserves_git_identity(self):
        for value in ("My.Game-1", "sWeAsH/My.Game-1"):
            step = self.commit(value)
            output = StringIO()
            with patch.object(sys, "argv", ["push_step.py", value, BRANCH, step]), \
                    patch.object(push_step, "check_destination") as check, redirect_stdout(output):
                push_step.main()
            check.assert_called_once_with("Sweash/My.Game-1")
            self.assertIn(f"https://github.com/Sweash/My.Game-1/commit/{step}", output.getvalue())
            self.assertEqual(self.remote_tip(), step)
        self.assertEqual(git("config", "user.name"), "Test Agent")
        self.assertEqual(git("config", "user.email"), "agent@example.invalid")

    def test_cannot_skip_a_step(self):
        first = self.commit("Published")
        self.publish(first)
        pending = self.commit("Pending")
        latest = self.commit("Too soon")
        with self.assertRaises(RuntimeError):
            self.publish(latest)
        self.assertEqual(self.remote_tip(), first)
        self.publish(pending)
        self.publish(latest)
        self.assertEqual(self.remote_tip(), latest)

    def test_wrong_branch_or_unrelated_commit(self):
        step = self.commit("Checkpoint")
        with self.assertRaises(RuntimeError):
            self.publish(step, "game/example/other")
        unrelated = git("commit-tree", "HEAD^{tree}", "-m", "Unrelated")
        with self.assertRaises(RuntimeError):
            self.publish(unrelated)
        heads = git("--git-dir=../remote.git", "branch", "--format=%(refname:short)")
        self.assertEqual(heads, "main")

    def test_two_agents_and_coordinator_preserve_history(self):
        integration = "game/example/integration"
        second_branch = "game/example/audio"
        first = self.commit("First agent")
        self.publish(first)
        git("switch", "-q", "-c", second_branch, self.base)
        second = self.commit("Audio agent")
        git("switch", "-q", "-c", integration, self.base)
        git("merge", "-q", "--no-ff", "-m", "Review gameplay", first)
        self.publish(git("rev-parse", "HEAD"), integration)
        git("merge", "-q", "--no-ff", "-m", "Review effects", second)
        merged = git("rev-parse", "HEAD")
        with self.assertRaises(RuntimeError):
            self.publish(merged, integration)
        git("switch", "-q", second_branch)
        self.publish(second, second_branch)
        git("switch", "-q", integration)
        self.publish(merged, integration)
        self.assertEqual(self.remote_tip(integration), merged)
        for sha in [first, second]:
            git("--git-dir=../remote.git", "merge-base", "--is-ancestor", sha, merged)

    def test_empty_remote_first_publication(self):
        git("init", "--bare", "-q", "-b", BRANCH, "../empty.git")
        git("remote", "set-url", "origin", "../empty.git")
        self.publish(self.base)
        self.publish(self.base)
        self.assertEqual(git("--git-dir=../empty.git", "rev-parse", "HEAD"), self.base)
        with self.assertRaises(RuntimeError):
            self.publish(self.commit("New default is protected"))

    def test_mirror_rejected(self):
        git("remote", "set-url", "origin", URL)
        git("config", "remote.origin.mirror", "true")
        with self.assertRaises(RuntimeError):
            push_step.check_destination(REPO)

    def test_primary_branch_is_protected(self):
        git("switch", "-q", "main")
        with self.assertRaises(RuntimeError):
            self.publish(self.commit("Unsafe"), "main")
        self.assertEqual(self.remote_tip("main"), self.base)

    def test_default_branch_is_protected_even_with_game_prefix(self):
        first = self.commit("Initial")
        self.publish(first)
        git("--git-dir=../remote.git", "symbolic-ref", "HEAD", "refs/heads/" + BRANCH)
        with self.assertRaises(RuntimeError):
            self.publish(self.commit("Unsafe"))
        self.assertEqual(self.remote_tip(), first)

    def test_reject_ambiguous_or_malformed_repository_names(self):
        for name in ("", "sweash", "Sweash/", "https://github.com/Sweash", URL,
                     ".", "..", "Sweash/..", "Sweash//repo", "repo/", "repo.git",
                     "repo\n", "repo?key", "repo#main", "repo name", "repo%2fother",
                     "Sweash/repo/subdir", "ſweash/repo", "x" * 101):
            with self.subTest(name=name), self.assertRaises(RuntimeError):
                push_step.canonical_repo(name)
        self.assertEqual(push_step.canonical_repo("Sweash/Sweash"), "Sweash/Sweash")

    def test_matching_foreign_owner_is_still_prohibited(self):
        git("remote", "set-url", "origin", "https://github.com/other/repo.git")
        with self.assertRaises(RuntimeError):
            push_step.check_destination("other/repo")

    def test_destination_must_be_the_requested_github_repository(self):
        for url in (URL, "git@github.com:SWEASH/Repo.git", "ssh://git@github.com/sweash/repo"):
            git("remote", "set-url", "origin", url)
            push_step.check_destination(REPO)
            push_step.check_destination("RePo")
        for url in ("https://github.com/Sweash", "https://github.com/other/repo.git",
                    "https://github.com/Sweash/other.git", URL + "\n",
                    "https://user@github.com/Sweash/repo.git",
                    "https://github.com.invalid/Sweash/repo.git"):
            with self.subTest(url=url), self.assertRaises(RuntimeError):
                git("remote", "set-url", "origin", url)
                push_step.check_destination(REPO)

    def test_reject_multiple_fetch_urls(self):
        git("remote", "set-url", "origin", URL)
        git("config", "--add", "remote.origin.url", URL)
        git("config", "remote.origin.pushurl", URL)
        with self.assertRaises(RuntimeError):
            push_step.check_destination(REPO)

    def test_reject_mismatched_and_multiple_push_urls(self):
        git("remote", "set-url", "origin", URL)
        git("config", "remote.origin.pushurl", "https://github.com/other/repo.git")
        with self.assertRaises(RuntimeError):
            push_step.check_destination(REPO)
        git("config", "remote.origin.pushurl", URL)
        git("config", "--add", "remote.origin.pushurl", "git@github.com:Sweash/repo.git")
        with self.assertRaises(RuntimeError):
            push_step.check_destination(REPO)


if __name__ == "__main__":
    unittest.main()
