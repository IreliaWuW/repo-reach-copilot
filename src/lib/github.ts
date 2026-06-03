import { z } from "zod";

const searchFiltersSchema = z
  .object({
    query: z.string().trim().max(200).default(""),
    minStars: z.coerce.number().int().min(0).optional(),
    maxStars: z.coerce.number().int().min(0).optional(),
    language: z.string().trim().max(80).default(""),
    pushedAfter: z.string().trim().default(""),
  })
  .refine(
    (filters) =>
      filters.minStars === undefined ||
      filters.maxStars === undefined ||
      filters.minStars <= filters.maxStars,
    {
      message: "Minimum stars must be less than or equal to maximum stars.",
      path: ["minStars"],
    },
  )
  .refine(
    (filters) =>
      filters.pushedAfter === "" || /^\d{4}-\d{2}-\d{2}$/.test(filters.pushedAfter),
    {
      message: "Pushed after must use YYYY-MM-DD.",
      path: ["pushedAfter"],
    },
  );

const githubRepositorySchema = z.object({
  id: z.number(),
  name: z.string(),
  full_name: z.string(),
  html_url: z.string().url(),
  description: z.string().nullable(),
  stargazers_count: z.number(),
  forks_count: z.number(),
  open_issues_count: z.number(),
  language: z.string().nullable(),
  pushed_at: z.string().nullable(),
  owner: z.object({
    login: z.string(),
  }),
});

const githubSearchResponseSchema = z.object({
  total_count: z.number(),
  incomplete_results: z.boolean(),
  items: z.array(githubRepositorySchema),
});

export const normalizedGitHubProjectSchema = z.object({
  githubId: z.number(),
  owner: z.string(),
  repoName: z.string(),
  name: z.string(),
  githubUrl: z.string().url(),
  description: z.string().nullable(),
  primaryLanguage: z.string().nullable(),
  stars: z.number().int().min(0),
  forks: z.number().int().min(0),
  openIssues: z.number().int().min(0),
  lastPushedAt: z.string().nullable(),
});

export type SearchFilters = z.infer<typeof searchFiltersSchema>;
export type NormalizedGitHubProject = z.infer<
  typeof normalizedGitHubProjectSchema
>;

export type GitHubSearchResult = {
  filters: SearchFilters;
  queryText: string;
  totalCount: number;
  incompleteResults: boolean;
  projects: NormalizedGitHubProject[];
  usedToken: boolean;
};

export type GitHubSearchError = {
  message: string;
  validationErrors?: string[];
};

type RawSearchParams = Record<string, string | string[] | undefined>;

function readStringParam(
  searchParams: RawSearchParams,
  key: keyof SearchFilters,
) {
  const value = searchParams[key];
  return Array.isArray(value) ? value[0] : value;
}

function readNumberParam(searchParams: RawSearchParams, key: keyof SearchFilters) {
  const value = readStringParam(searchParams, key);

  if (!value) {
    return undefined;
  }

  return value;
}

export function parseSearchFilters(searchParams: RawSearchParams) {
  return searchFiltersSchema.safeParse({
    query: readStringParam(searchParams, "query") ?? "",
    minStars: readNumberParam(searchParams, "minStars"),
    maxStars: readNumberParam(searchParams, "maxStars"),
    language: readStringParam(searchParams, "language") ?? "",
    pushedAfter: readStringParam(searchParams, "pushedAfter") ?? "",
  });
}

export function hasGitHubToken() {
  return Boolean(process.env.GITHUB_TOKEN?.trim());
}

export function hasSearchInput(filters: SearchFilters) {
  return Boolean(
    filters.query ||
      filters.language ||
      filters.pushedAfter ||
      filters.minStars !== undefined ||
      filters.maxStars !== undefined,
  );
}

function quoteQualifierValue(value: string) {
  return /\s/.test(value) ? `"${value.replaceAll('"', '\\"')}"` : value;
}

export function buildGitHubSearchQuery(filters: SearchFilters) {
  const parts = [filters.query, "is:public"].filter(Boolean);

  if (filters.minStars !== undefined && filters.maxStars !== undefined) {
    parts.push(`stars:${filters.minStars}..${filters.maxStars}`);
  } else if (filters.minStars !== undefined) {
    parts.push(`stars:>=${filters.minStars}`);
  } else if (filters.maxStars !== undefined) {
    parts.push(`stars:0..${filters.maxStars}`);
  }

  if (filters.language) {
    parts.push(`language:${quoteQualifierValue(filters.language)}`);
  }

  if (filters.pushedAfter) {
    parts.push(`pushed:>=${filters.pushedAfter}`);
  }

  return parts.join(" ");
}

function normalizeRepository(
  repository: z.infer<typeof githubRepositorySchema>,
): NormalizedGitHubProject {
  return {
    githubId: repository.id,
    owner: repository.owner.login,
    repoName: repository.name,
    name: repository.full_name,
    githubUrl: repository.html_url,
    description: repository.description,
    primaryLanguage: repository.language,
    stars: repository.stargazers_count,
    forks: repository.forks_count,
    openIssues: repository.open_issues_count,
    lastPushedAt: repository.pushed_at,
  };
}

export async function searchGitHubRepositories(
  filters: SearchFilters,
): Promise<GitHubSearchResult> {
  const queryText = buildGitHubSearchQuery(filters);
  const url = new URL("https://api.github.com/search/repositories");
  url.searchParams.set("q", queryText);
  url.searchParams.set("sort", "stars");
  url.searchParams.set("order", "desc");
  url.searchParams.set("per_page", "20");

  const token = process.env.GITHUB_TOKEN?.trim();
  const headers: HeadersInit = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    headers,
  });

  if (!response.ok) {
    const fallbackMessage = `GitHub search failed with status ${response.status}.`;
    let message = fallbackMessage;

    try {
      const body = (await response.json()) as { message?: string };
      message = body.message ?? fallbackMessage;
    } catch {
      // The API normally returns JSON errors, but keep a readable fallback.
    }

    throw new Error(message);
  }

  const parsed = githubSearchResponseSchema.safeParse(await response.json());

  if (!parsed.success) {
    throw new Error("GitHub returned a response this app could not understand.");
  }

  return {
    filters,
    queryText,
    totalCount: parsed.data.total_count,
    incompleteResults: parsed.data.incomplete_results,
    projects: parsed.data.items.map(normalizeRepository),
    usedToken: Boolean(token),
  };
}

export function parseSerializedGitHubProject(value: string) {
  const rawProject = JSON.parse(value) as unknown;
  return normalizedGitHubProjectSchema.parse(rawProject);
}
