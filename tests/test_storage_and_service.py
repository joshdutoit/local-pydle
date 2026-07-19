from __future__ import annotations

from datetime import date

from pydle_local.adapters.storage import JsonFileStore
from pydle_local.models import DailyPuzzle
from pydle_local.services import PydleGameService


class StaticPuzzleSource:
    def __init__(self, puzzle: DailyPuzzle) -> None:
        self._puzzle = puzzle

    def fetch(self, for_date: date) -> DailyPuzzle:
        assert for_date == self._puzzle.date
        return self._puzzle


class SpyReporter:
    def __init__(self) -> None:
        self.calls: list[tuple[str, str, int]] = []

    def report_attempt(self, code: str, day_key: str, attempt: int) -> None:
        self.calls.append((code, day_key, attempt))


def test_json_file_store_round_trips_guess_and_stats(tmp_path) -> None:
    store = JsonFileStore(tmp_path / "data")
    puzzle = DailyPuzzle(
        date=date(2026, 7, 19),
        game=146,
        name="Creeper",
        puzzle=[[(" ", "green")]],
    )
    service = PydleGameService(
        puzzle_source=StaticPuzzleSource(puzzle),
        session_store=store,
        stats_store=store,
    )

    guess = service.submit_guess(
        puzzle=puzzle,
        code='pydle(0, 0, "", "green")',
        output=[[(" ", "green")]],
        raw_output="ok",
        success=True,
        lines_used=1,
    )

    loaded = store.load_latest_guess("2026-07-19")
    stats = store.load_stats()

    assert loaded is not None
    assert loaded.to_dict() == guess.to_dict()
    assert stats.total_solved == 1
    assert stats.total_played == 1
    assert stats.streak == 1
    assert stats.lines[1] == 1


def test_service_increments_attempts_and_reports_them(tmp_path) -> None:
    store = JsonFileStore(tmp_path / "data")
    reporter = SpyReporter()
    puzzle = DailyPuzzle(
        date=date(2026, 7, 19),
        game=146,
        name="Creeper",
        puzzle=[[(" ", "green")]],
    )
    service = PydleGameService(
        puzzle_source=StaticPuzzleSource(puzzle),
        session_store=store,
        stats_store=store,
        attempt_reporter=reporter,
    )

    first = service.submit_guess(
        puzzle=puzzle,
        code='pydle(0, 0, "", "black")',
        output=[[(" ", "black")]],
        raw_output="nope",
        success=True,
        lines_used=1,
    )
    second = service.submit_guess(
        puzzle=puzzle,
        code='pydle(0, 0, "", "green")',
        output=[[(" ", "green")]],
        raw_output="ok",
        success=True,
        lines_used=1,
    )

    assert first.attempt == 1
    assert second.attempt == 2
    assert reporter.calls == [
        ('pydle(0, 0, "", "black")', "2026-07-19", 1),
        ('pydle(0, 0, "", "green")', "2026-07-19", 2),
    ]

