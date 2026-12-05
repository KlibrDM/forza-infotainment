"""Car list and feature list parsing, SQLite import rules, record validation and the car service."""

import asyncio
import json
import logging
import sqlite3
from pathlib import Path

import pytest

from forza_infotainment.storage.car_features import CarFeaturesError, parse_car_features
from forza_infotainment.storage.car_list import CarListError, parse_car_list, split_year
from forza_infotainment.storage.database import SCHEMA_VERSION, Database
from forza_infotainment.storage.stats import (
    STAT_COLUMNS,
    StatsError,
    StatsQuery,
    parse_rating,
    parse_stats_query,
    parse_stats_update,
)
from forza_infotainment.storage.service import BUNDLED_CAR_FEATURES, BUNDLED_CAR_LIST, CarService

# ------------------------------------------------------------------ car list


def test_parse_inverts_and_validates_entries():
    raw = json.dumps(
        {
            "2012 Nissan GT-R": "2002",
            "  1969   Toyota 2000 GT ": "247",  # whitespace is normalised
            "Int ordinal": 12,
            "Duplicate": "2002",
            "Zero": "0",
            "Negative": "-5",
            "Not a number": "abc",
            "Bool": True,
            "Control\x07char": "9",
            "x" * 200: "10",
        }
    )
    parsed = parse_car_list(raw)
    assert parsed.cars == {2002: "2012 Nissan GT-R", 247: "1969 Toyota 2000 GT", 12: "Int ordinal"}
    assert parsed.duplicates == [2002]
    assert parsed.skipped == 6


@pytest.mark.parametrize("raw", [b"not json", b"[1, 2]", b'"text"', b"\xff\xfe"])
def test_parse_rejects_wrong_shapes(raw):
    with pytest.raises(CarListError):
        parse_car_list(raw)


def test_parse_rejects_lists_that_are_too_small():
    with pytest.raises(CarListError, match="only 1 valid"):
        parse_car_list('{"Car": "1"}', min_entries=300)


def test_split_year():
    assert split_year("1969 Toyota 2000 GT") == 1969
    assert split_year("NUL_CAR_00") is None
    assert split_year("2000 GT") == 2000
    assert split_year("12345 Car") is None


def test_bundled_list_is_valid():
    parsed = parse_car_list(BUNDLED_CAR_LIST.read_bytes(), min_entries=300)
    assert parsed.cars[2002] == "2012 Nissan GT-R"
    assert (BUNDLED_CAR_LIST.parent / "fh6_car_ordinals.LICENSE.txt").is_file()


# -------------------------------------------------------------- car features


def test_bundled_features_are_valid_and_name_known_cars():
    features = parse_car_features(BUNDLED_CAR_FEATURES.read_bytes())
    assert features[3823] == "convertible"  # 2022 Mazda MX-5 RF
    assert features[3629] == "track"  # 2021 Toyota GR Yaris
    assert features[3827] == "drift"  # 2023 Hyundai Ioniq 5 N
    known = parse_car_list(BUNDLED_CAR_LIST.read_bytes()).cars
    assert set(features) <= set(known)


def test_parse_car_features():
    assert parse_car_features('{"3823": "convertible", " 3629 ": "track", "3827": "drift"}') == {
        3823: "convertible",
        3629: "track",
        3827: "drift",
    }
    assert parse_car_features(b"\xef\xbb\xbf{}") == {}  # BOM, empty list


@pytest.mark.parametrize(
    "raw",
    [
        "not json",
        '["3823"]',
        '{"abc": "convertible"}',
        '{"0": "convertible"}',
        '{"-5": "track"}',
        '{"3823": "roof"}',
        '{"3823": true}',
        '{"3823": "Convertible"}',
        '{"3823": "convertible", "03823": "track"}',
    ],
)
def test_parse_car_features_rejects_bad_files(raw):
    with pytest.raises(CarFeaturesError):
        parse_car_features(raw)


# ------------------------------------------------------------------ database


