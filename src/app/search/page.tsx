import Link from "next/link";

import { saveSelectedRepositories } from "@/app/search/actions";
import {
  GitHubSearchError,
  GitHubSearchResult,
  NormalizedGitHubProject,
  hasGitHubToken,
  hasSearchInput,
  parseSearchFilters,
  searchGitHubRepositories,
} from "@/lib/github";
import { prisma } from "@/lib/prisma";

const numberFormatter = new Intl.NumberFormat("en-US");
const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

type SearchPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function getSingleParam(
  searchParams: Record<string, string | string[] | undefined>,
  key: string,
) {
  const value = searchParams[key];
  return Array.isArray(value) ? value[0] : value;
}

function getReturnPath(
  searchParams: Record<string, string | string[] | undefined>,
) {
  const urlSearchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(searchParams)) {
    if (key === "saved" || key === "saveError") {
      continue;
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        urlSearchParams.append(key, item);
      }
    } else if (value !== undefined) {
      urlSearchParams.set(key, value);
    }
  }

  const queryString = urlSearchParams.toString();
  return queryString ? `/search?${queryString}` : "/search";
}

function formatNumber(value: number) {
  return numberFormatter.format(value);
}

function formatDate(value: string | null) {
  if (!value) {
    return "Unknown";
  }

  return dateFormatter.format(new Date(value));
}

function inputClassName() {
  return "mt-2 h-11 w-full rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-950 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";
}

async function getSavedProjectUrls(projects: NormalizedGitHubProject[]) {
  if (projects.length === 0) {
    return new Set<string>();
  }

  const savedProjects = await prisma.project.findMany({
    where: {
      githubUrl: {
        in: projects.map((project) => project.githubUrl),
      },
    },
    select: {
      githubUrl: true,
    },
  });

  return new Set(savedProjects.map((project) => project.githubUrl));
}

function SearchForm({
  values,
}: {
  values: {
    query: string;
    minStars: string;
    maxStars: string;
    language: string;
    pushedAfter: string;
  };
}) {
  return (
    <form
      action="/search"
      className="grid gap-4 rounded-lg border border-zinc-200 bg-white p-5 shadow-sm md:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,1fr))_auto]"
    >
      <label className="text-sm font-medium text-zinc-700 lg:col-span-1">
        Query
        <input
          className={inputClassName()}
          name="query"
          placeholder="issue tracker, observability, maintainer tools"
          defaultValue={values.query}
        />
      </label>

      <label className="text-sm font-medium text-zinc-700">
        Min stars
        <input
          className={inputClassName()}
          name="minStars"
          type="number"
          min="0"
          inputMode="numeric"
          defaultValue={values.minStars}
        />
      </label>

      <label className="text-sm font-medium text-zinc-700">
        Max stars
        <input
          className={inputClassName()}
          name="maxStars"
          type="number"
          min="0"
          inputMode="numeric"
          defaultValue={values.maxStars}
        />
      </label>

      <label className="text-sm font-medium text-zinc-700">
        Language
        <input
          className={inputClassName()}
          name="language"
          placeholder="TypeScript"
          defaultValue={values.language}
        />
      </label>

      <label className="text-sm font-medium text-zinc-700">
        Pushed after
        <input
          className={inputClassName()}
          name="pushedAfter"
          type="date"
          defaultValue={values.pushedAfter}
        />
      </label>

      <div className="flex items-end">
        <button
          className="h-11 w-full rounded-md bg-emerald-700 px-4 text-sm font-semibold text-white transition hover:bg-emerald-800 lg:w-auto"
          type="submit"
        >
          Search
        </button>
      </div>
    </form>
  );
}

function SearchNotice({
  hasToken,
  saved,
  saveError,
}: {
  hasToken: boolean;
  saved?: string;
  saveError?: string;
}) {
  return (
    <div className="grid gap-3">
      {!hasToken ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          No `GITHUB_TOKEN` is configured. Searches still work in public
          unauthenticated mode, but GitHub applies lower rate limits.
        </div>
      ) : null}

      {saved ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Saved {saved} selected repositories to the local project database.
        </div>
      ) : null}

      {saveError ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          {saveError}
        </div>
      ) : null}
    </div>
  );
}

