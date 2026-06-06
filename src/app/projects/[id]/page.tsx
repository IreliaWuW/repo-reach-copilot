import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import {
  analyzeProject,
  approveOutreachDraft,
  generateOutreachDraft,
  recordOutreachEvent,
  rejectOutreachDraft,
  saveQualificationRun,
} from "@/app/projects/[id]/actions";
import { AnalyzeButton } from "@/app/projects/[id]/AnalyzeButton";
import { runMessageQualityGate } from "@/lib/message-quality-gate";
import { simpleSignalKinds } from "@/lib/project-analysis";
import { calculateQualificationScores } from "@/lib/qualification-scoring";
import { prisma } from "@/lib/prisma";

const numberFormatter = new Intl.NumberFormat("en-US");
const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const signalLabels: Record<string, string> = {
  HAS_HOMEPAGE: "hasHomepage",
  HAS_DOCS: "hasDocs",
  HAS_RECENT_ACTIVITY: "hasRecentActivity",
  HAS_CLEAR_USE_CASE: "hasClearUseCase",
  HAS_COMMUNITY_LINKS: "hasCommunityLinks",
  HAS_PRICING_OR_COMMERCIAL_LINK: "hasPricingOrCommercialLink",
};

type ProjectPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type ReasoningKey =
  | "fitScore"
  | "momentumScore"
  | "painScore"
  | "contactabilityScore"
  | "respectRiskScore";

type SavedReasoning = Partial<Record<ReasoningKey, string>>;

function getSingleParam(
  searchParams: Record<string, string | string[] | undefined>,
  key: string,
) {
  const value = searchParams[key];
  return Array.isArray(value) ? value[0] : value;
}

function formatNumber(value: number) {
  return numberFormatter.format(value);
}

function formatDate(value: Date | null) {
  if (!value) {
    return "Unknown";
  }

  return dateFormatter.format(value);
}

function formatDraftStatus(status: string) {
  const labels: Record<string, string> = {
    DRAFT: "draft",
    APPROVED: "approved",
    REJECTED: "rejected",
    SENT_MANUALLY: "sent_manually",
  };

  return labels[status] ?? status.toLowerCase();
}

function getReadmePreview(readmeText: string | null, readmeExcerpt: string | null) {
  const text = readmeText || readmeExcerpt || "";

  if (!text.trim()) {
    return "";
  }

  return text.trim().slice(0, 2400);
}

function getHomepageUrlFromSignals(
  signals: Array<{ evidence: string | null; kind: string; score: number | null }>,
) {
  const homepageSignal = signals.find(
    (signal) => signal.kind === "HAS_HOMEPAGE" && (signal.score ?? 0) > 0,
  );
  const evidence = homepageSignal?.evidence?.trim();

  if (!evidence || !evidence.startsWith("http")) {
    return null;
  }

  return evidence;
}

function parseSavedReasoning(reasoning: string): SavedReasoning {
  try {
    const parsed = JSON.parse(reasoning) as unknown;

    if (!parsed || typeof parsed !== "object") {
      return {};
    }

    return parsed as SavedReasoning;
  } catch {
    return {};
  }
}

async function getProject(projectId: string) {
  await connection();

  return prisma.project.findUnique({
    where: {
      id: projectId,
    },
    include: {
      signals: {
        where: {
          kind: {
            in: simpleSignalKinds,
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      },
      qualificationRuns: {
        orderBy: {
          createdAt: "desc",
        },
        take: 1,
      },
      outreachDrafts: {
        orderBy: {
          createdAt: "desc",
        },
        take: 5,
      },
    },
  });
}

function Notice({
  analyzed,
  approvalBlocked,
  draftApproved,
  draftGenerated,
  draftRejected,
  error,
  eventSaved,
  qualificationSaved,
}: {
  analyzed?: string;
  approvalBlocked?: string;
  draftApproved?: string;
  draftGenerated?: string;
  draftRejected?: string;
  error?: string;
  eventSaved?: string;
  qualificationSaved?: string;
}) {
  if (analyzed) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
        Project analyzed. README text and rule-based signals were saved.
      </div>
    );
  }

  if (qualificationSaved) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
        Qualification run saved.
      </div>
    );
  }

  if (eventSaved) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
        Pipeline event saved.
      </div>
    );
  }

  if (approvalBlocked) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
        Approval blocked. The draft needs a quality score of at least 75; the
        reasons are shown beside the draft below.
      </div>
    );
  }

  if (draftGenerated) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
        Outreach draft generated and saved for manual review.
      </div>
    );
  }

  if (draftApproved) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
        Outreach draft approved.
      </div>
    );
  }

  if (draftRejected) {
    return (
      <div className="rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-700">
        Outreach draft rejected.
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
        Analysis failed. Check the repository URL, GitHub rate limits, or your
        optional `GITHUB_TOKEN`, then try again.
      </div>
    );
  }

  return null;
}

