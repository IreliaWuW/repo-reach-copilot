"use client";

import { useFormStatus } from "react-dom";

export function AnalyzeButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="h-11 rounded-md bg-emerald-700 px-4 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-zinc-400"
      disabled={pending}
      type="submit"
    >
      {pending ? "Analyzing..." : "Analyze project"}
    </button>
  );
}
