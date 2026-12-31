"""Verify the standalone and installed skill share one portable workflow."""

from pathlib import Path
import re
import tempfile
import unittest
import zipfile

from package_skill import NAME, SOURCE, export


class PackageTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.directory = Path(temp.name)
        export(self.directory)

    def test_single_skill_root_and_complete_local_links(self):
        with zipfile.ZipFile(self.directory / (NAME + ".zip")) as archive:
            self.assertIsNone(archive.testzip())
            self.assertTrue(all(path.startswith(NAME + "/") for path in archive.namelist()))
            self.assertEqual(len(archive.namelist()), 6)
            archive.extractall(self.directory)
        root = self.directory / NAME
        self.assertEqual((root / "SKILL.md").read_bytes(), (SOURCE / "SKILL.md").read_bytes())
        for doc in root.rglob("*.md"):
            for target in re.findall(r"\]\(([^)]+)\)", doc.read_text(encoding="utf-8")):
                if not target.startswith("https://"):
                    self.assertTrue((doc.parent / target).is_file(), target)

    def test_prompt_is_shared_and_has_no_local_dependencies(self):
        prompt = (self.directory / (NAME + ".txt")).read_text(encoding="utf-8")
        self.assertIn(prompt, (SOURCE / "SKILL.md").read_text(encoding="utf-8"))
        self.assertTrue(prompt.startswith("# Game from Chat"))
        self.assertLess(len(prompt), 8000)
        for text in ("https://github.com/Sweash", "GitHub plugin", "Never research excluded games",
                     "one to three favorites", "Blood programming language", "sound effects and no music",
                     "every agent", "text-only chat"):
            self.assertIn(text, prompt)
        for path in ("references/", "scripts/", "$game-from-chat", "<skill-dir>"):
            self.assertNotIn(path, prompt)


if __name__ == "__main__":
    unittest.main()
