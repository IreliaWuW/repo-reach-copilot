# Repo Reach Copilot

Repo Reach Copilot is an open-source MVP for GitHub-first prospecting and
respectful outreach draft review.

Milestone 1 creates the local data model, a seeded SQLite database, and a simple
dashboard. It does not send email, automate GitHub actions, or add
authentication.

## Tech Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- Prisma
- SQLite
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

4. Seed the database with three demo projects:

   ```bash
   npm run db:seed
   ```

5. Start the app:

   ```bash
   npm run dev
   ```

6. Open http://localhost:3000.

## Database Scripts

- `npm run db:migrate` applies checked-in SQLite migrations and generates
  Prisma Client.
- `npm run db:seed` adds three fake demo projects.
- `npm run db:studio` opens Prisma Studio for browsing local data.

## Data Model

- `Project` stores public GitHub repository metadata and the current pipeline
  stage.
- `Signal` stores fit, momentum, pain, contactability, and respect-risk notes.
- `QualificationRun` stores scoring results from one analysis pass.
- `OutreachDraft` stores a human-reviewed draft. It does not send anything.
- `OutreachEvent` stores manual pipeline events such as found, qualified,
  drafted, approved, sent, replied, and opt-out.

## Safety Notes

- No bulk auto-send exists in this MVP.
- No real email sending exists in this MVP.
- No authentication exists yet.
- Do not hardcode secrets. Use environment variables instead.
- Keep local `.env`, `.env.local`, and SQLite database files out of git.
