import { useEffect, useMemo, useRef, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { oneDark } from "@codemirror/theme-one-dark";
import { fetchPuzzle, todayKey } from "./lib/puzzleApi";
import { loadRunner } from "./lib/pyodideRunner";
import { runCSharp } from "./lib/csharpRunner";
import { LANGUAGE_EXTENSIONS, LANGUAGE_HINTS } from "./lib/editorExtensions";
import { getLineUsage } from "./lib/lineLimits";
import { loadSession, saveSession } from "./lib/storage";

const DEFAULT_LANGUAGE = "python";

const DEFAULT_CODE = {
  python: `for x in range(5):
    for y in range(5):
        pydle(x, y, "", "white")`,
  csharp: `for (var x = 0; x < 5; x++)
{
    for (var y = 0; y < 5; y++)
    {
        pydle(x, y, "", "white");
    }
}`,
};

const LANGUAGE_LABELS = {
  python: "Python",
  csharp: "C#",
};

const COLOR_CLASS = {
  red: "tile-red",
  orange: "tile-orange",
  yellow: "tile-yellow",
  green: "tile-green",
  blue: "tile-blue",
  purple: "tile-purple",
  brown: "tile-brown",
  black: "tile-black",
  white: "tile-white",
};

function emptyGrid() {
  return Array.from({ length: 5 }, () =>
    Array.from({ length: 5 }, () => [" ", "white"]),
  );
}

function Grid({ grid, title, solved = false }) {
  return (
    <section className={`grid-card ${solved ? "grid-card-solved" : ""}`}>
      <div className="grid-title">{title}</div>
      <div className="grid-board">
        {grid.map((row, rowIndex) => (
          <div className="grid-row" key={rowIndex}>
            {row.map(([char, color], cellIndex) => (
              <div
                className={`grid-tile ${COLOR_CLASS[color] || "tile-black"}`}
                key={`${rowIndex}-${cellIndex}`}
              >
                {char || " "}
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

function App() {
  const [dayKey, setDayKey] = useState(todayKey);
  const [puzzle, setPuzzle] = useState(null);
  const [language, setLanguage] = useState(DEFAULT_LANGUAGE);
  const [codeByLanguage, setCodeByLanguage] = useState(DEFAULT_CODE);
  const [output, setOutput] = useState(emptyGrid);
  const [consoleLines, setConsoleLines] = useState([
    "Setting up Python to run in the browser.",
  ]);
  const [runner, setRunner] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [activeTab, setActiveTab] = useState("code");
  const [executionError, setExecutionError] = useState(null);
  const [celebrating, setCelebrating] = useState(false);
  const hasSolvedRef = useRef(false);
  const restoreSessionOnLoadRef = useRef(true);
  const code = codeByLanguage[language];
  const lineUsage = getLineUsage(language, code);

  function buildDefaultConsoleLines(pythonRunner = runner) {
    return pythonRunner
      ? [
          "Setting up Python to run in the browser.",
          "Python is ready. C# runs locally through dotnet.",
        ]
      : ["Setting up Python to run in the browser."];
  }

  function resetWorkspaceState() {
    setCodeByLanguage(DEFAULT_CODE);
    setOutput(emptyGrid());
    setAttempt(0);
    setActiveTab("code");
    setExecutionError(null);
    setConsoleLines(buildDefaultConsoleLines());
  }

  function changeDay(nextDayKey, { restoreSession = false } = {}) {
    restoreSessionOnLoadRef.current = restoreSession;
    resetWorkspaceState();
    setDayKey(nextDayKey);
  }

  useEffect(() => {
    let mounted = true;
    loadRunner()
      .then((loaded) => {
        if (!mounted) {
          return;
        }
        setRunner(loaded);
        setConsoleLines((current) =>
          current.includes("Python is ready. C# runs locally through dotnet.")
            ? current
            : [...current, "Python is ready. C# runs locally through dotnet."],
        );
      })
      .catch((error) => {
        if (!mounted) {
          return;
        }
        setConsoleLines((current) => [
          ...current,
          `Error loading Python: ${error.message}`,
        ]);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchPuzzle(dayKey)
      .then((value) => {
        if (cancelled) {
          return;
        }
        const shouldRestoreSession = restoreSessionOnLoadRef.current;
        restoreSessionOnLoadRef.current = true;
        setPuzzle(value);
        const session = shouldRestoreSession ? loadSession(dayKey) : null;
        setLanguage(session?.language || DEFAULT_LANGUAGE);
        setCodeByLanguage({
          python: session?.codeByLanguage?.python || DEFAULT_CODE.python,
          csharp: session?.codeByLanguage?.csharp || DEFAULT_CODE.csharp,
        });
        setOutput(session?.output || emptyGrid());
        setAttempt(session?.attempt || 0);
        setExecutionError(null);
        setConsoleLines(
          session?.consoleLines?.length
            ? session.consoleLines
            : buildDefaultConsoleLines(),
        );
      })
      .catch((error) => {
        if (cancelled) {
          return;
        }
        setConsoleLines([
          `Could not load puzzle for ${dayKey}.`,
          error.message,
        ]);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [dayKey]);

  const solved = useMemo(() => {
    if (!puzzle) {
      return false;
    }
    return JSON.stringify(puzzle.puzzle) === JSON.stringify(output);
  }, [puzzle, output]);

  useEffect(() => {
    if (solved && !hasSolvedRef.current) {
      hasSolvedRef.current = true;
      setCelebrating(true);
      const timer = window.setTimeout(() => {
        setCelebrating(false);
      }, 2600);
      return () => window.clearTimeout(timer);
    }

    if (!solved) {
      hasSolvedRef.current = false;
      setCelebrating(false);
    }
  }, [solved]);

  useEffect(() => {
    saveSession(dayKey, {
      language,
      codeByLanguage,
      output,
      consoleLines,
      attempt,
    });
  }, [attempt, codeByLanguage, consoleLines, dayKey, language, output]);

  async function runCode() {
    if ((!runner && language === "python") || !puzzle) {
      return;
    }
    setRunning(true);
    setExecutionError(null);
    try {
      const result =
        language === "python" ? await runner.run(code) : await runCSharp(code);
      const nextConsole = result.rawOutput
        ? result.rawOutput.split("\n")
        : [`${LANGUAGE_LABELS[language]} run completed.`];

      setOutput(result.output);
      setConsoleLines(nextConsole);
      if (result.success) {
        setAttempt(attempt + 1);
      } else {
        setExecutionError(result.error || { message: "Python execution failed." });
      }
    } catch (error) {
      setExecutionError({
        kind: "worker",
        message: error instanceof Error ? error.message : String(error),
      });
      setConsoleLines([
        error instanceof Error ? error.message : String(error),
      ]);
      setActiveTab("console");
    } finally {
      setRunning(false);
    }
  }

  function stepDay(direction) {
    const next = new Date(`${dayKey}T00:00:00`);
    next.setDate(next.getDate() + direction);
    changeDay(next.toISOString().split("T")[0]);
  }

  function renderErrorSummary(error) {
    if (!error) {
      return null;
    }

    if (error.kind === "syntax") {
      return `Syntax error on line ${error.line ?? "?"}${
        error.column ? `, column ${error.column}` : ""
      }: ${error.message}`;
    }

    if (error.kind === "compile") {
      return `Compile error on line ${error.line ?? "?"}${
        error.column ? `, column ${error.column}` : ""
      }: ${error.message}`;
    }

    if (error.kind === "line_limit") {
      return error.message;
    }

    if (error.kind === "runtime") {
      return `Runtime error: ${error.message}`;
    }

    return error.message || "Execution failed.";
  }

  function updateCode(nextCode) {
    setCodeByLanguage((current) => ({
      ...current,
      [language]: nextCode,
    }));
  }

  return (
    <div className={`app-shell ${celebrating ? "app-shell-celebrating" : ""}`}>
      <div className={`app-frame ${solved ? "app-frame-solved" : ""}`}>
        {celebrating ? (
          <div className="celebration-banner" aria-live="polite">
            <div className="celebration-copy">
              <div className="celebration-kicker">Perfect Match</div>
              <div className="celebration-title">Puzzle Solved</div>
            </div>
            <div className="celebration-burst" aria-hidden="true">
              {Array.from({ length: 14 }, (_, index) => (
                <span
                  className="celebration-spark"
                  key={index}
                  style={{ "--spark-index": index }}
                />
              ))}
            </div>
          </div>
        ) : null}
        <header className="topbar">
          <button className="nav-button" onClick={() => changeDay(todayKey())}>
            Home
          </button>
          <div className="title-block">
            <div className="eyebrow">Local Pydle</div>
            <h1>
              {puzzle ? `Pydle #${puzzle.game}` : "Loading"}{" "}
              <span>{puzzle?.name || ""}</span>
            </h1>
          </div>
          <div className="date-controls">
            <button className="nav-button" onClick={() => stepDay(-1)}>
              Prev
            </button>
            <input
              className="date-input"
              type="date"
              value={dayKey}
              onChange={(event) => changeDay(event.target.value)}
            />
            <button className="nav-button" onClick={() => stepDay(1)}>
              Next
            </button>
          </div>
        </header>

        <div className="subhead">
          <span>{loading ? "Loading puzzle..." : puzzle?.date}</span>
          <span>Language: {LANGUAGE_LABELS[language]}</span>
          <span>Attempts: {attempt}</span>
          <span>{lineUsage.label}: {lineUsage.used}/{lineUsage.max}</span>
        </div>

        <div className="boards">
          <Grid grid={puzzle?.puzzle || emptyGrid()} title="Target" solved={solved} />
          <Grid grid={output} title="Your Output" solved={solved} />
        </div>

        <section className={`workspace ${solved ? "workspace-solved" : ""}`}>
          <div className="workspace-tabs">
            <button
              className={`tab-button ${activeTab === "code" ? "tab-active" : ""}`}
              onClick={() => setActiveTab("code")}
            >
              Code
            </button>
            <button
              className={`tab-button ${activeTab === "console" ? "tab-active" : ""}`}
              onClick={() => setActiveTab("console")}
            >
              Console
            </button>
            <div className="language-switcher">
              {Object.entries(LANGUAGE_LABELS).map(([value, label]) => (
                <button
                  className={`tab-button ${language === value ? "tab-active" : ""}`}
                  key={value}
                  onClick={() => {
                    setLanguage(value);
                    setExecutionError(null);
                  }}
                  type="button"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {activeTab === "code" ? (
            <div className="editor-panel">
              <div className="editor-toolbar">
                <button
                  className="run-button"
                  disabled={(language === "python" && !runner) || running || loading}
                  onClick={runCode}
                >
                  {running ? "Running..." : "Run >"}
                </button>
                <div className="editor-hint">
                  {LANGUAGE_HINTS[language]}
                </div>
              </div>
              {executionError ? (
                <div className="editor-error">
                  <div className="editor-error-title">Problem in your code</div>
                  <div className="editor-error-message">
                    {renderErrorSummary(executionError)}
                  </div>
                  {executionError.details ? (
                    <pre className="editor-error-details">{executionError.details}</pre>
                  ) : null}
                </div>
              ) : null}
              <CodeMirror
                value={code}
                height="420px"
                theme={oneDark}
                indentWithTab
                extensions={LANGUAGE_EXTENSIONS[language]}
                onChange={updateCode}
                basicSetup={{
                  lineNumbers: true,
                  highlightActiveLine: true,
                  foldGutter: false,
                  completionKeymap: false,
                }}
              />
            </div>
          ) : (
            <div className="console-panel">
              {consoleLines.map((line, index) => (
                <div className="console-line" key={`${index}-${line}`}>
                  {line}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default App;
