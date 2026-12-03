"""Refresh the car list bundled with the app from the community gist.

    .venv\\Scripts\\python tools\\update_car_list.py

Downloads the FH6 car ordinal list (and its license), validates it with the same rules
the app uses for downloads, and writes it to ``forza_infotainment/data/``. Run it before
a release and commit the result. The app imports the bundled file on startup whenever
it changes.
"""

from __future__ import annotations

import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from forza_infotainment.config import DEFAULT_CAR_LIST_URL  # noqa: E402
from forza_infotainment.storage.car_list import MAX_BYTES, MIN_REMOTE_ENTRIES, CarListError, parse_car_list  # noqa: E402

DATA_DIR = ROOT / "forza_infotainment" / "data"
LIST_FILE = DATA_DIR / "fh6_car_ordinals.json"
LICENSE_FILE = DATA_DIR / "fh6_car_ordinals.LICENSE.txt"
LICENSE_URL = "https://gist.githubusercontent.com/HDR/0659d1717bc61504bf83750628963f4f/raw/license.txt"


def download(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": "ForzaInfotainment-tools"})
    with urllib.request.urlopen(request, timeout=30) as resp:  # noqa: S310 - fixed https URLs
        body = resp.read(MAX_BYTES + 1)
    if len(body) > MAX_BYTES:
        raise CarListError("download is too large")
    return body


def main() -> int:
    try:
        body = download(DEFAULT_CAR_LIST_URL)
        parsed = parse_car_list(body, MIN_REMOTE_ENTRIES)
        license_text = download(LICENSE_URL).decode("utf-8")
    except (OSError, CarListError, UnicodeDecodeError) as exc:
        print(f"Update failed: {exc}", file=sys.stderr)
        return 1
    if "MIT License" not in license_text:
        print("Update failed: the license file no longer looks like MIT; check it by hand.", file=sys.stderr)
        return 1

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    old = parse_car_list(LIST_FILE.read_bytes()).cars if LIST_FILE.exists() else {}
    # Keep the upstream bytes so the file diffs cleanly against the gist.
    LIST_FILE.write_bytes(body)
    LICENSE_FILE.write_text(license_text.replace("\r\n", "\n"), encoding="utf-8", newline="\n")

    added = sorted(set(parsed.cars) - set(old))
    renamed = sorted(o for o in parsed.cars if o in old and old[o] != parsed.cars[o])
    print(f"{len(parsed.cars)} cars ({len(added)} new, {len(renamed)} renamed, {parsed.skipped} skipped entries)")
    for ordinal in added:
        print(f"  + {ordinal:>5}  {parsed.cars[ordinal]}")
    for ordinal in renamed:
        print(f"  ~ {ordinal:>5}  {old[ordinal]}  ->  {parsed.cars[ordinal]}")
    if parsed.duplicates:
        print(f"  ! ordinals listed under more than one name (first name kept): {sorted(set(parsed.duplicates))}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
