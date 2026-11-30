---
name: engineering-code-review
description: Engineering code review workflow for the powercatraca Expo and React Native project. Use when reviewing diffs, pull requests, branches, files, or implementations for functional correctness, regressions, readability, complexity, responsibilities, error handling, TypeScript, performance, resources, tests, coverage, iOS and Android compatibility, dependencies, and maintainability.
---

# Engineering Code Review

Review for concrete risks to correctness and code health. Prefer a direct implementation that solves the current requirement. Do not request abstractions, layers, patterns, or speculative flexibility without a demonstrated benefit.

## Establish the review

1. Read AGENTS.md, package.json, the requested diff, and enough surrounding code to understand every changed line.
2. State the exact review scope. Include untracked files when they are part of the requested change.
3. Determine the installed Expo SDK before judging Expo, EAS, Router, or React Native APIs. Consult matching official documentation and the applicable official Expo skill.
4. Read the local Vercel React Native guidance at ../vercel-react-native-skills/SKILL.md when reviewing UI, rendering, lists, state, animation, navigation, images, or native behavior. Load only the relevant linked rules.
5. Use the Google engineering review principle that a change should improve overall code health without requiring perfection.

## Review order

Review in this order so high-impact defects are not obscured by polish:

1. **Intent and functional correctness** — verify behavior against the request, supported inputs, edge cases, state transitions, asynchronous failures, retries, concurrency, and compatibility with existing callers.
2. **Regression risk** — inspect surrounding code, route structure, platform-specific files, configuration, persisted data, and behavior created before the change.
3. **Error handling** — look for swallowed failures, floating promises, partial state, misleading fallback behavior, unsafe retries, user-visible dead ends, and lost diagnostic context.
4. **TypeScript** — preserve useful types across boundaries, validate unknown external data, avoid unsafe assertions and any, use narrowing, and keep public contracts explicit where it improves understanding.
5. **Clarity and simplicity** — assess names, function size, control flow, duplication, comments, indirection, and whether the code can be understood quickly. Recommend simplification when it reduces real cognitive load.
6. **Responsibilities** — keep route files focused on screens and navigation; keep reusable components, hooks, domain logic, parsing, and utilities outside src/app. Split responsibilities only when they change for different reasons or become hard to test.
7. **Performance and resources** — inspect unnecessary renders, list virtualization, expensive work on render or the JS thread, unstable callbacks when material, subscriptions, timers, listeners, memory, images, animations, network duplication, and cleanup.
8. **Tests and coverage** — check behavior rather than implementation details, regression sensitivity, meaningful failure cases, platform-relevant behavior, and whether the test would fail if production code broke.
9. **iOS and Android** — examine platform APIs, permissions, safe areas, lifecycle, back behavior, keyboard, links, accessibility, native modules, config plugins, and .ios/.android variants. Consider web only when it is in scope.
10. **Dependencies and maintenance** — prefer installed Expo-compatible modules, inspect lockfile changes, advisories, maintenance status, install scripts, bundle or native cost, and whether an existing dependency already solves the need.

Do not treat a personal preference as a defect. Do not report a hypothetical issue without a plausible trigger and impact. Consolidate findings that share one cause.

## Verify

Inspect available scripts first. For this project, normally run the relevant non-interactive checks:

    npm run lint
    npm run typecheck
    npm test
    npm run format:check
    npx expo install --check

Run narrower tests when the scope permits, and broader checks when the change can affect shared behavior. Consult coverage with npm run test:coverage when coverage is relevant. Do not change dependencies merely to make a review pass.

Record every command attempted and its exit result. Distinguish passed, failed, and not run. For a check that was not run, state whether it was unavailable, out of scope, or blocked. Never imply that an unexecuted check passed.

## Classify findings

- **Critical** — release-blocking defect with catastrophic or broad impact.
- **High** — likely serious functional failure, data loss, security problem, or major regression.
- **Medium** — meaningful defect, maintainability problem, performance issue, or incomplete handling with realistic impact.
- **Low** — limited impact improvement that is still worth changing.

Reserve optional polish for a short **Suggestions** section. Do not mix it with defects or let it block an otherwise healthy change.

## Report

Lead with findings ordered by severity. Each finding must include:

    [Severity] Concise title
    Location: path/to/file.ts:line
    Trigger: input, platform, state, or sequence that exposes the issue
    Impact: observable failure or maintenance cost
    Evidence: relevant code or verification result
    Suggested correction: smallest clear fix

Avoid a finding when the evidence does not show a real problem. If no findings remain, say so plainly and list residual risks or unverified areas.

Finish with verification performed, residual risks, and optional suggestions only when materially useful.

Use [references/official-sources.md](references/official-sources.md) for the principles behind the review.
