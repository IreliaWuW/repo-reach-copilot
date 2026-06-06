# Repo Reach Copilot

Repo Reach Copilot is a GitHub-first prospecting and respectful outreach draft copilot for open-source repository research.

## Why I Built This

Many prospecting tools optimize for volume before relevance. This project explores a different workflow: start from public GitHub repository evidence, qualify carefully, draft respectfully, and keep a human reviewer in control before any outreach happens.

The MVP is designed for learning, local experimentation, and transparent open-source collaboration. It is not a mass outreach system.

## Core Features

- Search public GitHub repositories by query.
- Save public repository metadata locally.
- Fetch and store public README text.
- Extract simple rule-based README signals.
- Calculate fit, momentum, pain, contactability, and respect-risk scores.
- Save qualification runs for later review.
- Generate local, rule-based outreach email drafts without an external LLM.
- Run a message quality gate on drafts.
- Manually approve or reject drafts.
- Track manual pipeline events such as drafted, approved, sent, replied, and opt-out.
- View simple pipeline analytics.

## What This Project Does Not Do

- It does not send email automatically.
- It does not integrate with Gmail, Outlook, or other inboxes.
- It does not use an external LLM.
- It does not scrape private data.
- It does not automate GitHub stars, issues, discussions, or promotional comments.
- It does not post outreach to GitHub issues or discussions.
- It does not replace human review or consent-aware outreach judgment.

## Tech Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- Prisma
- SQLite for the local MVP
- Zod

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a local environment file:

   ```bash
   cp .env.example .env
   ```

   On Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Create the SQLite database and generate Prisma Client:

   ```bash
   npm run db:migrate
   ```

4. Seed the database with demo projects:

   ```bash
   npm run db:seed
   ```

5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open `http://localhost:3000`.

## Environment Variables

Copy `.env.example` to `.env` or `.env.local`.

```env
DATABASE_URL="file:./dev.db"
GITHUB_TOKEN=
```

- `DATABASE_URL` points Prisma at the local SQLite database.
- `GITHUB_TOKEN` is optional. It can improve GitHub API rate limits for public repository search and README fetching.

Never commit real API keys, tokens, private contacts, or private customer data.

## Database Scripts

- `npm run db:migrate` applies checked-in SQLite migrations and generates Prisma Client.
- `npm run db:seed` adds demo projects.
- `npm run db:studio` opens Prisma Studio for local database browsing.

## Ethical Use Policy

Use this project only for respectful, evidence-based outreach workflows.

- Review every draft manually before using it.
- Contact people only through appropriate channels.
- Do not use GitHub issues or discussions for promotional outreach.
- Do not send bulk unsolicited email.
- Do not scrape private data or infer private contact details.
- Honor opt-outs immediately.
- Keep outreach specific, low-pressure, and easy to decline.

See [docs/ethical-outreach-policy.md](docs/ethical-outreach-policy.md) for the full policy.

## Roadmap

- Improve repository search filters and saved project management.
- Add clearer qualification history views.
- Add editable draft review workflows.
- Add export support for manually reviewed drafts.
- Add tests for scoring, draft generation, quality gates, and analytics.
- Add authentication and multi-user permissions if the project moves beyond local MVP use.

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [SECURITY.md](SECURITY.md) before opening an issue or pull request.

## License

MIT. See [LICENSE](LICENSE).