@pytest.fixture
def db(tmp_path: Path):
    database = Database(tmp_path / "data.db")
    database.open()
    yield database
    database.close()


def test_import_never_deletes_and_bundled_never_overrides_remote(db: Database):
    r = db.import_cars({1: "Car A", 2: "Car B"}, "bundled")
    assert (r.added, r.renamed, r.total) == (2, 0, 2)

    # A download renames car 2, drops car 1 and adds car 3.
    r = db.import_cars({2: "Car B (fixed)", 3: "Car C"}, "remote")
    assert (r.added, r.renamed, r.delisted, r.total) == (1, 1, 1, 3)
    assert db.car_names() == {1: "Car A", 2: "Car B (fixed)", 3: "Car C"}

    # An older bundled list (new app release) must not undo the download's correction,
    # but still adds cars the download did not have.
    r = db.import_cars({2: "Car B", 4: "Car D"}, "bundled")
    assert (r.added, r.renamed) == (1, 0)
    assert db.get_car(2) == ("Car B (fixed)", None)
    assert db.get_car(4) == ("Car D", None)


def test_bundled_update_renames_bundled_rows(db: Database):
    db.import_cars({1: "Old name"}, "bundled")
    r = db.import_cars({1: "2020 New name"}, "bundled")
    assert r.renamed == 1
    assert db.get_car(1) == ("2020 New name", 2020)


def test_stats_are_stored_exactly_as_sent(db: Database):
    first = db.save_stats(7, 800, {"top_speed_mps": 50.0})
    assert first.values["top_speed_mps"] == 50.0 and first.created_at == first.updated_at
    assert first.rating == 800
    # Records not sent are NULL ("not recorded yet").
    assert {c: v for c, v in first.values.items() if c != "top_speed_mps"} == dict.fromkeys(STAT_COLUMNS[1:])
    # The web app owns the record logic: a lower value replaces a higher one.
    second = db.save_stats(7, 800, {"top_speed_mps": 40.0})
    assert second.values["top_speed_mps"] == 40.0 and second.created_at == first.created_at
    # Partial updates keep the other records; None clears one.
    third = db.save_stats(7, 800, {"zero_hundred_time": 3.2, "quarter_mile_time": 11.0})
    assert third.values["top_speed_mps"] == 40.0 and third.values["zero_hundred_time"] == 3.2
    fourth = db.save_stats(7, 800, {"top_speed_mps": None})
    assert fourth.values["top_speed_mps"] is None and fourth.values["quarter_mile_time"] == 11.0
    assert db.get_stats(7, 800) == fourth
    assert db.get_stats(8, 800) is None
    with pytest.raises(ValueError, match="unknown"):
        db.save_stats(7, 800, {"top_speed_mps; DROP TABLE cars": 1.0})


def test_stats_are_kept_per_rating(db: Database):
    db.save_stats(7, 800, {"top_speed_mps": 50.0})
    db.save_stats(7, 650, {"top_speed_mps": 40.0})
    db.save_stats(8, 800, {"top_speed_mps": 30.0})
    assert db.get_stats(7, 800).values["top_speed_mps"] == 50.0
    assert db.get_stats(7, 650).values["top_speed_mps"] == 40.0
    assert db.get_stats(7, 900) is None
    assert [(r.ordinal, r.rating) for r in db.car_stats(7)] == [(7, 650), (7, 800)]  # lowest rating first
    assert db.car_stats(9) == []
    assert len(db.list_stats()) == 3


