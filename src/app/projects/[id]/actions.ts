"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  buildReadmeExcerpt,
  extractSimpleSignals,
  fetchGitHubReadme,
  fetchGitHubRepositoryDetails,
  simpleSignalKinds,
} from "@/lib/project-analysis";
import { runMessageQualityGate } from "@/lib/message-quality-gate";
import { calculateQualificationScores } from "@/lib/qualification-scoring";
import { prisma } from "@/lib/prisma";

function getProjectPath(
  projectId: string,
  status:
    | "analyzed"
    | "approvalBlocked"
    | "draftApproved"
    | "draftGenerated"
    | "draftRejected"
    | "error"
    | "eventSaved"
    | "qualificationSaved",
) {
  return `/projects/${projectId}?${status}=1`;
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

function calculateOverallScore(scores: {
  contactabilityScore: number;
  fitScore: number;
  momentumScore: number;
  painScore: number;
  respectRiskScore: number;
}) {
  return Math.round(
    (scores.fitScore +
      scores.momentumScore +
      scores.painScore +
      scores.contactabilityScore +
      (100 - scores.respectRiskScore)) /
      5,
  );
}

function buildQualificationSummary(scores: {
  contactabilityScore: number;
  fitScore: number;
  momentumScore: number;
  painScore: number;
  respectRiskScore: number;
}) {
  return `Fit ${scores.fitScore}, momentum ${scores.momentumScore}, pain ${scores.painScore}, contactability ${scores.contactabilityScore}, respect risk ${scores.respectRiskScore}.`;
}

function getCleanEvidence(signal: { evidence: string | null; summary: string }) {
  const evidence = signal.evidence?.replace(/\s+/g, " ").trim();

  if (
    evidence &&
    !evidence.toLowerCase().startsWith("checked ") &&
    evidence.length <= 180
  ) {
    return evidence;
  }

  return signal.summary.replace(/\s+/g, " ").trim();
}

function getBestDraftEvidence(
  signals: Array<{
    evidence: string | null;
    kind: string;
    score: number | null;
    summary: string;
  }>,
  fallback: string | null,
) {
  const matchedSignal = signals.find((signal) => (signal.score ?? 0) > 0);

  if (matchedSignal) {
    return getCleanEvidence(matchedSignal);
  }

  return fallback?.replace(/\s+/g, " ").trim() || "the repository has public project details on GitHub";
}

function generateOutreachDraftText(project: {
  description: string | null;
  forks: number;
  name: string;
  openIssues: number;
  owner: string;
  primaryLanguage: string | null;
  repoName: string;
  stars: number;
}, evidence: string, scores: {
  contactabilityScore: number;
  fitScore: number;
  respectRiskScore: number;
}) {
  const languageDetail = project.primaryLanguage
    ? `${project.primaryLanguage} repo`
    : "public repo";
  const repoDetail = `${project.name} is a ${languageDetail} with ${project.stars} stars, ${project.forks} forks, and ${project.openIssues} open issues.`;
  const cautionLine =
    scores.respectRiskScore > 50
      ? "I wanted to keep this especially low-pressure because the repo may need careful, respectful timing."
      : "I wanted to keep this short and specific.";

  return {
    subject: `Small idea after reading ${project.repoName}`,
    body: `Hi ${project.owner} maintainers,

I was reading through ${project.repoName}. ${repoDetail}

One specific thing that stood out: ${evidence}

${cautionLine} Based on that, I wondered if a short note about improving the contributor or maintainer handoff around that point would be useful.

Would you be open to me sending one concrete idea for you to accept, ignore, or adapt?

If this kind of outreach is not welcome, just reply "no thanks" and I will not follow up.`,
    summary: `Draft references ${project.repoName}, fit ${scores.fitScore}, contactability ${scores.contactabilityScore}, and respect risk ${scores.respectRiskScore}.`,
  };
}

export async function analyzeProject(formData: FormData) {
  const projectId = formData.get("projectId");

  if (typeof projectId !== "string" || !projectId) {
    redirect("/");
  }

  let redirectPath = getProjectPath(projectId, "error");

  try {
    const project = await prisma.project.findUnique({
      where: {
        id: projectId,
      },
    });

    if (!project) {
      redirectPath = "/";
    } else {
      const [repositoryDetails, readme] = await Promise.all([
        fetchGitHubRepositoryDetails(project.owner, project.repoName),
        fetchGitHubReadme(project.owner, project.repoName),
      ]);
      const readmeText = readme.text;
      const lastPushedAt = repositoryDetails.lastPushedAt
        ? new Date(repositoryDetails.lastPushedAt)
        : project.lastPushedAt;
      const signals = extractSimpleSignals({
        description: repositoryDetails.description ?? project.description,
        homepageUrl: repositoryDetails.homepageUrl,
        lastPushedAt,
        readmeText,
      });

      await prisma.$transaction([
        prisma.project.update({
          where: {
            id: project.id,
          },
          data: {
            description: repositoryDetails.description ?? project.description,
            forks: repositoryDetails.forks,
            lastPushedAt,
            openIssues: repositoryDetails.openIssues,
            primaryLanguage:
              repositoryDetails.primaryLanguage ?? project.primaryLanguage,
            readmeExcerpt: buildReadmeExcerpt(readmeText),
            readmeText,
            stars: repositoryDetails.stars,
          },
        }),
        prisma.signal.deleteMany({
          where: {
            projectId: project.id,
            kind: {
              in: simpleSignalKinds,
            },
          },
        }),
        ...signals.map((signal) =>
          prisma.signal.create({
            data: {
              projectId: project.id,
              kind: signal.kind,
              score: signal.matched ? 100 : 0,
              summary: signal.summary,
              evidence: signal.evidence,
            },
          }),
        ),
      ]);

      revalidatePath("/");
      revalidatePath(`/projects/${project.id}`);
      redirectPath = getProjectPath(project.id, "analyzed");
    }
  } catch (error) {
    console.error("Project analysis failed:", error);
  }

  redirect(redirectPath);
}

export async function generateOutreachDraft(formData: FormData) {
  const projectId = formData.get("projectId");

  if (typeof projectId !== "string" || !projectId) {
    redirect("/");
  }

  let redirectPath = getProjectPath(projectId, "error");

  try {
    const project = await prisma.project.findUnique({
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
      },
    });

    if (!project) {
      redirectPath = "/";
    } else {
      const scores = calculateQualificationScores({
        project: {
          name: project.name,
          owner: project.owner,
          description: project.description,
          stars: project.stars,
          forks: project.forks,
          language: project.primaryLanguage,
          lastPushedAt: project.lastPushedAt,
          openIssues: project.openIssues,
          homepageUrl: getHomepageUrlFromSignals(project.signals),
          repoUrl: project.githubUrl,
        },
        readmeText: project.readmeText,
        signals: project.signals.map((signal) => ({
          label: signal.kind,
          text: signal.summary,
          value: signal.evidence ?? "",
        })),
      });
      const evidence = getBestDraftEvidence(project.signals, project.description);
      const draft = generateOutreachDraftText(project, evidence, scores);

      const outreachDraft = await prisma.outreachDraft.create({
        data: {
          projectId: project.id,
          subject: draft.subject,
          body: draft.body,
          status: "DRAFT",
          recipientName: `${project.owner} maintainers`,
          recipientEmail: null,
        },
      });
      await prisma.outreachEvent.create({
        data: {
          projectId: project.id,
          draftId: outreachDraft.id,
          type: "DRAFTED",
          note: "Outreach draft generated.",
        },
      });

      revalidatePath("/");
      revalidatePath("/analytics");
      revalidatePath(`/projects/${project.id}`);
      redirectPath = getProjectPath(project.id, "draftGenerated");
    }
  } catch (error) {
    console.error("Outreach draft generation failed:", error);
  }

  redirect(redirectPath);
}

