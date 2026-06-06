import { unstable_rethrow } from "next/navigation";
import Link from "next/link";

import { getDashboardData } from "@/lib/dashboard";

const numberFormatter = new Intl.NumberFormat("en-US");
const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const stageStyles: Record<string, string> = {
  FOUND: "border-sky-200 bg-sky-50 text-sky-800",
  QUALIFIED: "border-emerald-200 bg-emerald-50 text-emerald-800",
  DRAFTED: "border-violet-200 bg-violet-50 text-violet-800",
  APPROVED: "border-teal-200 bg-teal-50 text-teal-800",
  SENT: "border-indigo-200 bg-indigo-50 text-indigo-800",
  REPLIED: "border-lime-200 bg-lime-50 text-lime-800",
  OPTED_OUT: "border-rose-200 bg-rose-50 text-rose-800",
  ARCHIVED: "border-zinc-200 bg-zinc-50 text-zinc-700",
};

const qualificationStyles: Record<string, string> = {
  PENDING: "border-zinc-200 bg-zinc-50 text-zinc-700",
  QUALIFIED: "border-emerald-200 bg-emerald-50 text-emerald-800",
  NOT_A_FIT: "border-rose-200 bg-rose-50 text-rose-800",
  NEEDS_REVIEW: "border-amber-200 bg-amber-50 text-amber-900",
};

function formatCount(value: number) {
  return numberFormatter.format(value);
}

function formatEnumLabel(value: string) {
  return value
    .split("_")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
}

function StatusBadge({
  label,
  styles,
}: {
  label: string;
  styles: Record<string, string>;
}) {
  return (
    <span
      className={`inline-flex min-h-7 items-center rounded-md border px-2.5 text-xs font-medium ${styles[label] ?? styles.PENDING}`}
    >
      {formatEnumLabel(label)}
    </span>
  );
}

function SetupPending() {
  return (
    <main className="min-h-screen bg-stone-50 px-5 py-10 text-zinc-950 sm:px-8">
      <section className="mx-auto max-w-3xl rounded-lg border border-amber-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-amber-700">Database setup</p>
        <h1 className="mt-3 text-3xl font-semibold">Repo Reach Copilot</h1>
        <p className="mt-4 text-base leading-7 text-zinc-700">
          The dashboard could not read the local SQLite database yet. Create the
          Prisma database and seed the demo projects, then refresh this page.
        </p>
      </section>
    </main>
  );
}

export default async function Home() {
  let dashboardData: Awaited<ReturnType<typeof getDashboardData>>;

  try {
    dashboardData = await getDashboardData();
  } catch (error) {
    unstable_rethrow(error);
    console.error("Dashboard data failed:", error);
    return <SetupPending />;
  }

  const metrics = [
    {
      label: "Total projects",
      value: dashboardData.totalProjects,
      accent: "border-t-sky-500",
    },
    {
      label: "Qualified projects",
      value: dashboardData.totalQualifiedProjects,
      accent: "border-t-emerald-500",
    },
    {
      label: "Outreach drafts",
      value: dashboardData.totalOutreachDrafts,
      accent: "border-t-violet-500",
    },
  ];

  return (
    <main className="min-h-screen bg-stone-50 text-zinc-950">
      <section className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-5 py-8 sm:px-8 lg:px-10">
          <p className="text-sm font-medium text-emerald-700">
            GitHub-first outreach copilot
          </p>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h1 className="text-4xl font-semibold text-zinc-950">
                Repo Reach Copilot
              </h1>
              <p className="mt-3 max-w-2xl text-base leading-7 text-zinc-600">
                Review repository signals, qualification results, and draft
                status before any human-approved outreach leaves the app.
              </p>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-stone-50 px-4 py-3 text-sm text-zinc-700">
              <Link
                className="font-medium text-emerald-700 underline-offset-4 hover:underline"
                href="/analytics"
              >
                View analytics
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 lg:px-10">
        <div className="grid gap-4 md:grid-cols-3">
          {metrics.map((metric) => (
            <article
              key={metric.label}
              className={`rounded-lg border border-zinc-200 border-t-4 ${metric.accent} bg-white p-5 shadow-sm`}
            >
              <p className="text-sm font-medium text-zinc-600">
                {metric.label}
              </p>
              <p className="mt-4 text-4xl font-semibold text-zinc-950">
                {formatCount(metric.value)}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 pb-12 sm:px-8 lg:px-10">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold">Latest projects</h2>
            <p className="mt-2 text-sm text-zinc-600">
              The newest repositories captured in the local pipeline.
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-sm">
          {dashboardData.latestProjects.length === 0 ? (
            <p className="p-6 text-sm text-zinc-600">No projects found yet.</p>
          ) : (
            <ul className="divide-y divide-zinc-200">
              {dashboardData.latestProjects.map((project) => (
                <li
                  key={project.id}
                  className="grid gap-4 p-5 lg:grid-cols-[minmax(0,1fr)_220px_180px]"
                >
                  <div className="min-w-0">
                    <a
                      href={project.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-lg font-semibold text-zinc-950 underline-offset-4 hover:text-emerald-700 hover:underline"
                    >
                      {project.name}
                    </a>
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-zinc-600">
                      {project.description ?? "No description captured yet."}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3 text-sm text-zinc-600">
                      <span>{project.primaryLanguage ?? "Unknown language"}</span>
                      <span>{formatCount(project.stars)} stars</span>
                      <span>{formatCount(project.openIssues)} open issues</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-start gap-2 lg:justify-end">
                    <StatusBadge label={project.stage} styles={stageStyles} />
                    <StatusBadge
                      label={project.qualificationStatus}
                      styles={qualificationStyles}
                    />
                    <Link
                      className="inline-flex min-h-7 items-center rounded-md border border-zinc-300 bg-white px-2.5 text-xs font-medium text-zinc-800 transition hover:border-emerald-300 hover:text-emerald-700"
                      href={`/projects/${project.id}`}
                    >
                      View details
                    </Link>
                  </div>

                  <div className="text-sm text-zinc-600 lg:text-right">
                    <p className="font-medium text-zinc-900">Last updated</p>
                    <p className="mt-1">{dateFormatter.format(project.updatedAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
