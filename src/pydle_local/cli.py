from __future__ import annotations

import argparse
from datetime import date
from pathlib import Path

from .adapters.api import NoOpAttemptReporter, PydlePuzzleApi
from .adapters.storage import JsonFileStore
from .execution import SolutionExecutionError, SolutionExecutor
from .renderers import TerminalRenderer
from .services import PydleGameService


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="pydle-local")
    subparsers = parser.add_subparsers(dest="command", required=True)

    run_parser = subparsers.add_parser("run", help="Run a local Pydle solution file.")
    run_parser.add_argument("solution", type=Path, help="Path to the Python solution file.")
    run_parser.add_argument(
        "--date",
        dest="for_date",
        type=date.fromisoformat,
        default=date.today(),
        help="Puzzle date in YYYY-MM-DD format. Defaults to today.",
    )
    run_parser.add_argument(
        "--data-dir",
        type=Path,
        default=Path(".pydle-data"),
        help="Directory for local session and stats data.",
    )
    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()

    if args.command == "run":
        return _run_command(args.solution, args.for_date, args.data_dir)

    parser.error(f"Unsupported command: {args.command}")
    return 2


def _run_command(solution_path: Path, for_date: date, data_dir: Path) -> int:
    store = JsonFileStore(data_dir)
    service = PydleGameService(
        puzzle_source=PydlePuzzleApi(),
        session_store=store,
        stats_store=store,
        attempt_reporter=NoOpAttemptReporter(),
    )
    executor = SolutionExecutor()
    renderer = TerminalRenderer()

    puzzle = service.get_puzzle(for_date)
    try:
        result = executor.run_file(solution_path)
    except SolutionExecutionError as exc:
        print(f"Error: {exc}")
        return 2

    guess = service.submit_guess(
        puzzle=puzzle,
        code=result.code,
        output=result.output,
        raw_output=result.raw_output,
        success=result.success,
        lines_used=result.lines_used,
    )

    print(
        renderer.render_game(
            puzzle=puzzle,
            guess=guess.output,
            solved=guess.solved,
            raw_output=guess.raw_output,
        )
    )
    print("")
    print(f"Attempt: {guess.attempt}")
    print(f"Lines used: {guess.lines_used}")
    return 0 if guess.success else 1