def test_every_write_is_logged(db: Database, caplog: pytest.LogCaptureFixture):
    caplog.set_level(logging.INFO, logger="forza_infotainment.storage.database")
    db.import_cars({2002: "2012 Nissan GT-R"}, "bundled")
    db.set_meta("remote_etag", "x" * 200)
    db.save_stats(2002, 850, {"top_speed_mps": 50.0})
    db.save_stats(2002, 850, {"top_speed_mps": 60.0})
    db.save_stats(7, 500, {"top_speed_mps": 10.0})
    db.save_stats(7, 500, {"zero_sixty_time": 2.456, "top_speed_mps": None})
    lines = [r.getMessage() for r in caplog.records]
    assert all(line.startswith("DB write: ") for line in lines)
    assert lines[0] == "DB write: cars <- bundled list of 1: 1 added, 0 renamed, 0 delisted, 1 total"
    assert lines[1].startswith("DB write: meta remote_etag = xxx") and lines[1].endswith("...") and len(lines[1]) < 120
    assert lines[2:] == [
        'DB write: stats #2002 "2012 Nissan GT-R" PI 850 from web app: top speed 180.0 km/h (first record)',
        'DB write: stats #2002 "2012 Nissan GT-R" PI 850 from web app: top speed 216.0 km/h (was 180.0 km/h)',
        "DB write: stats #7 PI 500 from web app: top speed 36.0 km/h (first record)",
        "DB write: stats #7 PI 500 from web app: top speed none (was 36.0 km/h), zero sixty time 2.46 s",
    ]


def test_schema_matches_stat_fields(db: Database):
    columns = [row[1] for row in db.conn.execute("PRAGMA table_info(car_stats)")]
    assert columns == ["ordinal", "rating", *STAT_COLUMNS, "created_at", "updated_at"]
    primary_key = [row[1] for row in sorted(db.conn.execute("PRAGMA table_info(car_stats)"), key=lambda r: r[5]) if row[5]]
    assert primary_key == ["ordinal", "rating"]


def test_stats_table_has_a_rating_index(db: Database):
    indexes = {row[1]: row for row in db.conn.execute("PRAGMA index_list(car_stats)")}
    assert "car_stats_rating" in indexes
    columns = [row[2] for row in db.conn.execute("PRAGMA index_info(car_stats_rating)")]
    assert columns == ["rating"]


def test_car_features_are_replaced_and_logged(db: Database, caplog: pytest.LogCaptureFixture):
    caplog.set_level(logging.INFO, logger="forza_infotainment.storage.database")
    db.replace_car_features({1: "convertible", 2: "track"})
    db.replace_car_features({2: "convertible", 3: "drift"})
    assert db.car_feature(1) is None
    assert db.car_feature(2) == "convertible"
    assert db.car_feature(3) == "drift"
    lines = [r.getMessage() for r in caplog.records if r.getMessage().startswith("DB write: car_features")]
    assert lines == [
        "DB write: car_features <- bundled list of 2 (1 convertible, 1 track, 0 drift): 2 added, 0 changed, 0 removed",
        "DB write: car_features <- bundled list of 2 (1 convertible, 0 track, 1 drift): 1 added, 1 changed, 1 removed",
    ]


def test_v3_car_features_are_migrated_to_accept_drift(tmp_path: Path):
    from forza_infotainment.storage.database import _MIGRATIONS

    path = tmp_path / "data.db"
    conn = sqlite3.connect(path)
    steps = " ".join(_MIGRATIONS[v] for v in (1, 2, 3))
    conn.executescript(f"BEGIN; {steps} PRAGMA user_version = 3; COMMIT;")
    conn.execute("INSERT INTO car_features (ordinal, type) VALUES (3823, 'convertible')")
    conn.commit()
    with pytest.raises(sqlite3.IntegrityError):  # v3 refused new types
        conn.execute("INSERT INTO car_features (ordinal, type) VALUES (3827, 'drift')")
    conn.close()

    database = Database(path)
    database.open()
    assert database.conn.execute("PRAGMA user_version").fetchone()[0] == SCHEMA_VERSION
    assert database.car_feature(3823) == "convertible"
    database.replace_car_features({3823: "convertible", 3827: "drift"})
    assert database.car_feature(3827) == "drift"
    database.close()


