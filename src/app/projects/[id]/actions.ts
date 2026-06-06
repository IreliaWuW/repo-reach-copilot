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
import { calculateQualificationScores } from "@/lib/qualification-scoring";
import { prisma } from "@/lib/prisma";

function getProjectPath(
  projectId: string,
  status: "analyzed" | "error" | "qualificationSaved",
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
