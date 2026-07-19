const PYODIDE_URL = "https://cdn.jsdelivr.net/pyodide/v0.28.3/full/pyodide.mjs";
import { PYTHON_MAX_LINES, countPythonLines } from "./lineLimits";

let pyodideReadyPromise;

self.addEventListener("message", async (event) => {
  const { id, type, code } = event.data || {};

  if (type !== "run") {
    return;
  }

  try {
    const pyodide = await loadPyodideRuntime();
    const result = await runCode(pyodide, code);
    self.postMessage({ id, ok: true, result });
  } catch (error) {
    self.postMessage({
      id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

async function loadPyodideRuntime() {
  if (!pyodideReadyPromise) {
    pyodideReadyPromise = initializePyodide();
  }
  return pyodideReadyPromise;
}

async function initializePyodide() {
  const module = await import(/* @vite-ignore */ PYODIDE_URL);
  return module.loadPyodide();
}

async function runCode(pyodide, code) {
  const linesUsed = countPythonLines(code);

  if (linesUsed > PYTHON_MAX_LINES) {
    return {
      success: false,
      linesUsed,
      output: emptyGrid(),
      rawOutput: `Solution uses ${linesUsed} non-empty lines. Max is ${PYTHON_MAX_LINES}.`,
      error: {
        kind: "line_limit",
        message: `Solution uses ${linesUsed} non-empty lines. Max is ${PYTHON_MAX_LINES}.`,
        line: null,
        column: null,
      },
    };
  }

  pyodide.globals.set("__user_code", code);
  const resultText = await pyodide.runPythonAsync(`
import contextlib
import io
import json
import traceback
import sys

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

grid = [[[" ", "white"] for _ in range(5)] for _ in range(5)]

def pydle(x, y, char="", color="white"):
    if not isinstance(x, int) or not isinstance(y, int):
        raise TypeError("x and y must be integers")
    if x < 0 or x > 4 or y < 0 or y > 4:
        raise ValueError("x and y must be between 0 and 4")

    normalized = str(color).lower()
    if normalized not in ALLOWED_COLORS:
        raise ValueError(f"Unsupported color: {color}")

    glyph = str(char)[:1] if str(char) else " "
    grid[y][x] = [glyph, normalized]

stdout = io.StringIO()
stderr = io.StringIO()
success = True
error = None

try:
    namespace = {"pydle": pydle}
    with contextlib.redirect_stdout(stdout), contextlib.redirect_stderr(stderr):
        exec(compile(str(__user_code), "<user_code>", "exec"), namespace, namespace)
except SyntaxError as exc:
    success = False
    error = {
        "kind": "syntax",
        "message": exc.msg,
        "line": exc.lineno,
        "column": exc.offset,
        "details": (exc.text or "").rstrip(),
    }
    traceback.print_exc(file=stderr)
except Exception:
    success = False
    exc_type, exc, _ = sys.exc_info()
    error = {
        "kind": "runtime",
        "message": str(exc),
        "line": None,
        "column": None,
        "details": exc_type.__name__ if exc_type else "Exception",
    }
    traceback.print_exc(file=stderr)

json.dumps({
    "success": success,
    "stdout": stdout.getvalue(),
    "stderr": stderr.getvalue(),
    "output": grid,
    "error": error,
})
  `);
  pyodide.globals.delete("__user_code");

  const parsed = JSON.parse(resultText);
  return {
    success: Boolean(parsed.success),
    linesUsed,
    output: parsed.output || emptyGrid(),
    rawOutput: [parsed.stdout?.trim(), parsed.stderr?.trim()].filter(Boolean).join("\n"),
    error: parsed.error || null,
  };
}

function emptyGrid() {
  return Array.from({ length: 5 }, () =>
    Array.from({ length: 5 }, () => [" ", "white"]),
  );
}
