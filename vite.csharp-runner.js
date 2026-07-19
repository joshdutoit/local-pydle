import { execFile } from "node:child_process";
import { existsSync, promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { CSHARP_MAX_LINES, countCSharpLines } from "./web-src/lib/lineLimits.js";

const execFileAsync = promisify(execFile);
const HOME_DOTNET_BIN = path.join(os.homedir(), ".dotnet", "dotnet");
const DOTNET_BIN =
  process.env.DOTNET_BIN || (existsSync(HOME_DOTNET_BIN) ? HOME_DOTNET_BIN : "dotnet");

export function csharpRunnerPlugin() {
  return {
    name: "local-csharp-runner",
    configureServer(server) {
      server.middlewares.use(handleCSharpRun);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handleCSharpRun);
    },
  };
}

async function handleCSharpRun(req, res, next) {
  if (req.url !== "/api/run-csharp" || req.method !== "POST") {
    next();
    return;
  }

  try {
    const body = await readJson(req);
    const code = typeof body.code === "string" ? body.code : "";
    const linesUsed = countCSharpLines(code);

    if (linesUsed > CSHARP_MAX_LINES) {
      writeJson(res, 200, {
        success: false,
        linesUsed,
        output: emptyGrid(),
        rawOutput: `Solution uses ${linesUsed} counted lines. Brace-only lines do not count. Max is ${CSHARP_MAX_LINES}.`,
        error: {
          kind: "line_limit",
          message: `Solution uses ${linesUsed} counted lines. Brace-only lines do not count. Max is ${CSHARP_MAX_LINES}.`,
          line: null,
          column: null,
        },
      });
      return;
    }

    const result = await runCSharp(code, linesUsed);
    writeJson(res, 200, result);
  } catch (error) {
    writeJson(res, 500, {
      success: false,
      linesUsed: 0,
      output: emptyGrid(),
      rawOutput: error instanceof Error ? error.message : String(error),
      error: {
        kind: "worker",
        message: error instanceof Error ? error.message : String(error),
        line: null,
        column: null,
      },
    });
  }
}

async function runCSharp(code, linesUsed) {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "pydle-csharp-"));
  const sourcePath = path.join(tempDir, "Runner.cs");

  try {
    await fs.writeFile(sourcePath, buildProgram(code), "utf8");

    const { stdout, stderr } = await execFileAsync(
      DOTNET_BIN,
      ["run", "--file", sourcePath],
      {
        cwd: tempDir,
        timeout: 20000,
        maxBuffer: 10 * 1024 * 1024,
      },
    );

    const trimmed = stdout.trim();
    const parsed = JSON.parse(trimmed || "{}");
    return {
      success: Boolean(parsed.success),
      linesUsed,
      output: parsed.output || emptyGrid(),
      rawOutput: [parsed.stdout?.trim(), parsed.stderr?.trim()].filter(Boolean).join("\n"),
      error: parsed.error || null,
    };
  } catch (error) {
    if (error && typeof error === "object" && "stdout" in error) {
      return compileFailureResult(error, linesUsed);
    }
    throw error;
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

function compileFailureResult(error, linesUsed) {
  const stdout = String(error.stdout || "");
  const stderr = String(error.stderr || "");
  const combined = [stdout.trim(), stderr.trim()].filter(Boolean).join("\n");
  const match =
    combined.match(/user_code\.cs\((\d+),(\d+)\): error ([A-Z0-9]+): ([^\n]+)/) ||
    combined.match(/Runner\.cs\((\d+),(\d+)\): error ([A-Z0-9]+): ([^\n]+)/);

  const line = match ? Number(match[1]) : null;
  const column = match ? Number(match[2]) : null;
  const code = match ? match[3] : null;
  const message = match ? match[4].trim() : "C# compilation failed.";

  return {
    success: false,
    linesUsed,
    output: emptyGrid(),
    rawOutput: combined,
    error: {
      kind: "compile",
      message: code ? `${code}: ${message}` : message,
      line,
      column,
      details: extractFirstRelevantLine(combined),
    },
  };
}

function buildProgram(userCode) {
  return `using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Text.Json;

var grid = CreateGrid();
var stdout = new StringWriter();
var stderr = new StringWriter();
var originalOut = Console.Out;
var originalErr = Console.Error;
var success = true;
object? error = null;

void pydle(int x, int y, string ch = "", string color = "white")
{
    var allowed = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        "red", "orange", "yellow", "green", "blue", "purple", "brown", "black", "white"
    };

    if (x < 0 || x > 4 || y < 0 || y > 4)
        throw new ArgumentOutOfRangeException(nameof(x), "x and y must be between 0 and 4");

    if (!allowed.Contains(color))
        throw new ArgumentException($"Unsupported color: {color}", nameof(color));

    var glyph = string.IsNullOrEmpty(ch) ? " " : ch[..1];
    grid[y][x] = new[] { glyph, color.ToLowerInvariant() };
}

List<List<string[]>> CreateGrid()
{
    var created = new List<List<string[]>>();
    for (var row = 0; row < 5; row++)
    {
        var line = new List<string[]>();
        for (var col = 0; col < 5; col++)
            line.Add(new[] { " ", "white" });
        created.Add(line);
    }
    return created;
}

string SerializeResult(bool successValue, string stdoutValue, string stderrValue, List<List<string[]>> outputValue, object? errorValue)
{
    using var stream = new MemoryStream();
    using (var writer = new Utf8JsonWriter(stream))
    {
        writer.WriteStartObject();
        writer.WriteBoolean("success", successValue);
        writer.WriteString("stdout", stdoutValue);
        writer.WriteString("stderr", stderrValue);
        writer.WritePropertyName("output");
        writer.WriteStartArray();
        foreach (var row in outputValue)
        {
            writer.WriteStartArray();
            foreach (var cell in row)
            {
                writer.WriteStartArray();
                writer.WriteStringValue(cell[0]);
                writer.WriteStringValue(cell[1]);
                writer.WriteEndArray();
            }
            writer.WriteEndArray();
        }
        writer.WriteEndArray();
        writer.WritePropertyName("error");
        if (errorValue is null)
        {
            writer.WriteNullValue();
        }
        else if (errorValue is Dictionary<string, string?> dictionary)
        {
            writer.WriteStartObject();
            foreach (var pair in dictionary)
            {
                if (pair.Value is null)
                    writer.WriteNull(pair.Key);
                else
                    writer.WriteString(pair.Key, pair.Value);
            }
            writer.WriteEndObject();
        }
        writer.WriteEndObject();
    }
    return Encoding.UTF8.GetString(stream.ToArray());
}

try
{
    Console.SetOut(stdout);
    Console.SetError(stderr);
#line 1 "user_code.cs"
${userCode}
#line default
}
catch (Exception ex)
{
    success = false;
    error = new Dictionary<string, string?>
    {
        ["kind"] = "runtime",
        ["message"] = ex.Message,
        ["line"] = null,
        ["column"] = null,
        ["details"] = ex.GetType().Name,
    };
    stderr.WriteLine(ex);
}
finally
{
    Console.SetOut(originalOut);
    Console.SetError(originalErr);
}

Console.Write(SerializeResult(
    success,
    stdout.ToString(),
    stderr.ToString(),
    grid,
    error
));
`;
}

function emptyGrid() {
  return Array.from({ length: 5 }, () =>
    Array.from({ length: 5 }, () => [" ", "white"]),
  );
}

function extractFirstRelevantLine(text) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.includes("error ")) || text.split("\n")[0] || "";
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function writeJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}
