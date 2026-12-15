# Nutrition Tracker

A cross-platform mobile app for AI-assisted nutrition tracking, built with
React Native, Expo (SDK 58) and TypeScript. It runs in **Expo Go**, so it only
uses modules bundled with Expo Go (no custom native code).

> Status: build step 1 of 7 (data layer and rules). The database, domain rules
> and data export/restore exist; most screens are still placeholders.

## Run it on your iPhone (Expo Go)

1. Install **Expo Go** from the App Store (it must support SDK 58).
2. Install Node.js 20+ on your computer.
3. Clone and install:
   ```sh
   git clone https://github.com/eyal23/NutritionTracker.git
   cd NutritionTracker
   npm install
   ```
4. Start the dev server:
   ```sh
   npx expo start
   ```
5. Scan the QR code with the iPhone **Camera** app; it opens in Expo Go.
   Your phone and computer need to be on the same Wi-Fi. If that doesn't work
   (e.g. corporate or guest network), use `npx expo start --tunnel`.

Edits to the code reload on the phone automatically.

## Scripts

| Command | What it does |
| --- | --- |
| `npx expo start` | Start the dev server |
| `npm test` | Run the Jest tests (domain rules, migrations, repositories, backup files) |
| `npm run typecheck` | Type-check with `tsc --noEmit` |
| `npm run lint` | Lint with `expo lint` |
| `npx expo install <pkg>` | Add a dependency at an SDK-compatible version (use instead of `npm install <pkg>`) |

## Project structure

```
src/
  app/                  Expo Router routes (every file is a screen)
    _layout.tsx         Root stack, opens the SQLite database
    (tabs)/             Bottom tabs: Today, History, Targets
  domain/               Pure rules, no React or database: logical day (04:00),
                        weeks (Sunday), slot guess, 10% margin, totals,
                        effective-dated targets, recents
  db/                   Schema migrations (PRAGMA user_version) and setup
  data/                 One repository per table, change notifications, sample data
  features/transfer/    "Move my data": export the database file / restore it
  types/nutrition.ts    Domain types matching the tables
```

Data lives only in SQLite on the phone (expo-sqlite). Log entries store their
own per-serving macro copy, so editing a saved food or a target never changes
an old day. Totals are always computed, never stored.

Tests run the real migrations and repositories against Node's built-in SQLite
(`src/db/testing/nodeDb.ts`), so no phone is needed.

## Notes

- API keys (e.g. for AI meal estimation) must never be bundled into the app.
  AI calls will go through a small backend.
- See `AGENTS.md` for conventions when working on the code with an AI agent.
