from __future__ import annotations

import io
import json
from datetime import date
from email.message import Message

import pytest

from pydle_local.adapters.api import PydleApiError, PydlePuzzleApi


class FakeResponse:
    def __init__(self, payload: dict[str, object], content_type: str = "application/json") -> None:
        self._buffer = io.BytesIO(json.dumps(payload).encode("utf-8"))
        self.headers = Message()
        self.headers["Content-Type"] = content_type

    def __enter__(self) -> "FakeResponse":
        return self

    def __exit__(self, exc_type, exc, tb) -> None:
        self._buffer.close()

    def read(self, size: int = -1) -> bytes:
        return self._buffer.read(size)


def test_fetch_parses_live_payload_shape(monkeypatch: pytest.MonkeyPatch) -> None:
    payload = {
        "date": "2026-07-19",
        "game": 146,
        "name": "Creeper",
        "puzzle": [[[" ", "green"]]],
    }

    def fake_urlopen(request, timeout):
        assert "date=2026-07-19" in request.full_url
        assert timeout == 10.0
        return FakeResponse(payload)

    monkeypatch.setattr("pydle_local.adapters.api.urlopen", fake_urlopen)
    api = PydlePuzzleApi()

    puzzle = api.fetch(date(2026, 7, 19))

    assert puzzle.game == 146
    assert puzzle.name == "Creeper"
    assert puzzle.date.isoformat() == "2026-07-19"
    assert puzzle.puzzle == [[(" ", "green")]]


def test_fetch_rejects_non_json_response(monkeypatch: pytest.MonkeyPatch) -> None:
    def fake_urlopen(request, timeout):
        return FakeResponse({"ok": True}, content_type="text/html")

    monkeypatch.setattr("pydle_local.adapters.api.urlopen", fake_urlopen)
    api = PydlePuzzleApi()

    with pytest.raises(PydleApiError):
        api.fetch(date(2026, 7, 19))

