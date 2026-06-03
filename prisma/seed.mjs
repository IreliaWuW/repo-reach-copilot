import { DatabaseSync } from "node:sqlite";

import { getDatabasePath } from "./database-url.mjs";

const demoProjectIds = [
  "demo-orbit-board",
  "demo-maintainer-map",
  "demo-quietqueue",
];

const demoProjects = [
  {
    project: {
      id: "demo-orbit-board",
      owner: "acme-labs",
      repoName: "orbit-board",
      name: "acme-labs/orbit-board",
      githubUrl: "https://github.com/acme-labs/orbit-board",
      description:
        "A fake kanban board for distributed product teams coordinating GitHub work.",
      primaryLanguage: "TypeScript",
      stars: 418,
      forks: 32,
      openIssues: 18,
      lastPushedAt: "2026-05-22T14:20:00.000Z",
      readmeExcerpt:
        "Orbit Board syncs repository issues into focused team lanes and highlights stale handoffs.",
      stage: "DRAFTED",
      qualificationStatus: "QUALIFIED",
      createdAt: "2026-05-23T10:00:00.000Z",
      updatedAt: "2026-05-23T10:30:00.000Z",
    },
    signals: [
      {
        id: "demo-orbit-board-signal-fit",
        kind: "FIT",
        score: 87,
        summary: "GitHub-native team workflow with clear sales-relevant usage.",
        evidence: "README mentions issue sync, stale handoffs, and team lanes.",
      },
      {
        id: "demo-orbit-board-signal-respect",
        kind: "RESPECT_RISK",
        score: 18,
        summary: "Low respect risk because the repo documents active maintainers.",
        evidence: "Maintainers ask contributors to open thoughtful pull requests.",
      },
    ],
    qualificationRun: {
      id: "demo-orbit-board-run-1",
      fitScore: 87,
      momentumScore: 74,
      painScore: 69,
      contactabilityScore: 62,
      respectRiskScore: 18,
      overallScore: 78,
      status: "QUALIFIED",
      summary:
        "Strong fit for respectful outreach because the repo shows momentum and a concrete workflow pain.",
    },
    drafts: [
      {
        id: "demo-orbit-board-draft-1",
        subject: "Idea inspired by Orbit Board's stale handoff workflow",
        body:
          "Hi team,\n\nI noticed Orbit Board calls out stale handoffs and GitHub issue sync in the README. That seems like a thoughtful place to reduce coordination drag without adding another heavy workflow.\n\nWould it be useful if I shared a short idea around turning those signals into reviewer-friendly outreach notes?\n\nNo worries if this is not a priority.",
        status: "NEEDS_REVIEW",
        recipientName: "Orbit Board maintainers",
        recipientEmail: null,
      },
    ],
    events: [
      {
        id: "demo-orbit-board-event-found",
        draftId: null,
        type: "FOUND",
        note: "Found through a fake GitHub search for TypeScript workflow tools.",
      },
      {
        id: "demo-orbit-board-event-qualified",
        draftId: null,
        type: "QUALIFIED",
        note: "Demo qualification score crossed the MVP threshold.",
      },
      {
        id: "demo-orbit-board-event-drafted",
        draftId: "demo-orbit-board-draft-1",
        type: "DRAFTED",
        note: "Draft created for manual review only.",
      },
    ],
  },
  {
    project: {
      id: "demo-maintainer-map",
      owner: "northstar-dev",
      repoName: "maintainer-map",
      name: "northstar-dev/maintainer-map",
      githubUrl: "https://github.com/northstar-dev/maintainer-map",
      description:
        "A fake CLI that summarizes open-source maintainer workload across repositories.",
      primaryLanguage: "Go",
      stars: 146,
      forks: 11,
      openIssues: 7,
      lastPushedAt: "2026-04-18T09:45:00.000Z",
      readmeExcerpt:
        "Maintainer Map groups review queues, stale issues, and release blockers into a weekly snapshot.",
      stage: "QUALIFIED",
      qualificationStatus: "QUALIFIED",
      createdAt: "2026-04-20T09:00:00.000Z",
      updatedAt: "2026-04-20T09:15:00.000Z",
    },
    signals: [
      {
        id: "demo-maintainer-map-signal-momentum",
        kind: "MOMENTUM",
        score: 71,
        summary: "Recent updates and a manageable issue queue suggest active care.",
        evidence: "The demo metadata shows a push within the last two months.",
      },
      {
        id: "demo-maintainer-map-signal-pain",
        kind: "PAIN",
        score: 76,
        summary: "The README names release blockers and review queues directly.",
        evidence: "Weekly snapshot language points to recurring coordination pain.",
      },
    ],
    qualificationRun: {
      id: "demo-maintainer-map-run-1",
      fitScore: 81,
      momentumScore: 71,
      painScore: 76,
      contactabilityScore: 55,
      respectRiskScore: 24,
      overallScore: 73,
      status: "QUALIFIED",
      summary:
        "Qualified because the repo has a visible maintainer-workload pain and moderate contactability.",
    },
    drafts: [],
    events: [
      {
        id: "demo-maintainer-map-event-found",
        draftId: null,
        type: "FOUND",
        note: "Found in demo seed data.",
      },
      {
        id: "demo-maintainer-map-event-qualified",
        draftId: null,
        type: "QUALIFIED",
        note: "Ready for a reviewer to decide whether a draft is appropriate.",
      },
    ],
  },
  {
    project: {
      id: "demo-quietqueue",
      owner: "example-cloud",
      repoName: "quietqueue",
      name: "example-cloud/quietqueue",
      githubUrl: "https://github.com/example-cloud/quietqueue",
      description:
        "A fake background job queue focused on low-noise alerts for small platform teams.",
      primaryLanguage: "Python",
      stars: 92,
      forks: 8,
      openIssues: 24,
      lastPushedAt: "2026-02-03T18:10:00.000Z",
      readmeExcerpt:
        "QuietQueue reduces alert fatigue by grouping retries, failures, and owner handoffs.",
      stage: "FOUND",
      qualificationStatus: "NEEDS_REVIEW",
      createdAt: "2026-02-05T12:00:00.000Z",
      updatedAt: "2026-02-05T12:10:00.000Z",
    },
    signals: [
      {
        id: "demo-quietqueue-signal-contact",
        kind: "CONTACTABILITY",
        score: 39,
        summary: "Contact path is unclear, so outreach needs extra caution.",
        evidence: "No public maintainer contact is included in the demo README excerpt.",
      },
      {
        id: "demo-quietqueue-signal-respect",
        kind: "RESPECT_RISK",
        score: 63,
        summary: "Higher risk because the repo appears small and may be volunteer-run.",
        evidence: "Stars and forks are modest, with a larger open issue count.",
      },
    ],
    qualificationRun: {
      id: "demo-quietqueue-run-1",
      fitScore: 68,
      momentumScore: 46,
      painScore: 70,
      contactabilityScore: 39,
      respectRiskScore: 63,
      overallScore: 58,
      status: "NEEDS_REVIEW",
      summary:
        "Needs review because the pain signal is real but contactability and respect risk need human judgment.",
    },
    drafts: [],
    events: [
      {
        id: "demo-quietqueue-event-found",
        draftId: null,
        type: "FOUND",
        note: "Found in demo seed data and left for manual qualification review.",
      },
    ],
  },
];

