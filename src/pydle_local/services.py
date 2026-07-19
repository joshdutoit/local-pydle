from __future__ import annotations

from dataclasses import dataclass
from datetime import date

from .models import DailyPuzzle, GuessRecord, PuzzleGrid, PuzzleStats
from .ports import AttemptReporter, PuzzleSource, SessionStore, StatsStore


@dataclass(slots=True)
class SubmissionResult:
    puzzle: DailyPuzzle
    guess: GuessRecord | None
    stats: PuzzleStats


class PydleGameService:
    def __init__(
        self,
        puzzle_source: PuzzleSource,
        session_store: SessionStore,
        stats_store: StatsStore,
        attempt_reporter: AttemptReporter | None = None,
    ) -> None:
        self._puzzle_source = puzzle_source
        self._session_store = session_store
        self._stats_store = stats_store
        self._attempt_reporter = attempt_reporter

    def get_puzzle(self, for_date: date) -> DailyPuzzle:
        return self._puzzle_source.fetch(for_date)

    def load_state(self, for_date: date) -> SubmissionResult:
        puzzle = self.get_puzzle(for_date)
        guess = self._session_store.load_latest_guess(puzzle.date.isoformat())
        stats = self._stats_store.load_stats()
        return SubmissionResult(puzzle=puzzle, guess=guess, stats=stats)

    def submit_guess(
        self,
        puzzle: DailyPuzzle,
        code: str,
        output: PuzzleGrid,
        raw_output: str,
        success: bool,
        lines_used: int,
    ) -> GuessRecord:
        day_key = puzzle.date.isoformat()
        latest = self._session_store.load_latest_guess(day_key)
        already_solved = latest.solved if latest is not None else False
        attempt = 1 if latest is None else latest.attempt + 1
        guess = GuessRecord(
            day_key=day_key,
            code=code,
            output=output,
            raw_output=raw_output,
            solved=output == puzzle.puzzle,
            success=success,
            attempt=attempt,
            lines_used=lines_used,
            game=puzzle.game,
        )
        if self._attempt_reporter is not None:
            self._attempt_reporter.report_attempt(code=code, day_key=day_key, attempt=attempt)
        self._session_store.save_latest_guess(guess)
        if guess.solved and not already_solved:
            self._register_solve(guess)
        return guess

    def _register_solve(self, guess: GuessRecord) -> None:
        stats = self._stats_store.load_stats()
        stats.register_solve(guess)
        self._stats_store.save_stats(stats)
