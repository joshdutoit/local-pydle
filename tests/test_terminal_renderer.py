from __future__ import annotations

from datetime import date

from pydle_local.models import DailyPuzzle
from pydle_local.renderers import TerminalRenderer


def test_terminal_renderer_includes_status_and_titles() -> None:
    renderer = TerminalRenderer()
    puzzle = DailyPuzzle(
        date=date(2026, 7, 19),
        game=146,
        name="Creeper",
        puzzle=[[(" ", "green") for _ in range(5)] for _ in range(5)],
    )

    rendered = renderer.render_game(
        puzzle=puzzle,
        guess=[[("X", "black") for _ in range(5)] for _ in range(5)],
        solved=False,
        raw_output="trace",
    )

    assert "Pydle #146 - Creeper (2026-07-19)" in rendered
    assert "Target:" in rendered
    assert "Your Output:" in rendered
    assert "Status: NOT SOLVED" in rendered
    assert "Console:\ntrace" in rendered