def test_v1_database_is_migrated_and_keeps_its_records(tmp_path: Path):
    from forza_infotainment.storage.database import _MIGRATIONS

    path = tmp_path / "data.db"
    conn = sqlite3.connect(path)
    conn.executescript(f"BEGIN; {_MIGRATIONS[1]} PRAGMA user_version = 1; COMMIT;")
    conn.execute(
        "INSERT INTO car_stats (ordinal, rating, top_speed_mps, created_at, updated_at) VALUES (7, 800, 50, 'x', 'x')"
    )
    conn.commit()
    conn.close()
    database = Database(path)
    database.open()
    assert database.conn.execute("PRAGMA user_version").fetchone()[0] == SCHEMA_VERSION
    assert database.get_stats(7, 800).values["top_speed_mps"] == 50.0
    database.close()


def _seed_table(db: Database) -> None:
    db.import_cars({1: "Alpha", 2: "bravo", 3: "Charlie"}, "bundled")
    db.save_stats(1, 350, {"top_speed_mps": 40.0, "zero_sixty_time": 6.0})  # D
    db.save_stats(1, 650, {"top_speed_mps": 60.0})  # A
    db.save_stats(2, 750, {"top_speed_mps": 70.0, "zero_sixty_time": 3.0})  # S1
    db.save_stats(3, 999, {"zero_sixty_time": 2.0})  # X, no top speed
    db.save_stats(4, 920, {"top_speed_mps": 90.0})  # R, ordinal not in the list


def _keys(page) -> list[tuple[int, int]]:
    return [(row.ordinal, row.rating) for row, _ in page.rows]


def test_query_stats_defaults_to_highest_rating_first(db: Database):
    _seed_table(db)
    page = db.query_stats(StatsQuery())
    assert page.total == 5 and page.page == 1
    assert _keys(page) == [(3, 999), (4, 920), (2, 750), (1, 650), (1, 350)]
    assert [name for _, name in page.rows] == ["Charlie", None, "bravo", "Alpha", "Alpha"]


def test_query_stats_filters_by_class_and_car(db: Database):
    _seed_table(db)
    assert _keys(db.query_stats(StatsQuery(classes=("D", "S1")))) == [(2, 750), (1, 350)]
    assert _keys(db.query_stats(StatsQuery(classes=("X",)))) == [(3, 999)]
    assert db.query_stats(StatsQuery(classes=("C", "B"))).total == 0
    assert _keys(db.query_stats(StatsQuery(ordinal=1))) == [(1, 650), (1, 350)]
    assert _keys(db.query_stats(StatsQuery(ordinal=1, classes=("A",)))) == [(1, 650)]
    assert db.query_stats(StatsQuery(ordinal=99)).total == 0


def test_query_stats_sorts_with_empty_values_last(db: Database):
    _seed_table(db)
    by_speed = db.query_stats(StatsQuery(sort="topSpeedMps", descending=True))
    assert _keys(by_speed) == [(4, 920), (2, 750), (1, 650), (1, 350), (3, 999)]
    by_speed_asc = db.query_stats(StatsQuery(sort="topSpeedMps", descending=False))
    assert _keys(by_speed_asc) == [(1, 350), (1, 650), (2, 750), (4, 920), (3, 999)]
    by_time = db.query_stats(StatsQuery(sort="zeroSixtyTime", descending=False))
    assert _keys(by_time)[:3] == [(3, 999), (2, 750), (1, 350)]
    by_name = db.query_stats(StatsQuery(sort="name", descending=False))  # case-insensitive, unknown last
    assert _keys(by_name) == [(1, 650), (1, 350), (2, 750), (3, 999), (4, 920)]
    assert _keys(db.query_stats(StatsQuery(sort="rating", descending=False)))[0] == (1, 350)


def test_query_stats_pages(db: Database):
    _seed_table(db)
    first = db.query_stats(StatsQuery(page=1, page_size=2))
    second = db.query_stats(StatsQuery(page=2, page_size=2))
    third = db.query_stats(StatsQuery(page=3, page_size=2))
    assert _keys(first) + _keys(second) + _keys(third) == _keys(db.query_stats(StatsQuery()))
    assert third.total == 5 and len(third.rows) == 1
    beyond = db.query_stats(StatsQuery(page=40, page_size=2))
    assert beyond.page == 3 and _keys(beyond) == _keys(third)  # clamped to the last page
    empty = db.query_stats(StatsQuery(classes=("C",), page=5))
    assert empty.page == 1 and empty.rows == [] and empty.total == 0


