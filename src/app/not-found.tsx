import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#09090b] text-[#fafafa] flex items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-xl bg-[#121215] border border-[#27272a] p-8 text-center space-y-4">
        <div className="font-mono text-4xl font-bold text-indigo-400">404</div>
        <h1 className="text-lg font-bold">Page not found</h1>
        <p className="text-xs text-[#a1a1aa] leading-relaxed">The page you&apos;re looking for doesn&apos;t exist or was moved.</p>
        <Link href="/" className="inline-block px-4 py-2 rounded-lg bg-[#18181b] border border-[#27272a] hover:border-[#3f3f46] text-xs transition-colors">
          Back to home
        </Link>
      </div>
    </main>
  );
}