async function updateOutreachDraftStatus(
  formData: FormData,
  status: "APPROVED" | "REJECTED",
) {
  const projectId = formData.get("projectId");
  const draftId = formData.get("draftId");

  if (
    typeof projectId !== "string" ||
    !projectId ||
    typeof draftId !== "string" ||
    !draftId
  ) {
    redirect("/");
  }

  let redirectPath = getProjectPath(projectId, "error");
  let shouldUpdateDraft = true;

  try {
    if (status === "APPROVED") {
      const draft = await prisma.outreachDraft.findFirst({
        where: {
          id: draftId,
          projectId,
        },
        include: {
          project: {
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
            },
          },
        },
      });

      if (!draft) {
        redirectPath = "/";
        shouldUpdateDraft = false;
      } else {
        const qualityGate = runMessageQualityGate({
          subject: draft.subject,
          body: draft.body,
          project: {
            name: draft.project.name,
            owner: draft.project.owner,
            repoName: draft.project.repoName,
            description: draft.project.description,
            stars: draft.project.stars,
            forks: draft.project.forks,
            openIssues: draft.project.openIssues,
            primaryLanguage: draft.project.primaryLanguage,
            githubUrl: draft.project.githubUrl,
          },
          signals: draft.project.signals,
          isFirstMessage: true,
        });

        if (qualityGate.qualityScore < 75) {
          revalidatePath(`/projects/${projectId}`);
          redirectPath = `/projects/${projectId}?approvalBlocked=${draftId}`;
          shouldUpdateDraft = false;
        }
      }
    }

    if (shouldUpdateDraft) {
      await prisma.outreachDraft.updateMany({
        where: {
          id: draftId,
          projectId,
        },
        data: {
          status,
        },
      });
      await prisma.outreachEvent.create({
        data: {
          projectId,
          draftId,
          type: status === "APPROVED" ? "APPROVED" : "NOTE",
          note:
            status === "APPROVED"
              ? "Outreach draft approved."
              : "Outreach draft rejected.",
        },
      });

      revalidatePath("/");
      revalidatePath("/analytics");
      revalidatePath(`/projects/${projectId}`);
      redirectPath = getProjectPath(
        projectId,
        status === "APPROVED" ? "draftApproved" : "draftRejected",
      );
    }
  } catch (error) {
    console.error("Outreach draft status update failed:", error);
  }

  redirect(redirectPath);
}

