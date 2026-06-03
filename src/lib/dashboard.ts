import { connection } from "next/server";

import { prisma } from "@/lib/prisma";

export async function getDashboardData() {
  await connection();

  const [
    totalProjects,
    totalQualifiedProjects,
    totalOutreachDrafts,
    latestProjects,
  ] = await Promise.all([
    prisma.project.count(),
    prisma.project.count({
      where: {
        qualificationStatus: "QUALIFIED",
      },
    }),
    prisma.outreachDraft.count(),
    prisma.project.findMany({
      orderBy: {
        createdAt: "desc",
      },
      take: 5,
      select: {
        id: true,
        name: true,
        githubUrl: true,
        description: true,
        primaryLanguage: true,
        stars: true,
        openIssues: true,
        stage: true,
        qualificationStatus: true,
        updatedAt: true,
      },
    }),
  ]);

  return {
    totalProjects,
    totalQualifiedProjects,
    totalOutreachDrafts,
    latestProjects,
  };
}
