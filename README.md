# Pydle Local

UI-agnostic service layer for fetching the latest Pydle puzzle and storing local play state.

## Scope

This project currently provides:

- domain models for puzzles, guesses, and stats
- adapters for the live puzzle API
- local JSON persistence for sessions and stats
- an application service that can be reused by CLI, web, or browser automation frontends
- a solution runner that executes a Python file and renders the result in the terminal
- a local React app that mirrors the Pydle play flow with a wider editor

## IDE workflow

Edit [solutions/today.py](/Users/mac/PycharmProjects/Pydle/solutions/today.py), then run:

```bash
uv run python -m pydle_local run solutions/today.py
```

For a specific puzzle date:

```bash
uv run python -m pydle_local run solutions/today.py --date 2026-07-19
```

## React app

Install dependencies:

```bash
npm install
```

Start the local app:

```bash
npm run dev
```

The app now supports both `Python` and `C#` from the language switcher.

- `Python` runs in the browser through Pyodide.
- `C#` runs locally through the installed `.NET SDK` using the Vite server's `/api/run-csharp` endpoint.

The C# path requires running the app through `npm run dev` or `npm run preview`, not opening the built files directly.

## Run tests

```bash
uv run pytest
```
