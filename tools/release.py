"""Start a release: bump the version everywhere and open a release pull request.

    .venv\\Scripts\\python tools\\release.py patch      # 1.2.3 -> 1.2.4
    .venv\\Scripts\\python tools\\release.py minor      # 1.2.3 -> 1.3.0
    .venv\\Scripts\\python tools\\release.py major      # 1.2.3 -> 2.0.0
    .venv\\Scripts\\python tools\\release.py 1.4.0      # an exact version
    .venv\\Scripts\\python tools\\release.py --check    # check the versions agree, print it

From an up-to-date, clean ``main`` it refreshes the bundled car list, creates the branch
``release/vX.Y.Z``, writes the new version into every file that holds it (``VERSION_FILES``),
commits, pushes and opens a pull request with the GitHub CLI (``gh``). ``main`` only takes
pull requests, so the version lands through that PR. Once it is merged, the Release workflow
(``.github/workflows/release.yml``) sees a version without a tag, builds the Windows app,
and publishes the GitHub release ``vX.Y.Z`` with the zip attached.

Options: ``--no-car-list`` skips the car list refresh, ``--no-push`` stops after the local
commit (push and open the PR yourself), ``--dry-run`` only prints what would change.
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

VERSION_RE = re.compile(r"^(\d+)\.(\d+)\.(\d+)$")
BUMPS = ("major", "minor", "patch")


class ReleaseError(Exception):
    """A release precondition failed; the message says what to fix."""


# --------------------------------------------------------------------------- version files
# Every file that holds the app version, with one pattern per occurrence. Each pattern must
# match exactly once and captures the version in group "v". Keep CONTRIBUTING.md in step.

VERSION_FILES: dict[str, list[re.Pattern[str]]] = {
    "pyproject.toml": [re.compile(r'^version = "(?P<v>[^"]+)"$', re.M)],
    "forza_infotainment/__init__.py": [re.compile(r'^__version__ = "(?P<v>[^"]+)"$', re.M)],
    "web/package.json": [re.compile(r'^  "version": "(?P<v>[^"]+)"', re.M)],
    # The lockfile repeats the version at the top and under packages[""].
    "web/package-lock.json": [
        re.compile(r'^  "version": "(?P<v>[^"]+)"', re.M),
        re.compile(r'^    "": \{\n(?:      .*\n)*?      "version": "(?P<v>[^"]+)"', re.M),
    ],
}


def parse_version(text: str) -> tuple[int, int, int]:
    match = VERSION_RE.match(text)
    if not match:
        raise ReleaseError(f"{text!r} is not a version like 1.2.3")
    return int(match[1]), int(match[2]), int(match[3])


def next_version(current: str, bump: str) -> str:
    """The version after ``current`` for a bump kind, or ``bump`` itself if it is a version."""
    major, minor, patch = parse_version(current)
    if bump == "major":
        return f"{major + 1}.0.0"
    if bump == "minor":
        return f"{major}.{minor + 1}.0"
    if bump == "patch":
        return f"{major}.{minor}.{patch + 1}"
    if parse_version(bump) <= (major, minor, patch):
        raise ReleaseError(f"{bump} is not newer than the current version {current}")
    return bump


def find_versions(path: str, text: str) -> list[str]:
    found = []
    for pattern in VERSION_FILES[path]:
        matches = list(pattern.finditer(text))
        if len(matches) != 1:
            raise ReleaseError(f"{path}: expected one version for {pattern.pattern!r}, found {len(matches)}")
        found.append(matches[0]["v"])
    return found


def replace_versions(path: str, text: str, version: str) -> str:
    parse_version(version)
    find_versions(path, text)  # every pattern matches exactly once
    for pattern in VERSION_FILES[path]:
        match = pattern.search(text)
        text = text[: match.start("v")] + version + text[match.end("v") :]
    if path.endswith(".json"):
        json.loads(text)  # still valid JSON
    return text


def read(path: str) -> str:
    # Bytes in, bytes out: keeps the files' line endings exactly as they are.
    return (ROOT / path).read_bytes().decode("utf-8")


def current_version() -> str:
    """The version all files agree on; raises if any file disagrees."""
    versions = {path: find_versions(path, read(path)) for path in VERSION_FILES}
    distinct = {v for found in versions.values() for v in found}
    if len(distinct) != 1:
        detail = ", ".join(f"{path}: {'/'.join(found)}" for path, found in versions.items())
        raise ReleaseError(f"the versions disagree ({detail})")
    version = distinct.pop()
    parse_version(version)
    return version


def write_version(version: str) -> None:
    for path in VERSION_FILES:
        (ROOT / path).write_bytes(replace_versions(path, read(path), version).encode("utf-8"))


# --------------------------------------------------------------------------- git / gh


def run(*args: str, capture: bool = True) -> str:
    result = subprocess.run(args, cwd=ROOT, text=True, capture_output=capture)
    if result.returncode != 0:
        detail = (result.stderr or result.stdout or "").strip() if capture else ""
        raise ReleaseError(f"`{' '.join(args)}` failed{': ' + detail if detail else ''}")
    return (result.stdout or "").strip()


def preflight(tag: str) -> None:
    if run("git", "status", "--porcelain"):
        raise ReleaseError("the working tree has changes; commit or stash them first")
    if run("git", "rev-parse", "--abbrev-ref", "HEAD") != "main":
        raise ReleaseError("switch to main first (git switch main)")
    run("git", "fetch", "--tags", "origin", "main")
    if run("git", "rev-parse", "HEAD") != run("git", "rev-parse", "origin/main"):
        raise ReleaseError("main is not the same as origin/main; pull (or push) first")
    if run("git", "tag", "--list", tag) or run("git", "ls-remote", "--tags", "origin", f"refs/tags/{tag}"):
        raise ReleaseError(f"the tag {tag} already exists")
    branch = f"release/{tag}"
    if run("git", "branch", "--list", branch) or run("git", "ls-remote", "--heads", "origin", branch):
        raise ReleaseError(f"the branch {branch} already exists; delete it or pick another version")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Bump the version everywhere and open a release pull request.")
    parser.add_argument("bump", nargs="?", help="major, minor, patch, or an exact version such as 1.4.0")
    parser.add_argument("--check", action="store_true", help="only check that all versions agree and print it")
    parser.add_argument("--no-car-list", action="store_true", help="do not refresh the bundled car list")
    parser.add_argument("--no-push", action="store_true", help="stop after the local commit")
    parser.add_argument("--dry-run", action="store_true", help="print what would change, change nothing")
    args = parser.parse_args(argv)

    try:
        current = current_version()
        if args.check:
            print(current)
            return 0
        if not args.bump:
            parser.error("give major, minor, patch or a version (or --check)")
        version = next_version(current, args.bump)
        tag = f"v{version}"
        print(f"Release {current} -> {version}")
        if args.dry_run:
            for path in VERSION_FILES:
                print(f"  would update {path}")
            print(f"  would create branch release/{tag}, commit, push and open a pull request")
            return 0

        preflight(tag)
        if not args.no_car_list:
            print("Refreshing the bundled car list...")
            run(sys.executable, "tools/update_car_list.py", capture=False)
        run("git", "switch", "-c", f"release/{tag}")
        write_version(version)
        run("git", "add", "--all", "--", *VERSION_FILES, "forza_infotainment/data")
        run("git", "commit", "-m", f"Release {tag}")
        print(f"Committed on release/{tag}.")

        if args.no_push:
            print(f"Next: git push -u origin release/{tag}, then open a pull request into main.")
            return 0
        run("git", "push", "-u", "origin", f"release/{tag}", capture=False)
        if not shutil.which("gh"):
            print("GitHub CLI (gh) not found: open the pull request for this branch on GitHub.")
            return 0
        body = (
            f"Bumps the version to {version}.\n\n"
            "Merging this publishes the GitHub release "
            f"**{tag}**: the Release workflow builds the Windows app and attaches the zip."
        )
        run("gh", "pr", "create", "--base", "main", "--title", f"Release {tag}", "--body", body, capture=False)
        return 0
    except ReleaseError as exc:
        print(f"Release stopped: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
