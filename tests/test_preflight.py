"""Verify the offline inventory against isolated workspaces."""

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


SCRIPT = Path(__file__).resolve().parents[1] / ".agents/skills/game-from-chat/scripts/preflight.py"


class PreflightTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.cwd = Path(temp.name).resolve()
        self.env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
        self.env.update(GIT_ALLOW_PROTOCOL="", GIT_CONFIG_GLOBAL=os.devnull,
                        GIT_CONFIG_NOSYSTEM="1", GIT_CEILING_DIRECTORIES=str(self.cwd.parent))

    def git(self, *args):
        subprocess.run(["git", *args], cwd=self.cwd, env=self.env, check=True)

    def inventory(self, *args):
        result = subprocess.run([sys.executable, str(SCRIPT), *args], cwd=self.cwd,
                                env=self.env, capture_output=True, text=True, check=True)
        self.assertEqual(result.stderr, "")
        self.assertNotIn("privatefixture", result.stdout.lower())
        self.assertNotIn("sweash", result.stdout.lower())
        self.assertNotIn(str(self.cwd), result.stdout)
        return json.loads(result.stdout)

    def test_outside_repository(self):
        report = self.inventory("git")
        self.assertTrue(report["on_path"]["git"])
        self.assertFalse(report["git"]["inside_worktree"])
        self.assertEqual(list(self.cwd.iterdir()), [])

    def test_missing_tools(self):
        self.env["PATH"] = str(self.cwd)
        report = self.inventory("absent-compiler")
        self.assertIsNone(report["git"])
        self.assertFalse(any(report["on_path"].values()))
        self.assertIn("absent-compiler", report["on_path"])
        self.assertTrue(report["unverified"])

    def test_origin_requires_one_matching_fetch_and_push_repository(self):
        self.git("init", "-q", "-b", "main")
        fetch = "https://github.com/Sweash/PrivateFixture.git"
        push = "git@github.com:sweash/privatefixture"
        other = "https://github.com/other/privatefixture.git"
        credential = "https://privatefixture@github.com/Sweash/privatefixture.git"
        for source, target, expected in (
            (fetch, push, True),
            (other, other, False),
            (other, push, False),
            (fetch, other, False),
            (fetch, push + "-different", False),
            (credential, push, False),
            (fetch, credential, False),
        ):
            with self.subTest(source=source, target=target):
                self.git("config", "remote.origin.url", source)
                self.git("config", "remote.origin.pushurl", target)
                self.assertIs(self.inventory()["git"]["origin_matches_preferred_owner"], expected)
        self.git("config", "remote.origin.pushurl", push)
        for key, url in (("remote.origin.url", fetch), ("remote.origin.pushurl", push)):
            self.git("config", "--add", key, url)
            self.assertFalse(self.inventory()["git"]["origin_matches_preferred_owner"])
            self.git("config", "--replace-all", key, url)

    def test_private_status_and_no_writes(self):
        self.git("init", "-q", "-b", "privatefixture-branch")
        self.git("config", "user.name", "PrivateFixture")
        self.git("config", "user.email", "privatefixture@example.invalid")
        self.git("remote", "add", "origin",
                 "https://privatefixture:privatefixture@github.com/privatefixture/privatefixture.git")
        self.assertEqual(self.inventory()["git"]["status_excluding_submodules"]["entries"], 0)
        tracked = self.cwd / "privatefixture.txt"
        tracked.write_text("staged")
        self.git("add", tracked.name)
        tracked.write_text("unstaged changes")
        (self.cwd / ".gitattributes").write_text("*.txt filter=check\n")
        self.git("config", "filter.check.clean", "echo unexpected > side-effect && cat")

        def snapshot():
            return {p: (p.stat().st_mtime_ns, p.read_bytes())
                    for p in self.cwd.rglob("*") if p.is_file()}

        before = snapshot()
        info = self.inventory()["git"]
        self.assertEqual(before, snapshot())
        self.assertTrue(info["single_github_origin_push_url"])
        self.assertTrue(info["on_branch"] and info["author_identity"] and info["committer_identity"])
        self.assertFalse(info["has_commit"])
        self.assertEqual(info["status_excluding_submodules"],
                         dict(entries=2, staged=1, unstaged=1, untracked=1, conflicts=0))


if __name__ == "__main__":
    unittest.main()