def test_stats_cars_lists_cars_with_records(db: Database):
    _seed_table(db)
    assert db.stats_cars() == [(1, "Alpha", 2), (2, "bravo", 1), (3, "Charlie", 1), (4, None, 1)]


def test_parse_stats_query():
    assert parse_stats_query({}) == StatsQuery()
    query = parse_stats_query(
        {"classes": "s1, a,,A", "ordinal": "2002", "sort": "quarterMileTime", "order": "asc", "page": "3", "pageSize": "50"}
    )
    assert query == StatsQuery(
        classes=("S1", "A"), ordinal=2002, sort="quarterMileTime", descending=False, page=3, page_size=50
    )
    assert parse_stats_query({"classes": "", "ordinal": ""}) == StatsQuery()


@pytest.mark.parametrize(
    "params",
    [
        {"classes": "Z"},
        {"classes": "S3"},
        {"sort": "top_speed_mps"},
        {"sort": "rating; DROP TABLE cars"},
        {"order": "up"},
        {"page": "0"},
        {"page": "-1"},
        {"page": "1.5"},
        {"pageSize": "101"},
        {"pageSize": "0"},
        {"ordinal": "0"},
        {"ordinal": "abc"},
        {"ordinal": "99999999999"},
    ],
)
def test_parse_stats_query_rejects_bad_params(params):
    with pytest.raises(StatsError):
        parse_stats_query(params)


def test_reopen_keeps_data_and_schema(tmp_path: Path):
    path = tmp_path / "data.db"
    first = Database(path)
    first.open()
    first.import_cars({1: "Car"}, "bundled")
    first.close()
    second = Database(path)
    second.open()
    assert second.car_names() == {1: "Car"}
    assert second.conn.execute("PRAGMA user_version").fetchone()[0] == SCHEMA_VERSION
    second.close()


def test_corrupt_file_is_moved_aside(tmp_path: Path):
    path = tmp_path / "data.db"
    path.write_bytes(b"this is not a sqlite database" * 100)
    database = Database(path)
    database.open()
    assert database.car_names() == {}
    database.close()
    assert len(list(tmp_path.glob("data.db.corrupt-*"))) == 1


def test_newer_schema_is_left_alone(tmp_path: Path):
    path = tmp_path / "data.db"
    conn = sqlite3.connect(path)
    conn.execute("PRAGMA user_version = 99")
    conn.close()
    with pytest.raises(sqlite3.OperationalError, match="newer"):
        Database(path).open()
    assert path.exists()


# ------------------------------------------------------------------ record validation


def test_parse_stats_update_accepts_known_records():
    assert parse_stats_update({"topSpeedMps": 70}) == {"top_speed_mps": 70.0}
    assert parse_stats_update({"topSpeedMps": 0.0}) == {"top_speed_mps": 0.0}
    assert parse_stats_update(
        {
            "zeroSixtyTime": 2.4,
            "zeroHundredTime": 2.5,
            "quarterMileTime": 9.8,
            "quarterMileSpeedMps": 68.1,
            "topSpeedMps": None,  # clears the record
        }
    ) == {
        "zero_sixty_time": 2.4,
        "zero_hundred_time": 2.5,
        "quarter_mile_time": 9.8,
        "quarter_mile_speed_mps": 68.1,
        "top_speed_mps": None,
    }