export async function approveOutreachDraft(formData: FormData) {
  await updateOutreachDraftStatus(formData, "APPROVED");
}

export async function rejectOutreachDraft(formData: FormData) {
  await updateOutreachDraftStatus(formData, "REJECTED");
}

export async function recordOutreachEvent(formData: FormData) {
  const projectId = formData.get("projectId");
  const draftId = formData.get("draftId");
  const eventAction = formData.get("eventAction");

  if (typeof projectId !== "string" || !projectId) {
    redirect("/");
  }

  let redirectPath = getProjectPath(projectId, "error");

  try {
    const draftIdValue = typeof draftId === "string" && draftId ? draftId : null;

    if (eventAction === "sent") {
      await prisma.$transaction([
        prisma.outreachEvent.create({
          data: {
            projectId,
            draftId: draftIdValue,
            type: "SENT",
            note: "Marked as manually sent.",
          },
        }),
        ...(draftIdValue
          ? [
              prisma.outreachDraft.updateMany({
                where: {
                  id: draftIdValue,
                  projectId,
                },
                data: {
                  status: "SENT_MANUALLY",
                },
              }),
            ]
          : []),
        prisma.project.update({
          where: {
            id: projectId,
          },
          data: {
            stage: "SENT",
          },
        }),
      ]);
    } else if (eventAction === "replied") {
      await prisma.$transaction([
        prisma.outreachEvent.create({
          data: {
            projectId,
            draftId: draftIdValue,
            type: "REPLIED",
            note: "Marked as replied.",
          },
        }),
        prisma.project.update({
          where: {
            id: projectId,
          },
          data: {
            stage: "REPLIED",
          },
        }),
      ]);
    } else if (eventAction === "notInterested") {
      await prisma.outreachEvent.create({
        data: {
          projectId,
          draftId: draftIdValue,
          type: "NOTE",
          note: "Marked as not interested.",
        },
      });
    } else if (eventAction === "optOut") {
      await prisma.$transaction([
        prisma.outreachEvent.create({
          data: {
            projectId,
            draftId: draftIdValue,
            type: "OPTED_OUT",
            note: "Marked as opt-out.",
          },
        }),
        prisma.project.update({
          where: {
            id: projectId,
          },
          data: {
            stage: "OPTED_OUT",
          },
        }),
      ]);
    }

    revalidatePath("/");
    revalidatePath("/analytics");
    revalidatePath(`/projects/${projectId}`);
    redirectPath = getProjectPath(projectId, "eventSaved");
  } catch (error) {
    console.error("Outreach event save failed:", error);
  }

  redirect(redirectPath);
}

export async function saveQualificationRun(formData: FormData) {
  const projectId = formData.get("projectId");

  if (typeof projectId !== "string" || !projectId) {
    redirect("/");
  }

  let redirectPath = getProjectPath(projectId, "error");

  try {
    const project = await prisma.project.findUnique({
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
      },
    });

    if (!project) {
      redirectPath = "/";
    } else {
      const scores = calculateQualificationScores({
        project: {
          name: project.name,
          owner: project.owner,
          description: project.description,
          stars: project.stars,
          forks: project.forks,
          language: project.primaryLanguage,
          lastPushedAt: project.lastPushedAt,
          openIssues: project.openIssues,
          homepageUrl: getHomepageUrlFromSignals(project.signals),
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
        scores.fitScore >= 60 && scores.respectRiskScore <= 50;

      await prisma.qualificationRun.create({
        data: {
          projectId: project.id,
          fitScore: scores.fitScore,
          momentumScore: scores.momentumScore,
          painScore: scores.painScore,
          contactabilityScore: scores.contactabilityScore,
          respectRiskScore: scores.respectRiskScore,
          overallScore: calculateOverallScore(scores),
          status: isQualified ? "QUALIFIED" : "NEEDS_REVIEW",
          summary: buildQualificationSummary(scores),
          reasoning: JSON.stringify(scores.reasoning),
        },
      });

      revalidatePath(`/projects/${project.id}`);
      redirectPath = getProjectPath(project.id, "qualificationSaved");
    }
  } catch (error) {
    console.error("Qualification run save failed:", error);
  }

  redirect(redirectPath);
}
