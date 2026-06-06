# Contributing

Thank you for considering a contribution to Repo Reach Copilot.

This project is an open-source MVP for GitHub-first repository research and respectful outreach draft review. Contributions should preserve that scope and keep human review central.

## Good First Contributions

- Improve documentation and setup clarity.
- Add focused tests for rule-based scoring, draft generation, quality gates, or analytics.
- Improve beginner-readable error messages.
- Fix small UI bugs without changing the outreach safety model.

## Before You Start

1. Read `AGENTS.md` for product and safety constraints.
2. Read `docs/ethical-outreach-policy.md`.
3. Open an issue for larger changes before starting work.

## Local Development

```bash
npm install
cp .env.example .env
npm run db:migrate
npm run db:seed
npm run dev
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

## Pull Request Guidelines

- Keep changes focused.
- Do not add real API keys, real private contact data, or private customer data.
- Do not add automatic email sending.
- Do not add bulk outreach features.
- Do not post promotional content to GitHub issues or discussions.
- Include clear notes about what changed and how you tested it.

## Code Style

- Use TypeScript.
- Keep functions small and readable for beginners.
- Add comments only where logic is not obvious.
- Prefer existing project patterns over new abstractions.

## Testing

Before opening a pull request, run:

```bash
npm run lint
```

If your change touches TypeScript contracts, also run:

```bash
node_modules/.bin/tsc --noEmit
```

On Windows:

```powershell
node_modules\.bin\tsc.cmd --noEmit
```
