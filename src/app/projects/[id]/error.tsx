"use client";

import Link from "next/link";

export default function ProjectError({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <main className="min-h-screen bg-stone-50 px-5 py-10 text-zinc-950 sm:px-8">
      <section className="mx-auto max-w-3xl rounded-lg border border-rose-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-rose-700">Project error</p>
        <h1 className="mt-3 text-3xl font-semibold">
          Could not load this project
        </h1>
        <p className="mt-4 text-sm leading-6 text-zinc-700">
          {error.message || "Something went wrong while loading the project."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            className="h-10 rounded-md bg-zinc-950 px-4 text-sm font-semibold text-white"
            onClick={reset}
            type="button"
          >
            Try again
          </button>
          <Link
            className="inline-flex h-10 items-center rounded-md border border-zinc-300 px-4 text-sm font-semibold text-zinc-800"
            href="/"
          >
            Back to dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}
