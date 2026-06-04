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
import { prisma } from "@/lib/prisma";

function getProjectPath(projectId: string, status: "analyzed" | "error") {
  return `/projects/${projectId}?${status}=1`;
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
