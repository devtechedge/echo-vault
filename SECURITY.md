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
