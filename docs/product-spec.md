# Product Spec

## Project Name

Repo Reach Copilot

## One-Line Pitch

A GitHub-first copilot for finding public repositories, qualifying fit, and drafting respectful outreach for manual review.

## Problem

Prospecting workflows often reward speed and volume over relevance, consent, and specificity. Open-source maintainers and project teams should not receive vague or automated promotional messages.

Repo Reach Copilot explores a slower workflow: use public repository evidence, score fit and risk, generate concrete drafts, and require human review before any outreach happens.

## Goals

- Help users search and save public GitHub repositories.
- Fetch public repository metadata and README content.
- Surface simple rule-based signals.
- Score fit, momentum, pain, contactability, and respect risk.
- Generate concise, evidence-based outreach drafts without an external LLM.
- Gate drafts with basic quality and respect checks.
- Track manual pipeline events.
- Show simple analytics for the local pipeline.

## Non-Goals

- No automatic email sending.
- No Gmail, Outlook, or inbox integration.
- No external LLM dependency.
- No bulk outreach.
- No automated GitHub stars, issues, discussions, or promotional comments.
- No scraping of private data.
- No private contact enrichment.

## Primary User

A founder, developer advocate, or small team member who wants to review public GitHub projects carefully before writing low-pressure, evidence-based outreach.

## Core Workflow

1. Search public GitHub repositories.
2. Save a project locally.
3. Analyze the project to fetch README text and rule-based signals.
4. Review qualification scores and reasoning.
5. Save a qualification run.
6. Generate a local outreach draft.
7. Review the message quality gate.
8. Approve or reject the draft manually.
9. Record manual events such as sent, replied, not interested, or opt-out.
10. Review analytics.

## Data Model Summary

- `Project`: public GitHub repository metadata and current pipeline stage.
- `Signal`: rule-based findings and evidence.
- `QualificationRun`: saved scoring snapshot.
- `OutreachDraft`: generated draft and review status.
- `OutreachEvent`: manual pipeline events.

## Safety Requirements

- All outreach drafts must be manually reviewed.
- Drafts should cite concrete project evidence.
- Drafts should include a low-pressure CTA.
- Drafts should include an opt-out line.
- The app must not send email automatically.
- The app must not encourage promotional GitHub issue or discussion posts.

## Success Criteria

- A new contributor can run the project locally from the README.
- A reviewer can generate and evaluate a draft without external services other than optional GitHub API access.
- The app makes respectful behavior visible in the product flow.
- No real secrets or private contact data are required for demo use.
