from __future__ import annotations

from .terminal_palette import ANSI_RESET, BG_COLORS, FG_COLORS
from pydle_local.models import DailyPuzzle, PuzzleGrid


class TerminalRenderer:
    def render_game(
        self,
        puzzle: DailyPuzzle,
        guess: PuzzleGrid,
        solved: bool,
        raw_output: str,
    ) -> str:
        lines = [
            f"Pydle #{puzzle.game} - {puzzle.name} ({puzzle.date.isoformat()})",
            "",
            "Target:",
            self.render_grid(puzzle.puzzle),
            "",
            "Your Output:",
            self.render_grid(guess),
            "",
            f"Status: {'SOLVED' if solved else 'NOT SOLVED'}",
        ]
        if raw_output:
            lines.extend(["", "Console:", raw_output])
        return "\n".join(lines)

    def render_grid(self, grid: PuzzleGrid) -> str:
        return "\n".join(self._render_row(row) for row in grid)

    def _render_row(self, row: list[tuple[str, str]]) -> str:
        rendered = []
        for char, color in row:
            fg = FG_COLORS.get(color, "")
            bg = BG_COLORS.get(color, "")
            glyph = char if char else " "
            rendered.append(f"{bg}{fg} {glyph} {ANSI_RESET}")
        return "".join(rendered)

