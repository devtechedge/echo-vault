# Security Policy

## Reporting a Vulnerability

Echo Vault: Dead Channel is a client-side, single-player browser game with no user accounts, backend database, or server-side secrets required during gameplay.

If you discover a security issue (for example, unsafe HTML injection, dependency vulnerability, or service worker cache poisoning), please report it privately through GitHub Security Advisories on the repository rather than opening a public issue.

## Supported Versions

Only the latest commit on `main` is actively maintained.

## Browser & Offline Guarantees

- Zero third-party runtime network requests during gameplay.
- Local settings and personal best scores are stored strictly in `localStorage` and validated on load.
- HTTP security headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) are configured in both `next.config.ts` and `vercel.json`.

## Threat Model

- Authentication and authorization: none. The game is single-player, client-side code with no accounts, roles, sessions, or server APIs.
- Input handling: saves and settings come from `localStorage` and pass through sanitizers (`sanitizeSettings`, `normalizeBestScore`) before use. No user text is rendered as HTML; React escapes all dynamic UI content.
- Injection: no SQL, shell, or template injection surface exists at runtime. The only inline script is a static JSON-LD block generated in source.
- Cross-origin: the app makes zero runtime network requests, so CORS is not a reachable surface.
- Secrets: there are no runtime secrets. Repository secrets are limited to deploy-time tooling.
- Payments: none. Downloads and play are free; no payment or subscription code exists.
- Residual risks: browser-level service worker caching is mitigated with no-cache headers on `sw.js`. Report anything else through the policy above.
