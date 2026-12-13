# Nutrition Tracker

A cross-platform mobile app for AI-assisted nutrition tracking, built with
React Native, Expo (SDK 58) and TypeScript. It runs in **Expo Go**, so it only
uses modules bundled with Expo Go (no custom native code).

> Status: scaffold only. Screens are placeholders and the data types are a
> starting point that will be reshaped to match the owner's logging format.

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
| `npm run typecheck` | Type-check with `tsc --noEmit` |
| `npx expo install <pkg>` | Add a dependency at an SDK-compatible version (use instead of `npm install <pkg>`) |

## Project structure

```
src/
  app/                  Expo Router routes (every file is a screen)
    _layout.tsx         Root stack
    (tabs)/             Bottom tabs: Today, History, Settings
    log-meal.tsx        Modal for logging a meal
  components/           Shared UI components
  lib/nutrition.ts      Pure helpers (daily totals, local dates)
  storage/              Storage layer behind a MealRepository interface
  types/nutrition.ts    Domain types: Meal, FoodItem, Macros, DailyTotals
```

Screens only talk to `MealRepository`, so the local AsyncStorage
implementation can later be swapped for SQLite or a synced backend without
touching UI code. Daily totals are always computed from meals, never stored.

## Notes

- API keys (e.g. for AI meal estimation) must never be bundled into the app.
  AI calls will go through a small backend.
- See `AGENTS.md` for conventions when working on the code with an AI agent.
