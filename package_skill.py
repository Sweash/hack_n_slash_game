"""Export the same English workflow as an Agent Skills ZIP and a standalone prompt."""

from pathlib import Path
import argparse
import zipfile


NAME = "game-from-chat"
SOURCE = Path(__file__).resolve().parent / ".agents" / "skills" / NAME
FILES = ("SKILL.md", "agents/openai.yaml", "references/github.md",
         "references/playbook.md", "scripts/preflight.py", "scripts/push_step.py")


def export(directory):
    source = (SOURCE / "SKILL.md").read_text(encoding="utf-8")
    _, _, body = source.split("---\n", 2)
    workflow, marker, _ = body.partition("\n## Resources for installed skills\n")
    if not marker or not workflow.strip().startswith("# Game from Chat"):
        raise ValueError("Cannot identify the shared workflow")
    directory.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(directory / (NAME + ".zip"), "w", zipfile.ZIP_DEFLATED) as archive:
        for path in FILES:
            archive.write(SOURCE / path, NAME + "/" + path)
    (directory / (NAME + ".txt")).write_text(workflow.strip() + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="Output folder for the ZIP and text files")
    export(parser.parse_args().directory)
