from __future__ import annotations

import contextlib
import io
import traceback
from dataclasses import dataclass
from pathlib import Path

from .models import PuzzleGrid

DEFAULT_CELL_CHAR = " "
DEFAULT_CELL_COLOR = "white"
GRID_SIZE = 5
MAX_LINES = 10

ALLOWED_COLORS = {
    "red",
    "orange",
    "yellow",
    "green",
    "blue",
    "purple",
    "brown",
    "black",
    "white",
}


class SolutionExecutionError(RuntimeError):
    """Raised when a solution file is invalid before execution starts."""


@dataclass(slots=True)
class SolutionExecutionResult:
    code: str
    output: PuzzleGrid
    raw_output: str
    success: bool
    lines_used: int


class SolutionExecutor:
    def __init__(self, max_lines: int = MAX_LINES, grid_size: int = GRID_SIZE) -> None:
        self._max_lines = max_lines
        self._grid_size = grid_size

    def run_file(self, path: Path | str) -> SolutionExecutionResult:
        source_path = Path(path)
        code = source_path.read_text(encoding="utf-8")
        return self.run_code(code, source_name=str(source_path))

    def run_code(self, code: str, source_name: str = "<solution>") -> SolutionExecutionResult:
        lines_used = self._count_lines(code)
        if lines_used > self._max_lines:
            raise SolutionExecutionError(
                f"Solution uses {lines_used} non-empty lines; max is {self._max_lines}."
            )

        board = _empty_grid(self._grid_size)
        stdout = io.StringIO()
        stderr = io.StringIO()
        env = self._build_env(board)
        success = True

        try:
            with contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(stderr):
                exec(compile(code, source_name, "exec"), env, env)
        except Exception:
            success = False
            traceback.print_exc(file=stderr)

        output_lines: list[str] = []
        std_out_text = stdout.getvalue().rstrip()
        std_err_text = stderr.getvalue().rstrip()
        if std_out_text:
            output_lines.append(std_out_text)
        if std_err_text:
            output_lines.append(std_err_text)

        return SolutionExecutionResult(
            code=code,
            output=board,
            raw_output="\n".join(output_lines),
            success=success,
            lines_used=lines_used,
        )

    def _build_env(self, board: PuzzleGrid) -> dict[str, object]:
        def pydle(x: int, y: int, char: str = "", color: str = DEFAULT_CELL_COLOR) -> None:
            if not isinstance(x, int) or not isinstance(y, int):
                raise TypeError("x and y must be integers")
            if not 0 <= x < self._grid_size or not 0 <= y < self._grid_size:
                raise ValueError(f"x and y must be between 0 and {self._grid_size - 1}")
            if not isinstance(char, str):
                raise TypeError("char must be a string")
            if not isinstance(color, str):
                raise TypeError("color must be a string")
            normalized = color.lower()
            if normalized not in ALLOWED_COLORS:
                raise ValueError(f"Unsupported color: {color}")
            board[y][x] = (char[:1], normalized)

        return {
            "__builtins__": __builtins__,
            "pydle": pydle,
        }

    @staticmethod
    def _count_lines(code: str) -> int:
        return sum(1 for line in code.splitlines() if line.strip())


def _empty_grid(grid_size: int) -> PuzzleGrid:
    return [
        [(DEFAULT_CELL_CHAR, DEFAULT_CELL_COLOR) for _ in range(grid_size)]
        for _ in range(grid_size)
    ]

