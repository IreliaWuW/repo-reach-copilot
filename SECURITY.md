# Security Policy

## Supported Versions

Repo Reach Copilot is an early MVP. Security fixes are accepted for the current `main` branch.

## Reporting a Vulnerability

Please do not open a public issue for a security vulnerability.

If the repository has GitHub private vulnerability reporting enabled, use that. Otherwise, contact the maintainers through the security contact listed in the repository profile or open a minimal public issue asking for a private reporting channel without sharing exploit details.

Include:

- A short description of the issue.
- Steps to reproduce.
- Potential impact.
- Any suggested fix, if known.

## Sensitive Data

Do not commit:

- API keys or tokens.
- `.env` or `.env.local` files.
- Private contact data.
- Private customer data.
- Local SQLite databases.

## Scope Notes

This MVP does not send email, authenticate users, or integrate with inbox providers. Future changes that add authentication, hosted deployment, or external integrations should include a security review before release.