@pytest.mark.parametrize(
    "body",
    [
        {},
        [],
        "70",
        None,
        {"topSpeed": 70},  # typo: unknown record
        {"topSpeedMps": "70"},
        {"topSpeedMps": True},
        {"topSpeedMps": float("nan")},
        {"topSpeedMps": -1},
        {"topSpeedMps": 500},  # ~1800 km/h: a glitch, not a record
        {"zeroSixtyTime": 0},  # a time must be positive
        {"quarterMileTime": 500, "quarterMileSpeedMps": 500},
        {"quarterMileTime": 11.2},  # tied records must be sent together
        {"quarterMileSpeedMps": 60.0},
        {"rating": 800},  # the rating is part of the URL, not a record
        {"top_speed_mps": 70},  # column name instead of the JSON key
    ],
)
def test_parse_stats_update_rejects_bad_bodies(body):
    with pytest.raises(StatsError):
        parse_stats_update(body)


def test_parse_rating():
    assert parse_rating("0") == 0
    assert parse_rating("850") == 850
    assert parse_rating("1000") == 1000
    for bad in ("", "-1", "1001", "8.5", "abc", "\u0663", "00001"):
        with pytest.raises(StatsError):
            parse_rating(bad)


# ------------------------------------------------------------------ service


def bundled_file(tmp_path: Path, cars: dict[str, str]) -> Path:
    path = tmp_path / "bundled.json"
    path.write_text(json.dumps(cars), encoding="utf-8")
    return path


def big_list(extra: dict[str, str] | None = None) -> dict[str, str]:
    cars = {f"2020 Car {i}": str(i) for i in range(1, 401)}
    cars.update(extra or {})
    return cars


class FakeFetch:
    def __init__(self, responses: list[tuple[int, bytes, str | None]]) -> None:
        self.responses = responses
        self.calls: list[tuple[str, str | None]] = []

    async def __call__(self, url: str, etag: str | None):
        self.calls.append((url, etag))
        return self.responses.pop(0)


def features_file(tmp_path: Path, features: dict[str, str]) -> Path:
    path = tmp_path / "features.json"
    path.write_text(json.dumps(features), encoding="utf-8")
    return path


def make_service(tmp_path: Path, fetch=None, bundled: Path | None = None, features: Path | None = None) -> CarService:
    return CarService(
        tmp_path / "data.db",
        "https://example.invalid/cars.json",
        auto_update=lambda: False,
        bundled_list=bundled or bundled_file(tmp_path, {"2012 Nissan GT-R": "2002"}),
        bundled_features=features or features_file(tmp_path, {"2002": "convertible"}),
        fetch=fetch or FakeFetch([]),
        startup_delay=3600,
    )


def test_service_imports_bundled_once_and_stores_stats(tmp_path: Path):
    async def go():
        service = make_service(tmp_path)
        await service.start()
        assert service.available and service.names == {2002: "2012 Nissan GT-R"}
        assert service.list_source == "bundled"

        saved = await service.save_stats(2002, 850, {"top_speed_mps": 70.0})
        assert saved["topSpeedMps"] == 70.0 and saved["createdAt"] == saved["updatedAt"]
        assert saved["rating"] == 850
        lower = await service.save_stats(2002, 700, {"top_speed_mps": 60.0})
        info = await service.car_info(2002)
        assert info["name"] == "2012 Nissan GT-R" and info["year"] == 2012 and info["known"]
        assert info["stats"] == [lower, saved]
        await service.save_stats(4242, 500, {"top_speed_mps": 10.0})  # not in the list yet
        unknown = await service.car_info(4242)
        assert unknown["known"] is False and unknown["name"] is None
        assert unknown["stats"][0]["topSpeedMps"] == 10.0
        assert (await service.car_info(1))["stats"] == []
        stats = await service.list_stats()
        assert sorted((s["ordinal"], s["rating"]) for s in stats) == [(2002, 700), (2002, 850), (4242, 500)]
        await service.stop()

        # Restart: data persists, the unchanged bundled list is not re-imported.
        again = make_service(tmp_path, bundled=tmp_path / "bundled.json")
        await again.start()
        assert (await again.car_info(2002))["stats"][1]["topSpeedMps"] == 70.0
        assert (await again.list_cars()) == [{"ordinal": 2002, "name": "2012 Nissan GT-R", "year": 2012}]
        await again.stop()

    asyncio.run(go())


