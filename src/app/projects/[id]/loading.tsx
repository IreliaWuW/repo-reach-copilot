export default function ProjectLoading() {
  return (
    <main className="min-h-screen bg-stone-50 px-5 py-10 text-zinc-950 sm:px-8">
      <section className="mx-auto grid w-full max-w-6xl gap-6">
        <div className="rounded-lg border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="h-4 w-32 rounded bg-zinc-200" />
          <div className="mt-4 h-10 w-80 max-w-full rounded bg-zinc-200" />
          <div className="mt-4 h-4 w-full max-w-2xl rounded bg-zinc-100" />
        </div>
        <div className="grid gap-4 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              className="h-28 rounded-lg border border-zinc-200 bg-white shadow-sm"
              key={index}
            />
          ))}
        </div>
        <div className="h-72 rounded-lg border border-zinc-200 bg-white shadow-sm" />
      </section>
    </main>
  );
}
