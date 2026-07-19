export const PYTHON_MAX_LINES = 10;
export const CSHARP_MAX_LINES = 10;

export function countPythonLines(code) {
  return code.split("\n").filter((line) => line.trim()).length;
}

export function countCSharpLines(code) {
  return code
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !isBraceOnlyLine(line)).length;
}

export function getLineUsage(language, code) {
  if (language === "csharp") {
    return {
      used: countCSharpLines(code),
      max: CSHARP_MAX_LINES,
      label: "Counted lines",
    };
  }

  return {
    used: countPythonLines(code),
    max: PYTHON_MAX_LINES,
    label: "Lines",
  };
}

function isBraceOnlyLine(line) {
  return /^[{}]+;?$/.test(line);
}