def test_service_imports_features_only_when_the_file_changes(tmp_path: Path, caplog: pytest.LogCaptureFixture):
    caplog.set_level(logging.INFO, logger="forza_infotainment.storage.database")

    def imports() -> int:
        return sum(1 for r in caplog.records if r.getMessage().startswith("DB write: car_features"))

    async def restart(features: Path) -> CarService:
        service = make_service(tmp_path, bundled=tmp_path / "bundled.json", features=features)
        await service.start()
        return service

    async def go():
        bundled_file(tmp_path, {"2012 Nissan GT-R": "2002"})
        service = await restart(features_file(tmp_path, {"2002": "convertible", "4242": "track"}))
        assert (await service.car_info(2002))["toggle"] == "convertible"
        assert (await service.car_info(4242))["toggle"] == "track"  # not in the car list: still answered
        assert (await service.car_info(1))["toggle"] is None
        await service.stop()
        assert imports() == 1

        # Unchanged file: not imported again.
        service = await restart(tmp_path / "features.json")
        await service.stop()
        assert imports() == 1

        # Changed file: the table follows it, entries removed from the file included.
        service = await restart(features_file(tmp_path, {"2002": "track"}))
        assert (await service.car_info(2002))["toggle"] == "track"
        assert (await service.car_info(4242))["toggle"] is None
        await service.stop()
        assert imports() == 2

        # A broken file is refused and the last good list is kept; so is a missing one.
        (tmp_path / "features.json").write_text('{"2002": "roof"}', encoding="utf-8")
        service = await restart(tmp_path / "features.json")
        assert (await service.car_info(2002))["toggle"] == "track"
        await service.stop()
        service = await restart(tmp_path / "missing.json")
        assert (await service.car_info(2002))["toggle"] == "track"
        await service.stop()
        assert imports() == 2

    asyncio.run(go())


def test_service_refresh_updates_and_uses_etag(tmp_path: Path):
    body = json.dumps(big_list({"2026 Brand New": "9001"})).encode()
    fetch = FakeFetch([(200, body, '"v1"'), (304, b"", '"v1"'), (200, body, '"v2"')])

    async def go():
        service = make_service(tmp_path, fetch)
        await service.start()
        first = await service.refresh()
        assert first.status == "updated" and first.added == 401
        assert service.names[9001] == "2026 Brand New"
        assert service.list_source == "remote" and service.checked_at

        second = await service.refresh()
        assert second.status == "unchanged"
        assert fetch.calls[1][1] == '"v1"'  # sent If-None-Match

        third = await service.refresh()  # new ETag, same bytes -> nothing to import
        assert third.status == "unchanged"
        await service.stop()

    asyncio.run(go())


@pytest.mark.parametrize(
    "response",
    [
        (200, b'{"Only": "1"}', None),  # truncated / vandalised list
        (200, b"<html>oops</html>", None),
        (404, b"", None),
    ],
)
def test_service_refresh_failures_keep_the_current_list(tmp_path: Path, response):
    async def go():
        service = make_service(tmp_path, FakeFetch([response]))
        await service.start()
        result = await service.refresh()
        assert result.status == "failed"
        assert service.names == {2002: "2012 Nissan GT-R"}
        assert service.error.startswith("Car list update failed")
        await service.stop()

    asyncio.run(go())


def test_service_network_error_is_reported_not_raised(tmp_path: Path):
    async def broken_fetch(url, etag):
        raise OSError("network unreachable")

    async def go():
        service = make_service(tmp_path, broken_fetch)
        await service.start()
        result = await service.refresh()
        assert result.status == "failed" and "unreachable" in result.message
        await service.stop()

    asyncio.run(go())


def test_service_without_a_usable_database_stays_disabled(tmp_path: Path):
    blocker = tmp_path / "data.db"
    blocker.mkdir()  # a directory where the file should be

    async def go():
        service = make_service(tmp_path)
        await service.start()
        assert not service.available and service.error
        assert (await service.refresh()).status == "failed"
        await service.stop()

    asyncio.run(go())
