"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Only the digest is shown to users; the full error is in server logs under that id.
    console.error("Route error", error.digest);
  }, [error]);

  return (
    <main className="min-h-screen bg-[#0f0e0c] text-[#f7f2ea] flex items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-xl bg-[#181614] border border-[#2f2a26] p-8 text-center space-y-4" role="alert">
        <div className="mx-auto w-10 h-10 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400 font-bold">!</div>
        <h1 className="text-lg font-bold">Something went wrong</h1>
        <p className="text-xs text-[#b3a899] leading-relaxed">
          An unexpected error occurred. Your data is safe. Try again, and if it keeps happening, share the reference below with support.
        </p>
        {error.digest && <p className="font-mono text-[11px] text-[#8a7f70] break-all">Reference: {error.digest}</p>}
        <div className="flex gap-2 justify-center pt-1">
          <button onClick={reset} className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold cursor-pointer transition-colors">
            Try again
          </button>
          <Link href="/" className="px-4 py-2 rounded-lg bg-[#211e1b] border border-[#2f2a26] hover:border-[#473f39] text-xs transition-colors">
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}