function ErrorPanel({ error }: { error: GitHubSearchError }) {
  return (
    <section className="rounded-lg border border-rose-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-rose-700">Search error</p>
      <p className="mt-2 text-sm leading-6 text-zinc-700">{error.message}</p>
      {error.validationErrors?.length ? (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-zinc-700">
          {error.validationErrors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function EmptyState({ searched }: { searched: boolean }) {
  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-6 text-sm leading-6 text-zinc-600 shadow-sm">
      {searched
        ? "No repositories matched this search."
        : "Enter a query or filter above to search public GitHub repositories."}
    </section>
  );
}

function ResultsTable({
  result,
  savedProjectUrls,
  returnTo,
}: {
  result: GitHubSearchResult;
  savedProjectUrls: Set<string>;
  returnTo: string;
}) {
  return (
    <form action={saveSelectedRepositories}>
      <input name="returnTo" type="hidden" value={returnTo} />
      <div className="mb-4 flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div>
          <h2 className="text-2xl font-semibold">Search results</h2>
          <p className="mt-2 text-sm text-zinc-600">
            Showing {result.projects.length} of {formatNumber(result.totalCount)}
            {" "}matches for <span className="font-medium">{result.queryText}</span>.
          </p>
          {result.incompleteResults ? (
            <p className="mt-2 text-sm text-amber-700">
              GitHub marked this result set as incomplete. Try narrower filters
              if you need more precise results.
            </p>
          ) : null}
        </div>

        <button
          className="h-11 rounded-md bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800"
          type="submit"
        >
          Save selected
        </button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white shadow-sm">
        <table className="min-w-[1100px] w-full border-collapse text-left text-sm">
          <thead className="bg-zinc-50 text-xs uppercase text-zinc-500">
            <tr>
              <th className="w-12 px-4 py-3">Save</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Owner</th>
              <th className="px-4 py-3">Description</th>
              <th className="px-4 py-3">Stars</th>
              <th className="px-4 py-3">Forks</th>
              <th className="px-4 py-3">Language</th>
              <th className="px-4 py-3">Last pushed</th>
              <th className="px-4 py-3">Repo URL</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {result.projects.map((project) => {
              const isSaved = savedProjectUrls.has(project.githubUrl);

              return (
                <tr key={project.githubId} className="align-top">
                  <td className="px-4 py-4">
                    <input
                      aria-label={`Save ${project.name}`}
                      className="h-4 w-4 rounded border-zinc-300 text-emerald-700"
                      disabled={isSaved}
                      name="selectedRepositoryId"
                      type="checkbox"
                      value={project.githubId}
                    />
                    <input
                      name="repositoryPayload"
                      type="hidden"
                      value={JSON.stringify(project)}
                    />
                    {isSaved ? (
                      <p className="mt-2 text-xs font-medium text-emerald-700">
                        Saved
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-4 font-medium text-zinc-950">
                    {project.name}
                  </td>
                  <td className="px-4 py-4 text-zinc-700">{project.owner}</td>
                  <td className="max-w-xs px-4 py-4 leading-6 text-zinc-600">
                    {project.description ?? "No description provided."}
                  </td>
                  <td className="px-4 py-4 text-zinc-700">
                    {formatNumber(project.stars)}
                  </td>
                  <td className="px-4 py-4 text-zinc-700">
                    {formatNumber(project.forks)}
                  </td>
                  <td className="px-4 py-4 text-zinc-700">
                    {project.primaryLanguage ?? "Unknown"}
                  </td>
                  <td className="px-4 py-4 text-zinc-700">
                    {formatDate(project.lastPushedAt)}
                  </td>
                  <td className="px-4 py-4">
                    <a
                      className="font-medium text-emerald-700 underline-offset-4 hover:underline"
                      href={project.githubUrl}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Open repo
                    </a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </form>
  );
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const rawSearchParams = await searchParams;
  const parsedFilters = parseSearchFilters(rawSearchParams);
  const hasToken = hasGitHubToken();
  const saved = getSingleParam(rawSearchParams, "saved");
  const saveError = getSingleParam(rawSearchParams, "saveError");

  const formValues = {
    query: getSingleParam(rawSearchParams, "query") ?? "",
    minStars: getSingleParam(rawSearchParams, "minStars") ?? "",
    maxStars: getSingleParam(rawSearchParams, "maxStars") ?? "",
    language: getSingleParam(rawSearchParams, "language") ?? "",
    pushedAfter: getSingleParam(rawSearchParams, "pushedAfter") ?? "",
  };

  let searchResult: GitHubSearchResult | undefined;
  let searchError: GitHubSearchError | undefined;
  let savedProjectUrls = new Set<string>();
  let searched = false;

  if (!parsedFilters.success) {
    searched = true;
    searchError = {
      message: "Please fix the search filters.",
      validationErrors: parsedFilters.error.issues.map((issue) => issue.message),
    };
  } else if (hasSearchInput(parsedFilters.data)) {
    searched = true;

    try {
      searchResult = await searchGitHubRepositories(parsedFilters.data);
      savedProjectUrls = await getSavedProjectUrls(searchResult.projects);
    } catch (error) {
      console.error("GitHub search failed:", error);
      searchError = {
        message:
          error instanceof Error
            ? error.message
            : "GitHub search failed unexpectedly.",
      };
    }
  }

  return (
    <main className="min-h-screen bg-stone-50 text-zinc-950">
      <section className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-5 py-8 sm:px-8 lg:px-10">
          <Link
            className="text-sm font-medium text-emerald-700 underline-offset-4 hover:underline"
            href="/"
          >
            Back to dashboard
          </Link>
          <div>
            <h1 className="text-4xl font-semibold">GitHub repository search</h1>
            <p className="mt-3 max-w-3xl text-base leading-7 text-zinc-600">
              Find public repositories, review the metadata, and save selected
              results into the local project pipeline for manual qualification.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-7xl gap-6 px-5 py-8 sm:px-8 lg:px-10">
        <SearchNotice
          hasToken={hasToken}
          saved={saved}
          saveError={saveError}
        />

        <SearchForm values={formValues} />

        {searchError ? <ErrorPanel error={searchError} /> : null}

        {searchResult && searchResult.projects.length > 0 ? (
          <ResultsTable
            result={searchResult}
            returnTo={getReturnPath(rawSearchParams)}
            savedProjectUrls={savedProjectUrls}
          />
        ) : null}

        {!searchError && (!searchResult || searchResult.projects.length === 0) ? (
          <EmptyState searched={searched} />
        ) : null}
      </section>
    </main>
  );
}
