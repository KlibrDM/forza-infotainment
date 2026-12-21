import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))

from make_road_network import encode_road, main  # noqa: E402


def test_encode_road_stores_the_first_point_then_differences():
    assert encode_road([10.0, 20.0, 12.5, 20.0, 12.5, 17.0], scale=2) == [20, 40, 5, 0, 0, -6]


def test_encode_road_drops_points_that_round_onto_the_previous_one():
    assert encode_road([0.0, 0.0, 0.1, 0.1, 4.0, 0.0], scale=1) == [0, 0, 4, 0]


def test_encode_road_drops_roads_with_fewer_than_two_points():
    assert encode_road([1.0, 1.0, 1.1, 1.0], scale=1) is None


def test_encode_road_rejects_an_odd_number_of_values():
    with pytest.raises(ValueError):
        encode_road([1.0, 2.0, 3.0], scale=1)


def test_main_writes_the_road_file(tmp_path: Path):
    source = tmp_path / "roads-pixels.json"
    source.write_text(json.dumps([[0, 0, 10, 0], [5, 5, 5.2, 5.2]]), encoding="utf-8")
    out = tmp_path / "out" / "roads.json"

    assert main([str(source), str(out), "--map-id", "test-map", "--width", "100", "--height", "50"]) == 0

    data = json.loads(out.read_text(encoding="utf-8"))
    assert data == {
        "version": 1,
        "mapId": "test-map",
        "width": 100,
        "height": 50,
        "scale": 2,
        "roads": [[0, 0, 20, 0]],
    }
