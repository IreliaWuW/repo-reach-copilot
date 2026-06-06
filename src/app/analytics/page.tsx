import Link from "next/link";
import { connection } from "next/server";

import { prisma } from "@/lib/prisma";

const numberFormatter = new Intl.NumberFormat("en-US");
const percentFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
  style: "percent",
});
const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

function formatCount(value: number) {
  return numberFormatter.format(value);
}

function formatRate(numerator: number, denominator: number) {
  if (denominator === 0) {
    return "0%";
  }

  return percentFormatter.format(numerator / denominator);
}

function formatEnumLabel(value: string) {
  return value
    .split("_")
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(" ");
}

async function getAnalyticsData() {
  await connection();

  const [
    totalSavedProjects,
    qualifiedProjects,
    draftsGenerated,
    draftsApproved,
    draftsRejected,
    manuallySent,
    replies,
    optOuts,
    latestEvents,
  ] = await Promise.all([
    prisma.project.count(),
    prisma.project.count({
      where: {
        qualificationStatus: "QUALIFIED",
      },
    }),
    prisma.outreachDraft.count(),
    prisma.outreachDraft.count({
      where: {
        status: {
          in: ["APPROVED", "SENT_MANUALLY"],
        },
      },
    }),
    prisma.outreachDraft.count({
      where: {
        status: "REJECTED",
      },
    }),
    prisma.outreachEvent.count({
      where: {
        type: "SENT",
      },
    }),
    prisma.outreachEvent.count({
      where: {
        type: "REPLIED",
      },
    }),
    prisma.outreachEvent.count({
      where: {
        type: "OPTED_OUT",
      },
    }),
    prisma.outreachEvent.findMany({
      include: {
        draft: {
          select: {
            subject: true,
          },
        },
        project: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 10,
    }),
  ]);

  return {
    draftsApproved,
    draftsGenerated,
    draftsRejected,
    latestEvents,
    manuallySent,
    optOuts,
    qualifiedProjects,
    replies,
    totalSavedProjects,
  };
}

export default async function AnalyticsPage() {
  const analytics = await getAnalyticsData();
  const metrics = [
    {
      label: "Total saved projects",
      value: analytics.totalSavedProjects,
    },
    {
      label: "Qualified projects",
      value: analytics.qualifiedProjects,
    },
    {
      label: "Drafts generated",
      value: analytics.draftsGenerated,
    },
    {
      label: "Drafts approved",
      value: analytics.draftsApproved,
    },
    {
      label: "Drafts rejected",
      value: analytics.draftsRejected,
    },
    {
      label: "Manually sent",
      value: analytics.manuallySent,
    },
    {
      label: "Replies",
      value: analytics.replies,
    },
    {
      label: "Opt-outs",
      value: analytics.optOuts,
    },
  ];
  const conversionRates = [
    {
      label: "Saved projects to drafts generated",
      value: formatRate(analytics.draftsGenerated, analytics.totalSavedProjects),
    },
    {
      label: "Drafts generated to approved",
      value: formatRate(analytics.draftsApproved, analytics.draftsGenerated),
    },
    {
      label: "Approved to manually sent",
      value: formatRate(analytics.manuallySent, analytics.draftsApproved),
    },
    {
      label: "Manually sent to replied",
      value: formatRate(analytics.replies, analytics.manuallySent),
    },
  ];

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
          </div>
          <div>
            <p className="text-sm font-medium text-emerald-700">
              Pipeline analytics
            </p>
            <h1 className="mt-2 text-4xl font-semibold">Analytics</h1>
            <p className="mt-3 max-w-3xl text-base leading-7 text-zinc-600">
              A simple view of saved projects, draft progress, and manual
              outreach events. No email is sent from this app.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-6xl gap-6 px-5 py-8 sm:px-8 lg:px-10">
        <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {metrics.map((metric) => (
            <article
              className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm"
              key={metric.label}
            >
              <p className="text-sm font-medium text-zinc-600">
                {metric.label}
              </p>
              <p className="mt-4 text-4xl font-semibold">
                {formatCount(metric.value)}
              </p>
            </article>
          ))}
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 className="text-2xl font-semibold">Conversion rates</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {conversionRates.map((rate) => (
              <div
                className="rounded-lg border border-zinc-200 bg-stone-50 p-4"
                key={rate.label}
              >
                <p className="text-sm font-medium text-zinc-600">
                  {rate.label}
                </p>
                <p className="mt-3 text-3xl font-semibold">{rate.value}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 className="text-2xl font-semibold">Latest events</h2>

          {analytics.latestEvents.length > 0 ? (
            <ul className="mt-5 divide-y divide-zinc-200 overflow-hidden rounded-lg border border-zinc-200">
              {analytics.latestEvents.map((event) => (
                <li
                  className="grid gap-3 bg-white p-4 md:grid-cols-[180px_minmax(0,1fr)_140px]"
                  key={event.id}
                >
                  <div>
                    <p className="text-sm font-semibold">
                      {formatEnumLabel(event.type)}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500">
                      {dateFormatter.format(event.createdAt)}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <Link
                      className="font-medium text-emerald-700 underline-offset-4 hover:underline"
                      href={`/projects/${event.project.id}`}
                    >
                      {event.project.name}
                    </Link>
                    {event.draft ? (
                      <p className="mt-1 break-words text-sm text-zinc-600">
                        Draft: {event.draft.subject}
                      </p>
                    ) : null}
                    {event.note ? (
                      <p className="mt-1 text-sm text-zinc-600">
                        {event.note}
                      </p>
                    ) : null}
                  </div>
                  <div className="text-sm text-zinc-500 md:text-right">
                    Event record
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-5 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
              No outreach events have been recorded yet.
            </p>
          )}
        </section>
      </section>
    </main>
  );
}
