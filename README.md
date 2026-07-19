# Pydle Local

UI-agnostic service layer for fetching the latest Pydle puzzle and storing local play state.

## Scope

This project currently provides:

- domain models for puzzles, guesses, and stats
- adapters for the live puzzle API
- local JSON persistence for sessions and stats
- an application service that can be reused by web or browser automation frontends
- a local React app that mirrors the Pydle play flow with a wider editor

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

## Docker

Build the image:

```bash
docker build -t pydle-local .
```

Run it locally:

```bash
docker run --rm -p 4173:4173 pydle-local
```

Then open `http://localhost:4173`.

If you prefer Compose:

```bash
docker compose up --build
```

The image includes both Node.js and the `.NET SDK`, so the in-browser Python path and the local C# runner both work inside the container.

## Run tests

```bash
uv run pytest
```
