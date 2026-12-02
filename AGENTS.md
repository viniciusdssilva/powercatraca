This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Engineering principles

- Prioritize correctness, security, readability, simplicity, and maintainability.
- Follow the official Expo and Vercel React Native skills when they apply. Use project review skills for significant changes and security-sensitive work without duplicating their checklists here.
- Avoid unnecessary dependencies, design patterns, and abstractions. Prefer the smallest clear solution that meets the current requirement.
- Keep business and calculation logic independent of React Native components and browser APIs.
- Do not change existing calculation rules without tests that demonstrate preserved behavior.

## MOTOR

- Only change protected MOTOR code with the user's explicit authorization. If a change
  appears necessary, stop before implementing it and tell the user.
- An authorized change requires differential tests against the original, an explicit
  approved hash update, and a record in the application documentation and the final response.
- Releases and tests must verify the approved SHA-256 before proceeding. UI, chart,
  storage, integration and build changes must keep the protected implementation intact.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

After changes, run `npm run lint`, `npm run typecheck`, and the relevant test scripts. Do not suppress or weaken failures merely to finish a task. Report checks that were not executed and never claim unexecuted behavior was validated.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
- Perform a code review for significant changes.
- Perform a security review for changes involving authentication, personal data, WebViews, networking, or storage.
- Do not publish, deploy, submit, release, run destructive operations, or apply destructive dependency fixes without explicit authorization.
- Explain technical decisions, verification results, failures, and remaining limitations in Portuguese.