const db = new DatabaseSync(getDatabasePath());
db.exec("PRAGMA foreign_keys = ON");
db.exec("BEGIN");

try {
  db.prepare("DELETE FROM Project WHERE id IN (?, ?, ?)").run(...demoProjectIds);

  const insertProject = db.prepare(`
    INSERT INTO Project (
      id,
      owner,
      repoName,
      name,
      githubUrl,
      description,
      primaryLanguage,
      stars,
      forks,
      openIssues,
      lastPushedAt,
      readmeExcerpt,
      stage,
      qualificationStatus,
      createdAt,
      updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertSignal = db.prepare(`
    INSERT INTO Signal (
      id,
      projectId,
      kind,
      score,
      summary,
      evidence
    ) VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertQualificationRun = db.prepare(`
    INSERT INTO QualificationRun (
      id,
      projectId,
      fitScore,
      momentumScore,
      painScore,
      contactabilityScore,
      respectRiskScore,
      overallScore,
      status,
      summary
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertDraft = db.prepare(`
    INSERT INTO OutreachDraft (
      id,
      projectId,
      subject,
      body,
      status,
      recipientName,
      recipientEmail,
      createdAt,
      updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertEvent = db.prepare(`
    INSERT INTO OutreachEvent (
      id,
      projectId,
      draftId,
      type,
      note
    ) VALUES (?, ?, ?, ?, ?)
  `);

  for (const demo of demoProjects) {
    const project = demo.project;

    insertProject.run(
      project.id,
      project.owner,
      project.repoName,
      project.name,
      project.githubUrl,
      project.description,
      project.primaryLanguage,
      project.stars,
      project.forks,
      project.openIssues,
      project.lastPushedAt,
      project.readmeExcerpt,
      project.stage,
      project.qualificationStatus,
      project.createdAt,
      project.updatedAt,
    );

    for (const signal of demo.signals) {
      insertSignal.run(
        signal.id,
        project.id,
        signal.kind,
        signal.score,
        signal.summary,
        signal.evidence,
      );
    }

    const run = demo.qualificationRun;
    insertQualificationRun.run(
      run.id,
      project.id,
      run.fitScore,
      run.momentumScore,
      run.painScore,
      run.contactabilityScore,
      run.respectRiskScore,
      run.overallScore,
      run.status,
      run.summary,
    );

    for (const draft of demo.drafts) {
      insertDraft.run(
        draft.id,
        project.id,
        draft.subject,
        draft.body,
        draft.status,
        draft.recipientName,
        draft.recipientEmail,
        project.createdAt,
        project.updatedAt,
      );
    }

    for (const event of demo.events) {
      insertEvent.run(
        event.id,
        project.id,
        event.draftId,
        event.type,
        event.note,
      );
    }
  }

  db.exec("COMMIT");
  console.log("Seeded 3 demo projects for Repo Reach Copilot.");
} catch (error) {
  db.exec("ROLLBACK");
  throw error;
} finally {
  db.close();
}
