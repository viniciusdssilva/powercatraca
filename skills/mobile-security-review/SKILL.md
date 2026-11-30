---
name: mobile-security-review
description: Security review workflow for the powercatraca Expo and React Native application on iOS and Android, based on OWASP MASVS and MASTG. Use when auditing authentication, sessions, storage, cryptography, networking, permissions, WebViews, JavaScript-native bridges, input validation, personal data, third-party portal integration, dependencies, or mobile security regressions.
---

# Mobile Security Review

Review security claims from evidence. Do not infer a vulnerability from a technology choice alone, and do not declare the application secure when code, configuration, build artifacts, or runtime behavior remain unverified.

## Establish scope

1. Read AGENTS.md, package.json, app.json or app.config.*, eas.json when present, and the relevant source files.
2. Determine the installed Expo SDK before consulting Expo APIs. Use the matching versioned Expo documentation.
3. Identify the review target: working-tree diff, branch comparison, named files, whole repository, configuration, or runtime build.
4. Record the platforms and evidence actually available. Distinguish source review, generated native configuration, binary inspection, and runtime testing.
5. Read [references/review-checklist.md](references/review-checklist.md) for the OWASP-aligned checks relevant to the target.

## Build the data-flow and trust model

Trace credentials, cookies, tokens, personal information, point records, portal HTML, deep links, files, and logs from collection through use, storage, transmission, and deletion. Identify boundaries among the user and device, native platform, WebViews or system browsers, authenticated third-party portal, and any backend, proxy, analytics, crash reporting, or update service.

For a third-party portal authenticated by the user, verify the exact authentication mechanism. Inspect cookie scope and persistence, credential handling, redirects, origin changes, logout behavior, session expiry, CSRF protections, portal content parsing, injected JavaScript, downloads, external navigation, and exposure through logs, screenshots, backups, clipboard, notifications, or app switching.

Treat all portal responses and DOM content as untrusted input. A valid authenticated response can still contain unexpected markup, redirects, malformed data, or compromised content.

## Review areas

Review each applicable area and explicitly mark unverified areas:

1. **Authentication and authorization** — login flow, protected routes, reauthentication, biometric gates, account switching, authorization decisions, recovery, logout, and failure states.
2. **Session management** — token or cookie creation, scope, refresh, expiry, revocation, rotation, persistence, concurrent sessions, backgrounding, and cleanup.
3. **Storage** — SecureStore or Keychain/Keystore use, AsyncStorage, files, SQLite, caches, WebView stores, backups, logs, clipboard, screenshots, and deletion.
4. **Cryptography** — platform-backed key storage, supported primitives, randomness, key lifecycle, misuse of encoding or hashing as encryption, and custom cryptography.
5. **Communication** — HTTPS, cleartext exceptions, trust handling, redirects, sensitive headers, request logging, replay considerations, and error leakage.
6. **Permissions and platform interaction** — least privilege, permission timing and rationale, deep links, URL schemes, intent filters, exported components, file sharing, notifications, and background tasks.
7. **WebView and JavaScript bridges** — allowed origins and navigation, mixed content, file access, injected scripts, bridge exposure, message validation, popups, downloads, external schemes, and cookie sharing.
8. **Input and output validation** — portal HTML, DOM extraction, API responses, route parameters, deep links, filenames, URLs, serialized state, numeric and time values, and displayed content.
9. **Personal information and privacy** — minimization, purpose, retention, user control, diagnostics, analytics, crash reports, backups, screenshots, and disclosures.
10. **Dependencies and supply chain** — lockfile consistency, Expo SDK compatibility, abandoned packages, advisories, install scripts, native modules, config plugins, OTA update controls, and secret material in bundles.

## Gather evidence

Use repository searches, configuration inspection, dependency metadata, and available static checks. Run relevant commands non-interactively when dependencies are installed:

    npm run lint
    npm run typecheck
    npm test
    npm audit --omit=dev
    npx expo install --check
    npx expo-doctor

Choose only checks relevant to the review and report exact commands and exit results. Do not run destructive dependency fixes. Do not claim a runtime, device, proxy, binary, iOS, or Android check was performed unless it was actually performed.

Where source evidence is insufficient, describe the exact verification needed, such as inspecting a generated manifest, testing a release build on a device, observing traffic through an authorized proxy, or checking portal logout and cookie invalidation.

## Classify findings

- **Critical** — credible path to broad account compromise, credential theft, arbitrary code execution, or large-scale disclosure with little user interaction.
- **High** — serious compromise of a user session or sensitive data with realistic preconditions.
- **Medium** — meaningful weakness requiring additional conditions or producing limited impact.
- **Low** — limited security impact or defense-in-depth gap.

Do not inflate severity because a check is unknown. Record missing evidence under **Unverified coverage** unless the absence itself is a demonstrated weakness.

## Report

Lead with findings ordered by severity. For every finding include:

    [Severity] Concise title
    Location: path/to/file.ts:line
    OWASP mapping: MASVS category and relevant MASTG test when verified
    Explanation: concrete security consequence in this app
    Evidence: code, configuration, command output, or reproducible observation
    Suggested correction: smallest effective change and verification needed

Then include checks performed with commands and results, unverified coverage with the missing artifact or runtime step, and no findings observed only for areas actually examined.

If there are no demonstrated findings, say that the review found no issues in the examined scope. Do not turn that statement into an assurance about the whole application.

Use the official references listed in [references/official-sources.md](references/official-sources.md). Cite a specific MASVS control or MASTG test only after confirming that it applies.
