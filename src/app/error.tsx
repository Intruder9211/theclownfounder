"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Only the digest is shown to users; the full error is in server logs under that id.
    console.error("Route error", error.digest);
  }, [error]);

  return (
    <main className="min-h-screen bg-[#09090b] text-[#fafafa] flex items-center justify-center p-6">
      <div className="max-w-sm text-center space-y-4">
        <h1 className="text-xl font-bold">Something went wrong</h1>
        <p className="text-xs text-[#a1a1aa]">
          An unexpected error occurred. {error.digest ? `Reference: ${error.digest}` : ""}
        </p>
        <div className="flex gap-2 justify-center">
          <button onClick={reset} className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold cursor-pointer">
            Try again
          </button>
          <Link href="/" className="px-4 py-2 rounded-lg bg-[#18181b] border border-[#27272a] text-xs cursor-pointer">
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
