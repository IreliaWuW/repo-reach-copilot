import type { Project, SignalKind } from "@/generated/prisma/client";

export type RepositoryDetails = {
  description: string | null;
  forks: number;
  homepageUrl: string | null;
  lastPushedAt: string | null;
  openIssues: number;
  primaryLanguage: string | null;
  stars: number;
};

export type ReadmeFetchResult = {
  text: string;
  source: "api" | "missing";
};

type AnalysisSource = Pick<
  Project,
  "description" | "lastPushedAt" | "readmeText"
> & {
  homepageUrl?: string | null;
};

type SimpleSignalResult = {
  evidence: string;
  kind: SignalKind;
  matched: boolean;
  summary: string;
};

const githubApiBaseUrl = "https://api.github.com";

export const simpleSignalKinds: SignalKind[] = [
  "HAS_HOMEPAGE",
  "HAS_DOCS",
  "HAS_RECENT_ACTIVITY",
  "HAS_CLEAR_USE_CASE",
  "HAS_COMMUNITY_LINKS",
  "HAS_PRICING_OR_COMMERCIAL_LINK",
];

function getGitHubHeaders(): HeadersInit {
  const headers: HeadersInit = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const token = process.env.GITHUB_TOKEN?.trim();

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

function getRawText(value: unknown) {
  return typeof value === "string" ? value : "";
}

function decodeGitHubContent(content: string) {
  return Buffer.from(content.replace(/\n/g, ""), "base64").toString("utf8");
}

function getFirstMatchingLine(text: string, patterns: RegExp[]) {
  const lines = text.split(/\r?\n/);
  return (
    lines.find((line) => patterns.some((pattern) => pattern.test(line)))?.trim() ??
    ""
  );
}

function hasRecentActivity(lastPushedAt: Date | string | null) {
  if (!lastPushedAt) {
    return false;
  }

  const pushedDate = new Date(lastPushedAt);
  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

  return pushedDate >= ninetyDaysAgo;
}

export async function fetchGitHubReadme(
  owner: string,
  repoName: string,
): Promise<ReadmeFetchResult> {
  const response = await fetch(
    `${githubApiBaseUrl}/repos/${owner}/${repoName}/readme`,
    {
      headers: getGitHubHeaders(),
    },
  );

  if (response.status === 404) {
    return {
      text: "",
      source: "missing",
    };
  }

  if (!response.ok) {
    throw new Error(`GitHub README fetch failed with status ${response.status}.`);
  }

  const body = (await response.json()) as {
    content?: unknown;
    encoding?: unknown;
  };

  if (body.encoding !== "base64") {
    return {
      text: getRawText(body.content),
      source: "api",
    };
  }

  return {
    text: decodeGitHubContent(getRawText(body.content)),
    source: "api",
  };
}

export async function fetchGitHubRepositoryDetails(
  owner: string,
  repoName: string,
): Promise<RepositoryDetails> {
  const response = await fetch(`${githubApiBaseUrl}/repos/${owner}/${repoName}`, {
    headers: getGitHubHeaders(),
  });

  if (!response.ok) {
    throw new Error(`GitHub repository fetch failed with status ${response.status}.`);
  }

  const body = (await response.json()) as {
    description?: unknown;
    forks_count?: unknown;
    homepage?: unknown;
    language?: unknown;
    open_issues_count?: unknown;
    pushed_at?: unknown;
    stargazers_count?: unknown;
  };

  return {
    description:
      typeof body.description === "string" ? body.description : null,
    forks: typeof body.forks_count === "number" ? body.forks_count : 0,
    homepageUrl: typeof body.homepage === "string" && body.homepage.trim()
      ? body.homepage.trim()
      : null,
    lastPushedAt: typeof body.pushed_at === "string" ? body.pushed_at : null,
    openIssues:
      typeof body.open_issues_count === "number" ? body.open_issues_count : 0,
    primaryLanguage: typeof body.language === "string" ? body.language : null,
    stars:
      typeof body.stargazers_count === "number" ? body.stargazers_count : 0,
  };
}

export function buildReadmeExcerpt(readmeText: string) {
  const compactText = readmeText.replace(/\s+/g, " ").trim();
  return compactText ? compactText.slice(0, 700) : null;
}

export function extractSimpleSignals(
  project: AnalysisSource,
): SimpleSignalResult[] {
  const readmeText = project.readmeText ?? "";
  const combinedText = `${project.description ?? ""}\n${readmeText}`;
  const lowerText = combinedText.toLowerCase();

  const docsPatterns = [
    /\bdocs?\b/i,
    /\bdocumentation\b/i,
    /\bgetting started\b/i,
    /\bapi reference\b/i,
  ];
  const clearUseCasePatterns = [
    /\bfor .{4,80}/i,
    /\bhelps\b/i,
    /\blets you\b/i,
    /\ballows\b/i,
    /\benables\b/i,
    /\buse case\b/i,
  ];
  const communityPatterns = [
    /\bdiscord\b/i,
    /\bslack\b/i,
    /\bcommunity\b/i,
    /\bdiscussions?\b/i,
    /\bcontributing\b/i,
    /\bcode of conduct\b/i,
  ];
  const commercialPatterns = [
    /\bpricing\b/i,
    /\bplans?\b/i,
    /\benterprise\b/i,
    /\bcommercial\b/i,
    /\bcloud\b/i,
    /\bcontact sales\b/i,
  ];

  const hasDocs = docsPatterns.some((pattern) => pattern.test(combinedText));
  const hasClearUseCase = clearUseCasePatterns.some((pattern) =>
    pattern.test(combinedText),
  );
  const hasCommunityLinks = communityPatterns.some((pattern) =>
    pattern.test(combinedText),
  );
  const hasPricingOrCommercialLink = commercialPatterns.some((pattern) =>
    pattern.test(combinedText),
  );
  const recentActivity = hasRecentActivity(project.lastPushedAt);
  const homepageUrl = project.homepageUrl?.trim();

  return [
    {
      kind: "HAS_HOMEPAGE",
      matched: Boolean(homepageUrl),
      summary: homepageUrl
        ? "Repository has a homepage URL."
        : "No homepage URL was found in GitHub metadata.",
      evidence: homepageUrl ?? "GitHub repository metadata homepage is empty.",
    },
    {
      kind: "HAS_DOCS",
      matched: hasDocs,
      summary: hasDocs
        ? "README appears to mention docs or setup guidance."
        : "README did not clearly mention docs or setup guidance.",
      evidence:
        getFirstMatchingLine(readmeText, docsPatterns) ||
        "Checked README for docs, documentation, getting started, or API reference.",
    },
    {
      kind: "HAS_RECENT_ACTIVITY",
      matched: recentActivity,
      summary: recentActivity
        ? "Repository was pushed within the last 90 days."
        : "Repository has not been pushed within the last 90 days.",
      evidence: project.lastPushedAt
        ? `Last pushed at ${new Date(project.lastPushedAt).toLocaleDateString("en-US")}.`
        : "No pushed date is available.",
    },
    {
      kind: "HAS_CLEAR_USE_CASE",
      matched: hasClearUseCase,
      summary: hasClearUseCase
        ? "Description or README suggests a clear use case."
        : "Description and README do not yet show a clear use case.",
      evidence:
        getFirstMatchingLine(readmeText, clearUseCasePatterns) ||
        project.description ||
        "Checked for phrases like helps, allows, enables, or use case.",
    },
    {
      kind: "HAS_COMMUNITY_LINKS",
      matched: hasCommunityLinks,
      summary: hasCommunityLinks
        ? "README appears to include community or contribution signals."
        : "README did not clearly include community links.",
      evidence:
        getFirstMatchingLine(readmeText, communityPatterns) ||
        "Checked for Discord, Slack, community, discussions, contributing, or code of conduct.",
    },
    {
      kind: "HAS_PRICING_OR_COMMERCIAL_LINK",
      matched: hasPricingOrCommercialLink,
      summary: hasPricingOrCommercialLink
        ? "README appears to mention pricing or commercial options."
        : "README did not clearly mention pricing or commercial options.",
      evidence:
        getFirstMatchingLine(readmeText, commercialPatterns) ||
        (lowerText.includes("sponsor")
          ? "README mentions sponsor."
          : "Checked for pricing, plans, enterprise, commercial, cloud, or sales."),
    },
  ];
}
