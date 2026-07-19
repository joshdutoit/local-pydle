const DEFAULT_PUZZLE = {
  date: "1970-01-01",
  game: 0,
  name: "Playground",
  puzzle: Array.from({ length: 5 }, () =>
    Array.from({ length: 5 }, () => [" ", "white"]),
  ),
};

const PUZZLE_API_URL =
  "https://gud1a8um3m.execute-api.eu-west-1.amazonaws.com/prod/daily";

export async function fetchPuzzle(dayKey) {
  if (dayKey === "1970-01-01") {
    return DEFAULT_PUZZLE;
  }

  const response = await fetch(
    `${PUZZLE_API_URL}?date=${encodeURIComponent(dayKey)}`,
  );
  if (!response.ok) {
    throw new Error(`Puzzle request failed with ${response.status}`);
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error("Puzzle response was not JSON");
  }

  return response.json();
}

export function todayKey() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().split("T")[0];
}
