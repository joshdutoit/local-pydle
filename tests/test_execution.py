from __future__ import annotations

import pytest

from pydle_local.execution import SolutionExecutionError, SolutionExecutor


def test_executor_records_pydle_calls_and_stdout() -> None:
    executor = SolutionExecutor()

    result = executor.run_code(
        'print("hi")\npydle(1, 2, "X", "green")',
        source_name="<test>",
    )

    assert result.success is True
    assert result.raw_output == "hi"
    assert result.output[2][1] == ("X", "green")
    assert result.lines_used == 2


def test_executor_rejects_more_than_ten_non_empty_lines() -> None:
    executor = SolutionExecutor()
    code = "\n".join(f"print({index})" for index in range(11))

    with pytest.raises(SolutionExecutionError):
        executor.run_code(code)

