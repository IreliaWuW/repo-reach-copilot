<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes. APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Repo Reach Copilot - Agent Instructions

You are helping build an open-source MVP for a GitHub-first prospecting and respectful outreach draft copilot.

## Product scope

The MVP should:
- Search public GitHub repositories based on user-defined queries.
- Fetch repo metadata and README content.
- Analyze fit, momentum, pain, contactability, and respect risk.
- Generate respectful outreach email drafts with concrete evidence from the repo.
- Let the user manually review and approve drafts.
- Track basic pipeline events: found, qualified, drafted, approved, sent, replied, opt-out.

## Safety and ethics

- Do not build bulk auto-send in V0.
- Do not automate mass starring.
- Do not post promotional content to GitHub issues or discussions.
- Do not scrape private data.
- Do not hardcode secrets.
- All API keys must use environment variables.
- Add .env.local to .gitignore.
- Provide .env.example for open-source users.

## Tech stack

- Next.js App Router
- TypeScript
- Tailwind
- Prisma
- SQLite for local MVP
- Zod for validation

## Code style

- Keep code readable for beginners.
- Add comments where logic is non-obvious.
- Prefer small functions.
- Add error handling.
- Do not over-engineer.
