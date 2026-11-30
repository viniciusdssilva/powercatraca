# OWASP-aligned review checklist

Use the current OWASP pages to select exact controls and tests. This checklist routes the review and does not replace MASVS or MASTG.

| Area | Inspect in this project | Evidence to seek |
|---|---|---|
| MASVS-STORAGE | SecureStore, AsyncStorage, files, SQLite, WebView cookies/cache, logs, backups, screenshots, clipboard | data classification, storage calls, platform options, deletion path, release behavior |
| MASVS-CRYPTO | encryption, hashing, signatures, randomness, key generation and storage | maintained platform API, key lifecycle, algorithm and parameter choices |
| MASVS-AUTH | portal login, protected routes, biometric gates, logout, reauthentication | server-enforced decisions, session invalidation, bypass-resistant state transitions |
| MASVS-NETWORK | fetch clients, WebView traffic, redirects, cleartext policy, request logs | HTTPS endpoints, trust behavior, native configuration, release traffic observation |
| MASVS-PLATFORM | permissions, deep links, intents, URL schemes, WebViews, bridges, sharing | least privilege, restricted exports, origin allowlists, validated messages and URLs |
| MASVS-CODE | validation, error handling, dependency state, release configuration | boundary checks, safe failures, lockfile, advisories, Expo compatibility checks |
| MASVS-PRIVACY | point records, identifiers, credentials, diagnostics and retention | necessity, disclosure, minimization, deletion, third-party transmission |
| MASVS-RESILIENCE | release integrity and tampering controls when required by threat model | explicit business need, build configuration, runtime or binary evidence |

## Third-party authenticated portal

Verify:

- credentials are entered only into an expected trusted origin and are not logged, stored in general-purpose storage, or passed through analytics;
- cookies and tokens have deliberate persistence, scope, cleanup, and logout behavior;
- redirects and external navigation cannot escape the intended origin policy silently;
- onMessage payloads and JavaScript bridge operations use a narrow schema and reject unexpected senders or data;
- injected JavaScript is static or safely constructed and cannot embed untrusted values as executable code;
- DOM parsing treats missing, duplicated, malformed, or attacker-controlled elements safely;
- WebView settings do not enable file, universal, mixed-content, popup, or debugging capabilities without a demonstrated requirement;
- portal errors, HTML, identifiers, and point records do not enter logs or crash reports;
- session state is cleared when accounts change, the user logs out, or portal authentication expires;
- the app explains which portal data it processes and retains only what the feature requires.
