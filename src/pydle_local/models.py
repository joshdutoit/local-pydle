from __future__ import annotations

from dataclasses import asdict, dataclass, field
from datetime import date
from typing import Any

GridCell = tuple[str, str]
GridRow = list[GridCell]
PuzzleGrid = list[GridRow]


def _serialize_grid(grid: PuzzleGrid) -> list[list[list[str]]]:
    return [[[char, color] for char, color in row] for row in grid]


def _deserialize_grid(grid: list[list[list[str]]]) -> PuzzleGrid:
    return [[(char, color) for char, color in row] for row in grid]


@dataclass(slots=True)
class DailyPuzzle:
    date: date
    game: int
    name: str
    puzzle: PuzzleGrid

    @classmethod
    def from_api_payload(cls, payload: dict[str, Any]) -> "DailyPuzzle":
        return cls(
            date=date.fromisoformat(payload["date"]),
            game=int(payload["game"]),
            name=str(payload["name"]),
            puzzle=_deserialize_grid(payload["puzzle"]),
        )

    def to_dict(self) -> dict[str, Any]:
        return {
            "date": self.date.isoformat(),
            "game": self.game,
            "name": self.name,
            "puzzle": _serialize_grid(self.puzzle),
        }


@dataclass(slots=True)
class GuessRecord:
    day_key: str
    code: str
    output: PuzzleGrid
    raw_output: str
    solved: bool
    success: bool
    attempt: int
    lines_used: int
    game: int

    @classmethod
    def from_dict(cls, payload: dict[str, Any]) -> "GuessRecord":
        return cls(
            day_key=str(payload["day_key"]),
            code=str(payload["code"]),
            output=_deserialize_grid(payload["output"]),
            raw_output=str(payload["raw_output"]),
            solved=bool(payload["solved"]),
            success=bool(payload["success"]),
            attempt=int(payload["attempt"]),
            lines_used=int(payload["lines_used"]),
            game=int(payload["game"]),
        )

    def to_dict(self) -> dict[str, Any]:
        return {
            "day_key": self.day_key,
            "code": self.code,
            "output": _serialize_grid(self.output),
            "raw_output": self.raw_output,
            "solved": self.solved,
            "success": self.success,
            "attempt": self.attempt,
            "lines_used": self.lines_used,
            "game": self.game,
        }


@dataclass(slots=True)
class PuzzleStats:
    streak: int = 0
    max_streak: int = 0
    total_played: int = 0
    total_solved: int = 0
    lines: list[int] = field(default_factory=lambda: [0] * 10)
    last_game: int = 0
    win_rate: int = 0

    @classmethod
    def from_dict(cls, payload: dict[str, Any]) -> "PuzzleStats":
        data = asdict(cls())
        data.update(payload)
        lines = list(data["lines"])
        if len(lines) < 10:
            lines.extend([0] * (10 - len(lines)))
        return cls(
            streak=int(data["streak"]),
            max_streak=int(data["max_streak"]),
            total_played=int(data["total_played"]),
            total_solved=int(data["total_solved"]),
            lines=[int(value) for value in lines[:10]],
            last_game=int(data["last_game"]),
            win_rate=int(data["win_rate"]),
        )

    def register_solve(self, guess: GuessRecord) -> None:
        self.total_played += 1
        self.total_solved += 1
        if 0 <= guess.lines_used < len(self.lines):
            self.lines[guess.lines_used] += 1
        if self.last_game == guess.game - 1:
            self.streak += 1
        else:
            self.streak = 1
        self.max_streak = max(self.max_streak, self.streak)
        self.last_game = guess.game
        self.win_rate = round((self.total_solved / self.total_played) * 100)

    def to_dict(self) -> dict[str, Any]:
        return {
            "streak": self.streak,
            "max_streak": self.max_streak,
            "total_played": self.total_played,
            "total_solved": self.total_solved,
            "lines": self.lines,
            "last_game": self.last_game,
            "win_rate": self.win_rate,
        }

