from __future__ import annotations

from datetime import date
from typing import Protocol

from .models import DailyPuzzle, GuessRecord, PuzzleStats


class PuzzleSource(Protocol):
    def fetch(self, for_date: date) -> DailyPuzzle:
        """Fetch the puzzle for a specific calendar day."""


class SessionStore(Protocol):
    def load_latest_guess(self, day_key: str) -> GuessRecord | None:
        """Load the latest saved guess for a day, if one exists."""

    def save_latest_guess(self, guess: GuessRecord) -> None:
        """Persist the latest guess for a day."""


class StatsStore(Protocol):
    def load_stats(self) -> PuzzleStats:
        """Load aggregate play statistics."""

    def save_stats(self, stats: PuzzleStats) -> None:
        """Persist aggregate play statistics."""


class AttemptReporter(Protocol):
    def report_attempt(self, code: str, day_key: str, attempt: int) -> None:
        """Optionally report an attempt to an external service."""

