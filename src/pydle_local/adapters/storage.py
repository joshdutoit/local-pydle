from __future__ import annotations

import json
from pathlib import Path

from pydle_local.models import GuessRecord, PuzzleStats


class JsonFileStore:
    def __init__(self, root: Path | str = ".pydle-data") -> None:
        self._root = Path(root)
        self._sessions_dir = self._root / "sessions"
        self._stats_path = self._root / "stats.json"
        self._sessions_dir.mkdir(parents=True, exist_ok=True)

    def load_latest_guess(self, day_key: str) -> GuessRecord | None:
        path = self._session_path(day_key)
        if not path.exists():
            return None
        payload = json.loads(path.read_text(encoding="utf-8"))
        return GuessRecord.from_dict(payload)

    def save_latest_guess(self, guess: GuessRecord) -> None:
        path = self._session_path(guess.day_key)
        path.write_text(
            json.dumps(guess.to_dict(), indent=2),
            encoding="utf-8",
        )

    def load_stats(self) -> PuzzleStats:
        if not self._stats_path.exists():
            return PuzzleStats()
        payload = json.loads(self._stats_path.read_text(encoding="utf-8"))
        return PuzzleStats.from_dict(payload)

    def save_stats(self, stats: PuzzleStats) -> None:
        self._stats_path.write_text(
            json.dumps(stats.to_dict(), indent=2),
            encoding="utf-8",
        )

    def _session_path(self, day_key: str) -> Path:
        return self._sessions_dir / f"{day_key}.json"