export default async function ProjectPage({
  params,
  searchParams,
}: ProjectPageProps) {
  const [{ id }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);
  const project = await getProject(id);

  if (!project) {
    notFound();
  }

  const readmePreview = getReadmePreview(
    project.readmeText,
    project.readmeExcerpt,
  );
  const analyzed = getSingleParam(resolvedSearchParams, "analyzed");
  const approvalBlocked = getSingleParam(
    resolvedSearchParams,
    "approvalBlocked",
  );
  const draftApproved = getSingleParam(resolvedSearchParams, "draftApproved");
  const draftGenerated = getSingleParam(resolvedSearchParams, "draftGenerated");
  const draftRejected = getSingleParam(resolvedSearchParams, "draftRejected");
  const error = getSingleParam(resolvedSearchParams, "error");
  const eventSaved = getSingleParam(resolvedSearchParams, "eventSaved");
  const qualificationSaved = getSingleParam(
    resolvedSearchParams,
    "qualificationSaved",
  );
  const homepageUrl = getHomepageUrlFromSignals(project.signals);
  const qualificationScores = calculateQualificationScores({
    project: {
      name: project.name,
      owner: project.owner,
      description: project.description,
      stars: project.stars,
      forks: project.forks,
      language: project.primaryLanguage,
      lastPushedAt: project.lastPushedAt,
      openIssues: project.openIssues,
      homepageUrl,
      repoUrl: project.githubUrl,
    },
    readmeText: project.readmeText,
    signals: project.signals.map((signal) => ({
      label: signal.kind,
      text: signal.summary,
      value: signal.evidence ?? "",
    })),
  });
  const isQualified =
    qualificationScores.fitScore >= 60 &&
    qualificationScores.respectRiskScore <= 50;
  const scoreCards = [
    {
      label: "Fit",
      score: qualificationScores.fitScore,
      reasoning: qualificationScores.reasoning.fitScore,
    },
    {
      label: "Momentum",
      score: qualificationScores.momentumScore,
      reasoning: qualificationScores.reasoning.momentumScore,
    },
    {
      label: "Pain",
      score: qualificationScores.painScore,
      reasoning: qualificationScores.reasoning.painScore,
    },
    {
      label: "Contactability",
      score: qualificationScores.contactabilityScore,
      reasoning: qualificationScores.reasoning.contactabilityScore,
    },
    {
      label: "Respect risk",
      score: qualificationScores.respectRiskScore,
      reasoning: qualificationScores.reasoning.respectRiskScore,
    },
  ];
  const latestQualificationRun = project.qualificationRuns[0] ?? null;
  const latestRunReasoning = latestQualificationRun
    ? parseSavedReasoning(latestQualificationRun.reasoning)
    : {};
  const latestRunScoreCards = latestQualificationRun
    ? [
        {
          label: "Fit",
          score: latestQualificationRun.fitScore,
          reasoning: latestRunReasoning.fitScore ?? latestQualificationRun.summary,
        },
        {
          label: "Momentum",
          score: latestQualificationRun.momentumScore,
          reasoning:
            latestRunReasoning.momentumScore ?? latestQualificationRun.summary,
        },
        {
          label: "Pain",
          score: latestQualificationRun.painScore,
          reasoning: latestRunReasoning.painScore ?? latestQualificationRun.summary,
        },
        {
          label: "Contactability",
          score: latestQualificationRun.contactabilityScore,
          reasoning:
            latestRunReasoning.contactabilityScore ??
            latestQualificationRun.summary,
        },
        {
          label: "Respect risk",
          score: latestQualificationRun.respectRiskScore,
          reasoning:
            latestRunReasoning.respectRiskScore ??
            latestQualificationRun.summary,
        },
      ]
    : [];
  const draftQualityProject = {
    name: project.name,
    owner: project.owner,
    repoName: project.repoName,
    description: project.description,
    stars: project.stars,
    forks: project.forks,
    openIssues: project.openIssues,
    primaryLanguage: project.primaryLanguage,
    githubUrl: project.githubUrl,
  };
  const draftQualitySignals = project.signals.map((signal) => ({
    evidence: signal.evidence,
    score: signal.score,
    summary: signal.summary,
  }));
  const draftsWithQuality = project.outreachDrafts.map((draft) => ({
    draft,
    approvalBlocked: approvalBlocked === draft.id,
    qualityGate: runMessageQualityGate({
      subject: draft.subject,
      body: draft.body,
      project: draftQualityProject,
      signals: draftQualitySignals,
      isFirstMessage: true,
    }),
  }));

  return (
    <main className="min-h-screen bg-stone-50 text-zinc-950">
      <section className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-5 py-8 sm:px-8 lg:px-10">
          <div className="flex flex-wrap gap-3 text-sm font-medium">
            <Link
              className="text-emerald-700 underline-offset-4 hover:underline"
              href="/"
            >
              Back to dashboard
            </Link>
            <Link
              className="text-zinc-600 underline-offset-4 hover:text-emerald-700 hover:underline"
              href="/search"
            >
              Search repositories
            </Link>
            <Link
              className="text-zinc-600 underline-offset-4 hover:text-emerald-700 hover:underline"
              href="/analytics"
            >
              Analytics
            </Link>
          </div>

          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <p className="text-sm font-medium text-emerald-700">
                Saved project
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <h1 className="text-4xl font-semibold">{project.name}</h1>
                {isQualified ? (
                  <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800">
                    Qualified
                  </span>
                ) : null}
              </div>
              <p className="mt-3 max-w-3xl text-base leading-7 text-zinc-600">
                {project.description ?? "No description captured yet."}
              </p>
            </div>

            <form action={analyzeProject}>
              <input name="projectId" type="hidden" value={project.id} />
              <AnalyzeButton />
            </form>
          </div>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-6xl gap-6 px-5 py-8 sm:px-8 lg:px-10">
        <Notice
          analyzed={analyzed}
          approvalBlocked={approvalBlocked}
          draftApproved={draftApproved}
          draftGenerated={draftGenerated}
          draftRejected={draftRejected}
          error={error}
          eventSaved={eventSaved}
          qualificationSaved={qualificationSaved}
        />

        <section className="grid gap-4 rounded-lg border border-zinc-200 bg-white p-5 shadow-sm md:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-sm font-medium text-zinc-500">Owner</p>
            <p className="mt-2 text-lg font-semibold">{project.owner}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-zinc-500">Stars</p>
            <p className="mt-2 text-lg font-semibold">
              {formatNumber(project.stars)}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-zinc-500">Forks</p>
            <p className="mt-2 text-lg font-semibold">
              {formatNumber(project.forks)}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-zinc-500">Language</p>
            <p className="mt-2 text-lg font-semibold">
              {project.primaryLanguage ?? "Unknown"}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-zinc-500">Open issues</p>
            <p className="mt-2 text-lg font-semibold">
              {formatNumber(project.openIssues)}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-zinc-500">Last pushed</p>
            <p className="mt-2 text-lg font-semibold">
              {formatDate(project.lastPushedAt)}
            </p>
          </div>
          <div className="md:col-span-2">
            <p className="text-sm font-medium text-zinc-500">Repo URL</p>
            <a
              className="mt-2 block break-all text-lg font-semibold text-emerald-700 underline-offset-4 hover:underline"
              href={project.githubUrl}
              rel="noreferrer"
              target="_blank"
            >
              {project.githubUrl}
            </a>
          </div>
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div>
              <h2 className="text-2xl font-semibold">Qualification scores</h2>
              <p className="mt-2 text-sm text-zinc-600">
                These are calculated live from saved project data and signals.
              </p>
            </div>
            <form action={saveQualificationRun}>
              <input name="projectId" type="hidden" value={project.id} />
              <button
                className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                type="submit"
              >
                Save qualification run
              </button>
            </form>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-5">
            {scoreCards.map((scoreCard) => (
              <div
                className="rounded-lg border border-zinc-200 bg-stone-50 p-4"
                key={scoreCard.label}
              >
                <p className="text-sm font-medium text-zinc-500">
                  {scoreCard.label}
                </p>
                <p className="mt-2 text-3xl font-semibold">
                  {scoreCard.score}
                </p>
                <p className="mt-3 text-sm leading-6 text-zinc-700">
                  {scoreCard.reasoning}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 className="text-2xl font-semibold">
            Latest saved qualification run
          </h2>

          {latestQualificationRun ? (
            <>
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                <div>
                  <p className="text-sm font-medium text-zinc-500">Saved</p>
                  <p className="mt-2 text-lg font-semibold">
                    {formatDate(latestQualificationRun.createdAt)}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-zinc-500">Status</p>
                  <p className="mt-2 text-lg font-semibold">
                    {latestQualificationRun.status}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-zinc-500">
                    Overall score
                  </p>
                  <p className="mt-2 text-lg font-semibold">
                    {latestQualificationRun.overallScore}
                  </p>
                </div>
              </div>
              <div className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-5">
                {latestRunScoreCards.map((scoreCard) => (
                  <div
                    className="rounded-lg border border-zinc-200 bg-stone-50 p-4"
                    key={scoreCard.label}
                  >
                    <p className="text-sm font-medium text-zinc-500">
                      {scoreCard.label}
                    </p>
                    <p className="mt-2 text-3xl font-semibold">
                      {scoreCard.score}
                    </p>
                    <p className="mt-3 text-sm leading-6 text-zinc-700">
                      {scoreCard.reasoning}
                    </p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-5 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
              No qualification run has been saved yet.
            </p>
          )}
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div>
              <h2 className="text-2xl font-semibold">Outreach drafts</h2>
              <p className="mt-2 text-sm text-zinc-600">
                Drafts are generated locally from saved repo details and signals.
              </p>
            </div>
            <form action={generateOutreachDraft}>
              <input name="projectId" type="hidden" value={project.id} />
              <button
                className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                type="submit"
              >
                Generate outreach draft
              </button>
            </form>
          </div>

          {draftsWithQuality.length > 0 ? (
            <ul className="mt-5 grid gap-4">
              {draftsWithQuality.map(({ approvalBlocked, draft, qualityGate }) => (
                <li
                  className={`rounded-lg border p-4 ${
                    approvalBlocked
                      ? "border-rose-200 bg-rose-50"
                      : "border-zinc-200 bg-stone-50"
                  }`}
                  key={draft.id}
                >
                  <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold">
                          {draft.subject}
                        </h3>
                        <span className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-600">
                          {formatDraftStatus(draft.status)}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-zinc-500">
                        Saved {formatDate(draft.createdAt)}
                      </p>
                    </div>

                    {draft.status === "DRAFT" ? (
                      <div className="flex gap-2">
                        <form action={approveOutreachDraft}>
                          <input
                            name="projectId"
                            type="hidden"
                            value={project.id}
                          />
                          <input name="draftId" type="hidden" value={draft.id} />
                          <button
                            className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
                            type="submit"
                          >
                            Approve
                          </button>
                        </form>
                        <form action={rejectOutreachDraft}>
                          <input
                            name="projectId"
                            type="hidden"
                            value={project.id}
                          />
                          <input name="draftId" type="hidden" value={draft.id} />
                          <button
                            className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
                            type="submit"
                          >
                            Reject
                          </button>
                        </form>
                      </div>
                    ) : null}
                  </div>
                  <pre className="mt-4 whitespace-pre-wrap rounded-md border border-zinc-200 bg-white p-4 text-sm leading-6 text-zinc-800">
                    {draft.body}
                  </pre>
                  <div className="mt-4 rounded-md border border-zinc-200 bg-white p-4">
                    <p className="text-sm font-semibold text-zinc-700">
                      Pipeline events
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <form action={recordOutreachEvent}>
                        <input
                          name="projectId"
                          type="hidden"
                          value={project.id}
                        />
                        <input name="draftId" type="hidden" value={draft.id} />
                        <input name="eventAction" type="hidden" value="sent" />
                        <button
                          className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
                          type="submit"
                        >
                          Mark as manually sent
                        </button>
                      </form>
                      <form action={recordOutreachEvent}>
                        <input
                          name="projectId"
                          type="hidden"
                          value={project.id}
                        />
                        <input name="draftId" type="hidden" value={draft.id} />
                        <input
                          name="eventAction"
                          type="hidden"
                          value="replied"
                        />
                        <button
                          className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
                          type="submit"
                        >
                          Mark as replied
                        </button>
                      </form>
                      <form action={recordOutreachEvent}>
                        <input
                          name="projectId"
                          type="hidden"
                          value={project.id}
                        />
                        <input name="draftId" type="hidden" value={draft.id} />
                        <input
                          name="eventAction"
                          type="hidden"
                          value="notInterested"
                        />
                        <button
                          className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
                          type="submit"
                        >
                          Mark as not interested
                        </button>
                      </form>
                      <form action={recordOutreachEvent}>
                        <input
                          name="projectId"
                          type="hidden"
                          value={project.id}
                        />
                        <input name="draftId" type="hidden" value={draft.id} />
                        <input
                          name="eventAction"
                          type="hidden"
                          value="optOut"
                        />
                        <button
                          className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-100"
                          type="submit"
                        >
                          Mark as opt-out
                        </button>
                      </form>
                    </div>
                  </div>
                  <div className="mt-4 rounded-md border border-zinc-200 bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-zinc-500">
                          Message quality gate
                        </p>
                        <p className="mt-1 text-2xl font-semibold">
                          {qualityGate.qualityScore}
                        </p>
                      </div>
                      <span
                        className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                          qualityGate.passed
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-rose-200 bg-rose-50 text-rose-800"
                        }`}
                      >
                        {qualityGate.passed ? "Passed" : "Blocked"}
                      </span>
                    </div>

                    {qualityGate.problems.length > 0 ? (
                      <div className="mt-4">
                        <p className="text-sm font-semibold text-rose-900">
                          Problems
                        </p>
                        <ul className="mt-2 grid gap-2 text-sm leading-6 text-rose-900">
                          {qualityGate.problems.map((problem) => (
                            <li key={problem}>{problem}</li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <p className="mt-4 text-sm leading-6 text-emerald-800">
                        No blocking quality problems found.
                      </p>
                    )}

                    <div className="mt-4">
                      <p className="text-sm font-semibold text-zinc-700">
                        Suggested edits and reminders
                      </p>
                      <ul className="mt-2 grid gap-2 text-sm leading-6 text-zinc-600">
                        {qualityGate.suggestedEdits.map((suggestion) => (
                          <li key={suggestion}>{suggestion}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
              No outreach drafts have been generated yet.
            </p>
          )}
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-2 md:flex-row md:items-center">
            <div>
              <h2 className="text-2xl font-semibold">README preview</h2>
              <p className="mt-2 text-sm text-zinc-600">
                The full README is stored locally after analysis.
              </p>
            </div>
            <p className="text-sm text-zinc-500">
              {project.readmeText
                ? `${formatNumber(project.readmeText.length)} characters stored`
                : "Not fetched yet"}
            </p>
          </div>

          {readmePreview ? (
            <pre className="mt-5 max-h-[420px] overflow-auto rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm leading-6 text-zinc-800 whitespace-pre-wrap">
              {readmePreview}
            </pre>
          ) : (
            <p className="mt-5 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
              No README text has been stored yet. Use Analyze project to fetch
              the README and extract simple signals.
            </p>
          )}
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 className="text-2xl font-semibold">Rule-based signals</h2>
          <p className="mt-2 text-sm text-zinc-600">
            These are simple checks for now, not LLM analysis.
          </p>

          {project.signals.length > 0 ? (
            <ul className="mt-5 grid gap-3 md:grid-cols-2">
              {project.signals.map((signal) => {
                const matched = (signal.score ?? 0) > 0;

                return (
                  <li
                    className="rounded-lg border border-zinc-200 bg-stone-50 p-4"
                    key={signal.id}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-base font-semibold">
                        {signalLabels[signal.kind] ?? signal.kind}
                      </h3>
                      <span
                        className={`rounded-md border px-2 py-1 text-xs font-medium ${
                          matched
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : "border-zinc-200 bg-white text-zinc-600"
                        }`}
                      >
                        {matched ? "Yes" : "No"}
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-zinc-700">
                      {signal.summary}
                    </p>
                    {signal.evidence ? (
                      <p className="mt-3 text-xs leading-5 text-zinc-500">
                        Evidence: {signal.evidence}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-5 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
              No rule-based signals are stored yet. Run Analyze project to
              create them.
            </p>
          )}
        </section>
      </section>
    </main>
  );
}
