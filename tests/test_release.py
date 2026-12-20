import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

from release import ReleaseError, current_version, find_versions, next_version, replace_versions  # noqa: E402

PACKAGE_LOCK = """{
  "name": "forza-infotainment-web",
  "version": "1.2.3",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "forza-infotainment-web",
      "version": "1.2.3",
      "license": "MIT",
      "dependencies": {
        "left-pad": "^1.0.0"
      }
    },
    "node_modules/left-pad": {
      "version": "1.0.0"
    }
  }
}
"""


def test_the_repository_versions_agree():
    # CI runs this on every change, so a hand edit that misses a file fails early.
    assert current_version()


def test_next_version_bumps():
    assert next_version("1.2.3", "patch") == "1.2.4"
    assert next_version("1.2.3", "minor") == "1.3.0"
    assert next_version("1.2.3", "major") == "2.0.0"
    assert next_version("1.2.3", "1.10.0") == "1.10.0"


@pytest.mark.parametrize("bump", ["1.2.3", "1.2.2", "0.9.9", "1.3", "v1.3.0", "1.3.0-beta", "huge"])
def test_next_version_rejects_old_or_malformed(bump):
    with pytest.raises(ReleaseError):
        next_version("1.2.3", bump)


def test_replace_versions_in_the_lockfile_leaves_dependencies_alone():
    updated = replace_versions("web/package-lock.json", PACKAGE_LOCK, "1.3.0")
    data = json.loads(updated)
    assert data["version"] == "1.3.0"
    assert data["packages"][""]["version"] == "1.3.0"
    assert data["packages"]["node_modules/left-pad"]["version"] == "1.0.0"
    assert updated.replace("1.3.0", "1.2.3") == PACKAGE_LOCK


def test_replace_versions_in_python_files():
    pyproject = '[project]\nname = "x"\nversion = "1.2.3"\n\n[tool.x]\ntarget-version = "3.10"\n'
    assert 'version = "2.0.0"\n' in replace_versions("pyproject.toml", pyproject, "2.0.0")
    assert 'target-version = "3.10"' in replace_versions("pyproject.toml", pyproject, "2.0.0")
    init = '"""Doc."""\n\n__version__ = "1.2.3"\n'
    assert replace_versions("forza_infotainment/__init__.py", init, "1.2.4").endswith('__version__ = "1.2.4"\n')


def test_a_missing_or_doubled_version_is_an_error():
    with pytest.raises(ReleaseError):
        find_versions("forza_infotainment/__init__.py", "nothing here\n")
    with pytest.raises(ReleaseError):
        find_versions("pyproject.toml", 'version = "1.0.0"\nversion = "1.0.0"\n')
