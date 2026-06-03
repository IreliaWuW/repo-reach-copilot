"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { parseSerializedGitHubProject } from "@/lib/github";
import { prisma } from "@/lib/prisma";

function getReturnPath(formData: FormData) {
  const rawReturnTo = formData.get("returnTo");

  if (typeof rawReturnTo !== "string" || !rawReturnTo.startsWith("/search")) {
    return "/search";
  }

  return rawReturnTo;
}

function buildRedirectPath(
  returnTo: string,
  status: { saved?: number; saveError?: string },
) {
  const url = new URL(returnTo, "http://repo-reach.local");
  url.searchParams.delete("saved");
  url.searchParams.delete("saveError");

  if (status.saved !== undefined) {
    url.searchParams.set("saved", String(status.saved));
  }

  if (status.saveError) {
    url.searchParams.set("saveError", status.saveError);
  }

  return `${url.pathname}${url.search}`;
}

export async function saveSelectedRepositories(formData: FormData) {
  const returnTo = getReturnPath(formData);
  const selectedIds = new Set(
    formData
      .getAll("selectedRepositoryId")
      .filter((value): value is string => typeof value === "string"),
  );

  let redirectPath = buildRedirectPath(returnTo, {
    saveError: "Select at least one repository to save.",
  });

  if (selectedIds.size > 0) {
    try {
      const repositories = formData
        .getAll("repositoryPayload")
        .filter((value): value is string => typeof value === "string")
        .map(parseSerializedGitHubProject)
        .filter((project) => selectedIds.has(String(project.githubId)));

      if (repositories.length === 0) {
        redirectPath = buildRedirectPath(returnTo, {
          saveError: "The selected repositories were not found in the form.",
        });
      } else {
        await prisma.$transaction(
          repositories.map((project) =>
            prisma.project.upsert({
              where: {
                githubUrl: project.githubUrl,
              },
              update: {
                owner: project.owner,
                repoName: project.repoName,
                name: project.name,
                description: project.description,
                primaryLanguage: project.primaryLanguage,
                stars: project.stars,
                forks: project.forks,
                openIssues: project.openIssues,
                lastPushedAt: project.lastPushedAt
                  ? new Date(project.lastPushedAt)
                  : null,
              },
              create: {
                owner: project.owner,
                repoName: project.repoName,
                name: project.name,
                githubUrl: project.githubUrl,
                description: project.description,
                primaryLanguage: project.primaryLanguage,
                stars: project.stars,
                forks: project.forks,
                openIssues: project.openIssues,
                lastPushedAt: project.lastPushedAt
                  ? new Date(project.lastPushedAt)
                  : null,
                stage: "FOUND",
                qualificationStatus: "PENDING",
                outreachEvents: {
                  create: {
                    type: "FOUND",
                    note: "Saved from GitHub repository search.",
                  },
                },
              },
            }),
          ),
        );

        revalidatePath("/");
        revalidatePath("/search");
        redirectPath = buildRedirectPath(returnTo, { saved: repositories.length });
      }
    } catch (error) {
      console.error("Saving selected repositories failed:", error);
      redirectPath = buildRedirectPath(returnTo, {
        saveError: "Could not save the selected repositories.",
      });
    }
  }

  redirect(redirectPath);
}
